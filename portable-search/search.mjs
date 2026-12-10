// Copy alongside SiteSearch.jsx. No imports, fetches or initialization at module evaluation.
export function safeUrl(value) {
  if (typeof value !== 'string' || !/^\/(?!\/)/.test(value) || /[\\\s\u0000-\u001f]/.test(value)) return null
  try {
    const url = new URL(value, location.href)
    return url.origin === location.origin ? url.pathname + url.search + url.hash : null
  } catch {
    return null
  }
}

export function deadline(work) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Search timed out')), 8000)
    Promise.resolve(work).then(value => { clearTimeout(timer); resolve(value) }, error => {
      clearTimeout(timer); reject(error)
    })
  })
}

export function createSearch({ legacyIndexPath } = {}) {
  let engine, legacy
  let firstQueryFinished = false
  const legacyUrl = legacyIndexPath && safeUrl(legacyIndexPath)
  async function load() {
    if (!globalThis.WebAssembly || !globalThis.Worker) throw new Error('Full-text search unsupported')
    // A variable + vite-ignore keeps the generated runtime out of the framework bundle.
    const path = '/pagefind/pagefind.js'
    engine ||= import(/* @vite-ignore */ path)
    return engine
  }
  async function fallback(query) {
    legacy ||= fetch(legacyUrl).then(async response => {
      if (!response.ok) throw new Error('Search unavailable')
      const data = await response.json()
      if (!Array.isArray(data.items)) throw new Error('Invalid search index')
      return data.items
    }).catch(error => { legacy = undefined; throw error })
    const q = query.toLocaleLowerCase()
    return (await deadline(legacy)).filter(item => `${item.t} ${item.k || ''}`.toLocaleLowerCase().includes(q))
      .slice(0, 24).map(item => ({ url: item.u, title: item.t, detail: item.c || '' }))
  }
  return {
    warm: () => deadline(load().then(pf => pf.search(null))),
    async search(query) {
      let results
      const allowAdditionalSearchTransfer = firstQueryFinished
      try {
        results = await deadline(load().then(async pf => {
          const response = await pf.search(query, { allowAdditionalSearchTransfer })
          const settled = await Promise.allSettled(response.results.slice(0, allowAdditionalSearchTransfer ? 16 : 8).map(result => result.data()))
          const available = settled.filter(result => result.status === 'fulfilled').map(result => result.value)
          if (!available.length && settled.length) throw settled[0].reason
          return available
        }))
      } catch (error) {
        if (!legacyUrl) throw error
        return { engine: 'legacy-fallback', items: await fallback(query) }
      } finally {
        firstQueryFinished = true
      }
      if (!results.length && legacyUrl) {
        return { engine: 'legacy-recovery', items: await fallback(query) }
      }
      return {
        engine: 'pagefind',
        items: results.map(result => ({ url: result.url, title: result.meta.title, detail: result.content.slice(0, 180) })),
      }
    },
  }
}
