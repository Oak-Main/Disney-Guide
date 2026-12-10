// Loaded only after the existing search input receives focus. No Pagefind UI or CSS.
import * as pagefind from '/pagefind/pagefind.js'

window.parkSearch = async function (query, allowAdditionalSearchTransfer = false) {
  // init() starts work but does not await readiness in Pagefind 1.6. search(null) does.
  const response = await pagefind.search(query, { allowAdditionalSearchTransfer })
  if (query === null) return []
  const settled = await Promise.allSettled(response.results.slice(0, allowAdditionalSearchTransfer ? 16 : 8).map(result => result.data()))
  const results = settled.filter(result => result.status === 'fulfilled').map(result => result.value)
  if (!results.length && settled.length) throw settled[0].reason
  return results.map(result => ({
    u: result.url,
    t: result.meta.title,
    // content is plain text; excerpt contains HTML entities/mark elements. Never interpolate it.
    c: result.content.slice(0, 180),
  }))
}
