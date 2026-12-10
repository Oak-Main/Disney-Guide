/** Browser regression against each standalone Pages output and its shipped _headers.
 * Usage: node scripts/verify-search.mjs [chromium executable] [evidence directory]
 */
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises'
import { join, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright-core'
import { FIRST_SEARCH_BYTES } from './pagefind-transfer.mjs'

const cases = [
  { slug: 'disney', query: 'musical mausoleum', target: '/walt-disney-world/magic-kingdom/rides/haunted-mansion/', label: 'haunted' },
  { slug: 'universal', query: 'rotate independently', exclusive: 'Gringotts banking hall', target: '/universal-orlando/universal-studios-florida/rides/harry-potter-and-the-escape-from-gringotts/', label: 'gringotts' },
  { slug: 'coasterguide', query: 'calmest thirty', exclusive: 'Rapids Camp Crossing', target: '/southern-california/magic-mountain/rides/tatsu/', label: 'tatsu' },
]
const evidence = process.argv[3]
const noMatch = '"zzzzqxxvqlkxk"'
if (evidence) await mkdir(evidence, { recursive: true })
const report = { sites: [], checks: [] }
let root, rules, fault = null, held = null
const requests = []

// Pages applies all matching rules in file order, joins duplicate values, and supports detach.
function headersFor(path) {
  const headers = {}
  for (const block of rules.split(/\r?\n\s*\r?\n/)) {
    const [pattern, ...lines] = block.trim().split(/\r?\n/)
    if (!pattern || !(pattern.endsWith('*') ? path.startsWith(pattern.slice(0, -1)) : pattern === path)) continue
    for (const line of lines) {
      const detach = line.trim().match(/^! (.+)$/)
      if (detach) { delete headers[detach[1].toLowerCase()]; continue }
      const at = line.indexOf(':')
      if (at < 0) continue
      const name = line.slice(0, at).trim().toLowerCase()
      const value = line.slice(at + 1).trim()
      headers[name] = headers[name] ? headers[name] + ', ' + value : value
    }
  }
  return headers
}
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const item = { path, bytes: 0, status: 0 }
  requests.push(item)
  try {
    if (fault && fault(path)) {
      if (held) await held
      item.status = 503
      res.writeHead(503); res.end('Injected search failure'); return
    }
    const file = resolve(root, '.' + decodeURIComponent(path) + (path.endsWith('/') ? 'index.html' : ''))
    const rel = relative(root, file)
    if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw Error('Outside output')
    const body = await readFile(file)
    item.bytes = body.length
    item.status = 200
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }[extname(file)] || 'application/octet-stream'
    res.writeHead(200, { ...headersFor(path), 'content-type': type, 'cache-control': 'no-store' })
    res.end(body)
  } catch {
    item.status = 404
    res.writeHead(404); res.end('Missing')
  }
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const origin = `http://localhost:${server.address().port}`
let browser
const legacyAsset = path => /^\/search-index\.json(?:\.gz)?$/.test(path)
const searchAsset = path => path.startsWith('/pagefind/') || path.includes('search-pagefind.js') || legacyAsset(path)
async function session({ old = false, serviceWorkers = 'block' } = {}) {
  const context = await browser.newContext({ serviceWorkers })
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  if (old) await context.addInitScript(() => { window.WebAssembly = undefined; window.DecompressionStream = undefined })
  const page = await context.newPage()
  await page.goto(origin)
  return { context, page }
}
async function open(page) {
  await page.locator('[data-search-open]').click()
  await page.waitForFunction(() => document.activeElement.matches('[data-search-input]'))
}
async function query(page, text, engine) {
  await page.locator('[data-search-input]').fill(text)
  const expected = [].concat(engine)
  try {
    await page.waitForFunction(engines => engines.includes(document.querySelector('[data-search-results]').dataset.searchEngine), expected, { timeout: 12_000 })
  } catch (error) {
    const actual = await page.locator('[data-search-results]').getAttribute('data-search-engine')
    throw new Error(`Search for "${text}" returned engine ${actual}; expected ${expected.join(' or ')}`, { cause: error })
  }
}
async function shot(page, name) {
  if (evidence) await page.screenshot({ path: join(evidence, name + '.png') })
}
async function files(dir) {
  const out = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, e.name)
    out.push(...(e.isDirectory() ? await files(file) : [file]))
  }
  return out.sort()
}

try {
  browser = await chromium.launch({ executablePath: process.argv[2] || undefined })
  for (const entry of cases) {
    root = resolve('dist', entry.slug)
    rules = await readFile(join(root, '_headers'), 'utf8')
    const sizes = await Promise.all((await files(join(root, 'pagefind'))).map(async file => (await stat(file)).size))
    const diskBytes = sizes.reduce((sum, n) => sum + n, 0)
    const legacy = await readFile(join(root, 'search-index.json'), 'utf8')
    assert.ok(!legacy.toLowerCase().includes(entry.query), 'needle must be absent from legacy labels')
    const targetHtml = await readFile(join(root, entry.target, 'index.html'), 'utf8')
    const masthead = targetHtml.match(/<div class="hero__body">([\s\S]*?)<\/div>/)?.[1] || ''
    assert.ok(!masthead.toLowerCase().includes(entry.query), 'needle must be outside the masthead')
    const docPolicy = headersFor('/')['content-security-policy']
    const workerPolicy = headersFor('/pagefind/pagefind-worker.js')['content-security-policy']
    assert.equal(workerPolicy.replace(" 'wasm-unsafe-eval'", ''), docPolicy)
    assert.ok(!workerPolicy.includes(', '), 'worker must receive a single CSP')
    assert.ok(!docPolicy.includes('wasm-unsafe-eval') && !workerPolicy.includes("'unsafe-eval'"))
    assert.match(headersFor('/pagefind/pagefind-worker.js')['cache-control'], /must-revalidate/)
    assert.equal(headersFor('/search-index.json.gz')['content-type'], 'application/gzip')

    // Inspect EVERY actual fragment, including bundled fragments, independently of the UI.
    let fragments = 0
    for (const file of await files(join(root, 'pagefind', 'fragment'))) {
      const decoded = gunzipSync(await readFile(file)).toString().replace(/^pagefind_dcd/, '')
      const payload = JSON.parse(decoded)
      const records = payload.url ? [payload] : Object.values(payload)
      for (const record of records) {
        assert.match(record.url, /^\/(?!\/)/)
        assert.ok(!record.url.includes('\\') && !record.url.includes('..'))
        const url = new URL(record.url, origin)
        assert.equal(url.origin, origin)
        const html = await readFile(join(root, url.pathname, 'index.html'), 'utf8')
        assert.doesNotMatch(html, /<meta\s+name="robots"\s+content="[^"]*noindex/i)
        if (url.hash) assert.ok(html.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`))
        fragments++
      }
    }
    const eligible = (await Promise.all((await files(root)).filter(file => file.endsWith('.html')).map(file => readFile(file, 'utf8'))))
      .filter(html => /<main[^>]+data-pagefind-body/.test(html) && !/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html))
    assert.equal(fragments, eligible.length, `${entry.slug}: every eligible main document must be indexed`)

    requests.length = 0
    const { page, context } = await session({ serviceWorkers: 'allow' })
    await page.waitForTimeout(700) // Include background service-worker installation in lazy check.
    assert.deepEqual(requests.filter(r => searchAsset(r.path)), [])
    await open(page)
    await page.waitForFunction(() => typeof window.parkSearch === 'function')
    await page.evaluate(() => window.parkSearch(null))
    const focusBytes = requests.filter(r => searchAsset(r.path)).reduce((sum, r) => sum + r.bytes, 0)
    assert.ok(!requests.some(r => legacyAsset(r.path)))
    const start = requests.length
    await query(page, `"${entry.query}"`, 'pagefind')
    const hits = await page.locator('[data-search-results] a').evaluateAll(links => links.map(link => new URL(link.href).pathname))
    assert.ok(hits.includes(entry.target), `${entry.slug}: "${entry.query}" returned ${hits.join(', ')}`)
    assert.ok(!requests.some(r => legacyAsset(r.path)), 'real Pagefind hit cannot use legacy')
    const queryBytes = requests.slice(start).filter(r => searchAsset(r.path)).reduce((sum, r) => sum + r.bytes, 0)
    assert.ok(focusBytes + queryBytes <= FIRST_SEARCH_BYTES, `${entry.slug}: body query exceeded cold budget`)
    assert.equal(requests.filter(r => searchAsset(r.path) && r.status !== 200).length, 0)
    await shot(page, entry.slug + '-body-search')
    // Exact phrases, not token overlap, prove cross-operator negatives.
    for (const other of cases.filter(c => c !== entry)) {
      const hits = await page.evaluate(async text => (await import('/pagefind/pagefind.js'))
        .search('"' + text + '"', { allowAdditionalSearchTransfer: true }).then(r => r.results.length), other.exclusive || other.query)
      assert.equal(hits, 0, `${entry.slug} contains ${other.slug}'s exclusive body phrase`)
    }
    await page.keyboard.press('ArrowUp')
    assert.equal(await page.locator('[data-search-input]').getAttribute('aria-activedescendant'), await page.locator('.search-result').last().getAttribute('id'))
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('[data-search-overlay]').isHidden())
    assert.ok(await page.locator('[data-search-open]').evaluate(el => el === document.activeElement))
    await page.keyboard.press('/')
    await page.waitForFunction(() => document.activeElement.matches('[data-search-input]'))
    await query(page, noMatch, 'legacy-recovery')
    assert.match(await page.locator('[data-search-results]').innerText(), /Nothing matched/)
    if (entry.slug === 'disney') await shot(page, 'disney-no-results')
    await context.close()
    report.sites.push({ operator: entry.slug, diskBytes, fragments, focusBytes, queryBytes, focusPlusQueryBytes: focusBytes + queryBytes, bodyQuery: entry.query })

    const broadQueries = [
      ['ride', 'pagefind'],
      ['park', 'pagefind'],
      ['wheelchair transfer parking shuttle weather camera snacks show coaster guide rope drop', ['pagefind', 'legacy-recovery', 'legacy-fallback']],
    ]
    for (const [broadText, acceptableEngine] of broadQueries) {
      requests.length = 0
      const broad = await session()
      await open(broad.page)
      await query(broad.page, broadText, acceptableEngine)
      const bytes = requests.filter(r => searchAsset(r.path)).reduce((sum, r) => sum + r.bytes, 0)
      assert.ok(bytes <= FIRST_SEARCH_BYTES, `${entry.slug}: "${broadText}" used ${bytes} cold bytes`)
      await broad.context.close()
      report.checks.push(`${entry.slug}: "${broadText}" cold search ${bytes} bytes`)
    }

    // Real network failures at separate Pagefind stages must return actual legacy results.
    for (const failure of ['module', 'entry', 'wasm', 'index', 'fragment', 'old-browser']) {
      requests.length = 0
      fault = path => failure === 'module' ? path === '/pagefind/pagefind.js'
        : failure === 'entry' ? path.endsWith('/pagefind-entry.json')
          : failure === 'wasm' ? path.endsWith('/wasm.en.pagefind')
            : failure === 'index' ? path.startsWith('/pagefind/index/')
              : failure === 'fragment' ? path.startsWith('/pagefind/fragment/') : false
      const { page, context } = await session({ old: failure === 'old-browser' })
      await open(page)
      const engines = failure === 'index' ? ['legacy-fallback', 'legacy-recovery'] : 'legacy-fallback'
      await query(page, entry.label, engines)
      assert.ok(await page.locator('.search-result').count(), `${failure} must produce legacy links`)
      if (failure !== 'old-browser') assert.ok(requests.some(request => request.status === 503), `${failure} must block a requested asset`)
      if (failure === 'old-browser') assert.ok(requests.some(request => request.path === '/search-index.json'))
      assert.ok(requests.filter(r => searchAsset(r.path)).reduce((sum, r) => sum + r.bytes, 0) <= FIRST_SEARCH_BYTES)
      if (entry.slug === 'disney' && failure === 'wasm') await shot(page, 'disney-fallback')
      await context.close()
      report.checks.push(`${entry.slug}: ${failure} fallback`)
    }
    fault = null
  }

  root = resolve('dist/disney')
  rules = await readFile(join(root, '_headers'), 'utf8')
  // Hold and then fail the old query's fragment request after a newer query has rendered.
  let release
  held = new Promise(r => { release = r })
  let heldCount = 0
  fault = path => path.startsWith('/pagefind/fragment/') && (++heldCount === 1)
  const stale = await session()
  await open(stale.page)
  const started = stale.page.waitForRequest(request => new URL(request.url()).pathname.startsWith('/pagefind/fragment/'))
  await stale.page.locator('[data-search-input]').fill('musical mausoleum')
  await started
  await query(stale.page, noMatch, 'legacy-recovery')
  const expected = await stale.page.locator('[data-search-results]').innerText()
  release(); held = null
  await stale.page.waitForTimeout(500)
  assert.equal(await stale.page.locator('[data-search-results]').innerText(), expected, 'stale error/fallback overwrote the new query')
  await stale.context.close()
  report.checks.push('stale fragment failure cannot start/render fallback over a newer query')

  fault = path => searchAsset(path)
  const offline = await session()
  await open(offline.page)
  await query(offline.page, 'haunted', 'error')
  assert.match(await offline.page.locator('[data-search-results]').innerText(), /Search is unavailable/)
  await shot(offline.page, 'disney-error')
  fault = null
  await query(offline.page, 'pirates', 'legacy-fallback')
  assert.ok(await offline.page.locator('.search-result').count(), 'failed legacy fetch must be retryable')
  await offline.context.setOffline(true)
  await query(offline.page, 'haunted', 'legacy-fallback')
  assert.ok(await offline.page.locator('.search-result').count(), 'previously loaded legacy data works offline')
  await offline.context.close()
  report.checks.push('both engines unavailable shows error; legacy retries online and works cached offline')
  report.passed = true
  if (evidence) await writeFile(join(evidence, 'search-report.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  await browser?.close()
  server.closeAllConnections()
  await new Promise(r => server.close(r))
}
