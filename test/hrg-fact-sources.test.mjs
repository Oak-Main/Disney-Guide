import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { needsFactSources, factSourceProblems } from '../src/lib/fact-sources.mjs'
import { attractionPage } from '../src/pages/park.mjs'
import { guidePage } from '../src/pages/docs.mjs'
import { legalPages } from '../src/pages/legal.mjs'

const data = await loadData('universal')
const rides = data.parks.flatMap((park) => park.attractions).filter(needsFactSources)
const ride = (park, slug) => data.parkBySlug.get(park).attractionBySlug.get(slug)

test('every operating Universal ride with a height limit records official sources', () => {
  assert.equal(rides.length, 41)
  for (const item of rides) assert.deepEqual(factSourceProblems(item), [], item.slug)
})

test('a missing, unofficial, undated or future source is reported', () => {
  const good = rides[0]
  const withSource = (change) => ({ ...good, factSources: { ...good.factSources, ...change } })
  assert.equal(factSourceProblems({ ...good, factSources: undefined }).length, 1)
  assert.match(factSourceProblems(withSource({ height: 'https://example.com/heights' }))[0], /factSources\.height/)
  assert.match(factSourceProblems(withSource({ access: null }))[0], /factSources\.access/)
  assert.match(factSourceProblems(withSource({ express: 'https://www.universalorlando.com.example.com/' }))[0], /factSources\.express/)
  assert.match(factSourceProblems(withSource({ checked: '2026-02-31' }))[0], /YYYY-MM-DD/)
  assert.match(factSourceProblems(withSource({ checked: '2026-12-24' }), '2026-12-23')[0], /future/)
  const { singleRider, ...rest } = good.factSources
  assert.match(factSourceProblems({ ...good, factSources: rest })[0], /singleRider/)
})

test('closed rides and rides without a height limit do not need sources', () => {
  assert.equal(needsFactSources({ status: 'closed', heightIn: 40 }), false)
  assert.equal(needsFactSources({ status: 'open', heightIn: null }), false)
  assert.equal(needsFactSources({ status: 'open', heightIn: 0 }), false)
})

test('ride pages link the sources and only state a single rider line that Universal lists', () => {
  for (const item of rides.filter((entry) => entry.hasPage)) {
    const { html } = attractionPage(item, data)
    const note = html.match(/<p class="small muted" data-fact-sources>[\s\S]*?<\/p>/)?.[0]
    assert.ok(note, item.slug)
    assert.match(note, /December 24, 2026/)
    assert.ok(note.includes(item.factSources.height), item.slug)
    const value = html.match(/<dt>Single rider<\/dt>\s*<dd>([^<]*)/)?.[1].trim()
    if (item.factSources.singleRider) assert.equal(value, 'Yes', item.slug)
    else assert.match(value, /check the app$/, item.slug)
  }
})

test('the seven smaller-child rides in Hollywood have the companion rule from the official guide', () => {
  const hollywood = data.parkBySlug.get('universal-studios-hollywood').attractions.filter((a) => needsFactSources(a) && a.heightIn < 48)
  assert.equal(hollywood.length, 7)
  for (const item of hollywood) {
    assert.equal(item.accompaniedBelowIn, 48, item.slug)
    assert.ok(!item.companionRuleUnverified, item.slug)
  }
})

test('rides that need independent walking are not described as a plain transfer', () => {
  for (const [park, slug] of [
    ['islands-of-adventure', 'jurassic-world-velocicoaster'],
    ['islands-of-adventure', 'harry-potter-and-the-forbidden-journey'],
    ['universal-studios-hollywood', 'harry-potter-and-the-forbidden-journey'],
    ['universal-studios-hollywood', 'fast-and-furious-hollywood-drift'],
  ]) assert.equal(ride(park, slug).accessibility.transfer, 'must-walk', `${park}/${slug}`)
})

test('no page says Hagrid\'s never had Express or a single rider line', () => {
  const guide = guidePage(data.guideBySlug.get('single-rider'), data).html
  assert.doesNotMatch(guide, /there never has been/)
  const { html } = attractionPage(ride('islands-of-adventure', 'hagrids-magical-creatures-motorbike-adventure'), data)
  assert.match(html, /left Universal Express on July 1, 2026/)
  assert.doesNotMatch(html, /since it opened in 2019|never has been/)
})

test('the Hollywood policy says what was checked and does not claim that a person checked everything', () => {
  const pages = legalPages(data).map((page) => page.html).join('\n')
  assert.match(pages, /What has been checked, and what has not/)
  assert.match(pages, /compiled in July 2026 with AI help/)
  assert.doesNotMatch(pages, /checked by a person against a primary source|when a person last put eyes|a person last checked|never the source of a fact/)
})
