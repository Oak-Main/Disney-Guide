import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

import { loadData, urls } from '../src/lib/data.mjs'
import { ga4AsksFirst, ga4Bootstrap, ga4Ids, GA4_CHOICE_KEY } from '../src/lib/ga4.mjs'
import { legalPages } from '../src/pages/legal.mjs'

const data = await loadData('universal')
const script = ga4Bootstrap(data.site)
const privacy = legalPages(data).find((p) => p.url === urls.privacy()).html

/** Runs /ga4.js in a minimal page and reports whether it loaded Google Analytics or asked. */
async function visit ({ trace, choice = null }) {
  const store = new Map(choice ? [[GA4_CHOICE_KEY, choice]] : [])
  const loaded = []
  const bars = []
  let cookie = '_ga=1; _ga_ABC=2; other=3'
  const expired = []
  const element = () => ({
    attrs: {}, listeners: {},
    setAttribute (k, val) { this.attrs[k] = val },
    addEventListener (type, fn) { this.listeners[type] = fn },
    querySelector: () => ({ focus () {} }),
    remove () { bars.splice(bars.indexOf(this), 1) },
  })
  const window = {}
  const document = {
    readyState: 'complete',
    get cookie () { return cookie },
    set cookie (val) { expired.push(val) },
    createElement: element,
    getElementById: () => null,
    querySelector: () => bars[0] || null,
    head: { appendChild: (s) => loaded.push(s.src) },
    body: { appendChild: (b) => bars.push(b) },
  }
  runInNewContext(script, {
    window, document,
    location: { pathname: '/', hostname: 'hollywoodrideguide.com' },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, val) => store.set(k, val) },
    fetch: async (url) => {
      assert.equal(url, '/cdn-cgi/trace')
      if (trace === null) throw new Error('offline')
      return { ok: true, text: async () => trace }
    },
  })
  await new Promise((resolve) => setImmediate(resolve))
  const answer = (value) => bars[0].listeners.click({ target: { closest: () => ({ getAttribute: () => value }) } })
  return { loaded, bars, store, window, expired, answer }
}

test('no page asks Google for anything in its markup', () => {
  assert.equal(ga4AsksFirst(data.site), true)
  assert.doesNotMatch(privacy, /<script[^>]*googletagmanager/)
  assert.match(privacy, /<script async src="\/ga4\.js\?v=[\w-]+"><\/script>/)
})

test('visitors in Europe, or in an unknown country, are asked and nothing loads', async () => {
  for (const trace of ['ip=x\nloc=DE\ntls=y', 'loc=GB', 'loc=CH', 'loc=NO', 'loc=RE', 'loc=XX', 'loc=T1', 'no country', null]) {
    const v = await visit({ trace })
    assert.deepEqual(v.loaded, [], String(trace))
    assert.equal(v.bars.length, 1, String(trace))
    assert.equal(v.window.dataLayer, undefined, String(trace))
  }
})

test('visitors elsewhere are counted without a question', async () => {
  const v = await visit({ trace: 'ip=x\nloc=US\ntls=y' })
  assert.deepEqual(v.loaded, [`https://www.googletagmanager.com/gtag/js?id=${ga4Ids(data.site)[0]}`])
  assert.equal(v.bars.length, 0)
  const configured = Array.from(v.window.dataLayer, (a) => [...a]).filter((a) => a[0] === 'config').map((a) => a[1])
  assert.deepEqual(configured, ga4Ids(data.site))
})

test('Allow loads Google Analytics, No thanks removes its cookies, and both are remembered', async () => {
  const yes = await visit({ trace: 'loc=FR' })
  yes.answer('granted')
  assert.equal(yes.loaded.length, 1)
  assert.equal(yes.store.get(GA4_CHOICE_KEY), 'granted')
  assert.equal(yes.bars.length, 0)

  const no = await visit({ trace: 'loc=FR' })
  no.answer('denied')
  assert.equal(no.loaded.length, 0)
  assert.equal(no.store.get(GA4_CHOICE_KEY), 'denied')
  assert.ok(no.expired.some((c) => c.startsWith('_ga_ABC=; Max-Age=0')))
  assert.ok(!no.expired.some((c) => c.startsWith('other=')))
  for (const id of ga4Ids(data.site)) assert.equal(no.window[`ga-disable-${id}`], true)
})

test('a saved answer wins over the country', async () => {
  const no = await visit({ trace: 'loc=US', choice: 'denied' })
  assert.equal(no.loaded.length + no.bars.length, 0)
  const yes = await visit({ trace: 'loc=DE', choice: 'granted' })
  assert.equal(yes.loaded.length, 1)
  assert.equal(yes.bars.length, 0)
})

test('the service worker never answers the country question from a saved copy', async () => {
  const sw = await readFile(new URL('../assets/sw.js', import.meta.url), 'utf8')
  const skip = sw.indexOf("url.pathname.indexOf('/cdn-cgi/') === 0) return")
  assert.ok(skip > 0 && skip < sw.indexOf('event.respondWith'))
})

test('a misspelled consent mode stops the build', () => {
  assert.throws(() => ga4Bootstrap({ analytics: { gtagId: 'G-ABCD1234', consent: 'eu' } }), /not a known mode/)
})

test('the privacy page names what the site saves and loads, and drops the old claims', () => {
  for (const key of ['rider-profiles', 'rrg-height', 'rrg-food', 'psg-timing', 'rrg-welcomed', 'rrg-status-id',
    'haunt-planner-', GA4_CHOICE_KEY, '_ga', '_ga_*', 'cf_zaraz_client']) {
    assert.ok(privacy.includes(`<code>${key}</code>`), key)
  }
  for (const term of ['Google Analytics 4', 'Cloudflare Turnstile', 'Zaraz', 'ingest.oakandmain.dev', 'database',
    'mailto:hello@hollywoodrideguide.com', 'https://tools.google.com/dlpage/gaoptout']) {
    assert.ok(privacy.includes(term), term)
  }
  assert.doesNotMatch(privacy, /no forms|nothing about you|There is no application server|consent management platform|deleted within a day/i)
  for (const [, target] of privacy.matchAll(/href="#([a-z-]+)"/g)) assert.ok(privacy.includes(`id="${target}"`), target)
})

test('no seller is described as paying while no partner account exists', () => {
  const { affiliates, legal, home } = data.site
  assert.deepEqual(Object.keys(affiliates), ['tickets', 'packagesDisneyland'])
  for (const partner of Object.values(affiliates)) assert.equal(partner.commission, false)
  assert.match(legal.affiliateDisclosure, /earn nothing if you buy/)
  assert.match(home['funding.body[0]'], /No link here pays a commission/)
  const page = legalPages(data).find((p) => p.url === urls.affiliate()).html
  assert.doesNotMatch(page, /Amazon|We earn a commission|Some links here earn/)
})
