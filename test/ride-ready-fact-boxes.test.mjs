import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import * as AEO from '../src/lib/aeo.mjs'
import { homePage } from '../src/pages/core.mjs'
import { guidePage } from '../src/pages/docs.mjs'
import { legalPages } from '../src/pages/legal.mjs'

const data = await loadData('disney')
const seasonal = await loadSeasonal('disney', data)
const DISNEY_HOSTS = ['disneyworld.disney.go.com', 'disneyland.disney.go.com']
const text = (value) => String(value)

const boxes = new Map([
  ['home', AEO.homeAeoBlock(data)],
  ['height checker', AEO.heightCheckerAeoArticle(data, '')],
  ['guides', AEO.guidesIndexAeoBlock(data)],
  ['tools', AEO.toolsIndexAeoBlock(data)],
  ['one tool', AEO.genericToolAeoBlock({ id: 'x', name: 'X', summary: 'X.', data })],
  ['about', AEO.aboutAeoBlock(data)],
  ...data.site.resorts.map((r) => [r.slug, AEO.resortAeoBlock(data.resortBySlug.get(r.slug), data)]),
  ...data.parks.map((p) => [p.slug, AEO.parkHubAeoBlock(p, data)]),
  ...data.guides.map((g) => [`guide ${g.slug}`, AEO.guidePageAeoBlock(g, data)]),
].map(([name, box]) => [name, text(box)]))

/** Each key fact as its label, its words and the addresses it cites. */
const keyFacts = (html) => [...html.matchAll(/<li><strong>([^<]+):<\/strong>([\s\S]*?)<\/li>/g)].map(([, label, rest]) => ({
  label,
  words: rest.split('<a href=')[0],
  links: [...rest.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
}))

test('no Ride Ready fact box claims a check that was not made or uses developer language', () => {
  for (const [name, html] of boxes) {
    assert.doesNotMatch(html, /2026-12-14|synchronized with live|primary-source|against primary|WebMCP|>Verified|\bverified (?:\d|20|bands|ranges|rules)|priced snacks|\blive (?:\d|month|park|Ride)|\(undefined|\(\)/i, name)
  }
})

test('every fact box date is the date of a recorded check, or the review month', () => {
  const { heights, prices } = AEO.RIDE_READY_CHECKED
  for (const [name, html] of boxes) {
    const [, label, date] = html.match(/>(Last updated|Last reviewed): ([\d-]+)<\/time>/)
    if (label === 'Last reviewed') assert.match(date, /^\d{4}-\d{2}$/, name)
    else assert.ok([heights, prices].includes(date), `${name}: ${date}`)
  }
  assert.match(boxes.get('guide what-to-pack'), /Last reviewed: 2026-07</)
})

test('Disney pages are cited only for heights, park names and Lightning Lane', () => {
  for (const [name, html] of boxes) {
    for (const fact of keyFacts(html)) {
      for (const link of fact.links.filter((url) => DISNEY_HOSTS.includes(new URL(url).hostname))) {
        const topic = link.includes('lightning-lane') ? /lightning lane|multi pass|selections/i : /height|minimum|requirement|\d+ ?in\b|parks|\d+ inches/i
        assert.match(`${fact.label} ${fact.words}`, topic, `${name}: ${fact.label} cites ${link}`)
      }
    }
  }
})

test('each park cites the height list of its own resort', () => {
  for (const park of data.parks) {
    const { links } = keyFacts(boxes.get(park.slug)).find((fact) => fact.label === 'Height requirements')
    const host = park.resort === 'disneyland' ? 'disneyland.disney.go.com' : 'disneyworld.disney.go.com'
    assert.ok(links.length && links.every((url) => new URL(url).hostname === host), park.slug)
  }
})

test('a takeaway cites only the pages recorded for it', () => {
  for (const guide of data.guides) {
    const facts = keyFacts(boxes.get(`guide ${guide.slug}`))
    facts.forEach((fact, i) => assert.deepEqual(fact.links, (guide.keyPointSources?.[i] || []).map((s) => s.url), `${guide.slug} ${i + 1}`))
  }
})

test('Ride Ready pages show a review month, not a verified one', () => {
  const guide = guidePage(data.guideBySlug.get('what-to-pack'), data).html
  assert.match(guide, /Last reviewed/)
  assert.doesNotMatch(guide, /Last verified/)
  const home = homePage(data, seasonal).html
  assert.doesNotMatch(home, /Every fact is dated|month it was checked|Snacks with real prices/)
})

test('the Ride Ready policy says what was checked and does not claim that a person checked everything', () => {
  const pages = legalPages(data, seasonal).map((page) => page.html).join('\n')
  assert.match(pages, /What has been checked, and what has not/)
  assert.match(pages, new RegExp(`all ${data.allHeightAttractions.length} minimum heights`))
  assert.match(pages, /compiled in July 2026 with AI help/)
  assert.doesNotMatch(pages, /checked by a person against a primary source|when a person last put eyes|a person last checked|never the source of a fact|primary-source verification/)
})
