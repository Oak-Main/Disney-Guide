import test from 'node:test'
import assert from 'node:assert/strict'
import { loadData, urls } from '../src/lib/data.mjs'
import { legalPages } from '../src/pages/legal.mjs'
import { myRidersPage } from '../src/pages/tools.mjs'
import { statusIndex, statusParkPage } from '../src/seasonal/status.mjs'

const guide = await loadData('disney')
const docs = new Map(legalPages(guide).map(page => [page.url, page.html]))
const policy = docs.get(urls.privacy())

test('privacy covers device choices, live services and a real contact route', () => {
  for (const key of ['rider-profiles', 'rrg-height', 'rrg-food', 'psg-timing', 'rrg-welcomed',
    'rrg-status-id', 'cf_zaraz_client', '_ga', '_ga_*']) {
    assert.ok(policy.includes(`<code>${key}</code>`), key)
  }
  for (const term of ['December 12, 2026', 'Cloudflare Turnstile', 'Google Analytics 4',
    'Global Privacy Control', 'Do Not Track', 'Zaraz', 'across our sites',
    'mailto:hello@ridereadyguide.com', 'Records can remain longer between cleanups']) {
    assert.ok(policy.includes(term), term)
  }
  assert.doesNotMatch(policy, /no forms|nothing about you|no database|which four values|Before any analytics|deleted within a day|Stripe/i)
  for (const [, target] of policy.matchAll(/href="#([a-z-]+)"/g)) assert.ok(policy.includes(`id="${target}"`), target)
  assert.ok(docs.get(urls.contact()).includes('href="/privacy/#rights"'))
  assert.ok(docs.get(urls.terms()).includes('href="/privacy/#ride-reports"'))
})

test('GA4 disclosures follow the configured tag rather than the optional Cloudflare consent bar', () => {
  const noTag = { ...guide, site: { ...guide.site, analytics: {} } }
  const page = legalPages(noTag).find(p => p.url === urls.privacy()).html
  assert.doesNotMatch(page, /Google Analytics 4|googletagmanager\.com|gaoptout/)
  assert.match(page, /Cloudflare Zaraz/)
})

test('a native form cannot submit rider details, even before the local script starts', () => {
  const html = myRidersPage(guide).html
  assert.match(html, /<head>[\s\S]*?<meta http-equiv="Content-Security-Policy" content="form-action 'none'">[\s\S]*?<\/head>/)
  assert.match(html, /href="\/privacy\/#local"/)
  assert.match(html, /Turn on JavaScript to save a rider/)
  assert.doesNotMatch(policy, /form-action 'none'/)
})

test('every Ride Ready status board explains the submission before the controls', () => {
  const pages = [statusIndex(guide), ...guide.parks.map(park => statusParkPage(park, guide))]
  for (const { url, html } of pages) {
    const note = html.indexOf('href="/privacy/#ride-reports"')
    assert.ok(note > 0, url)
    if (url !== urls.statusIndex()) assert.ok(note < html.indexOf('data-status-board='), url)
    assert.doesNotMatch(html, /nothing tracked|anonymous pings|expires exactly/i)
  }
})

test('independent park editions do not inherit the Ride Ready notice', async () => {
  for (const slug of ['universal', 'coasterguide']) {
    const data = await loadData(slug)
    const policy = legalPages(data).find(p => p.url === urls.privacy()).html
    assert.doesNotMatch(policy, /mailto:hello@ridereadyguide\.com/)
    if (slug === 'coasterguide') assert.doesNotMatch(policy, /cf_zaraz_client/)
    assert.doesNotMatch(myRidersPage(data).html, /form-action 'none'/)
    assert.doesNotMatch(statusIndex(data).html, /href="\/privacy\/#ride-reports"/)
  }
})
