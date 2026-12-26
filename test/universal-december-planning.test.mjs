import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { BUILD_MONTH } from '../src/lib/staleness.mjs'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { homePage } from '../src/pages/core.mjs'
import { attractionPage, firstTimerPage, landPage, ridesPage } from '../src/pages/park.mjs'
import { eventPage } from '../src/seasonal/events.mjs'
import { pricePage } from '../src/seasonal/reference.mjs'

const data = await loadData('universal')
const seasonal = await loadSeasonal('universal', data, new Date('2026-12-12T00:00:00Z'))

test('Grinchmas shows the confirmed edition in the guide and on the homepage', () => {
  const event = seasonal.eventBySlug.get('grinchmas-at-universal-hollywood')
  const page = eventPage(event, seasonal).html
  const schema = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])
  const program = schema['@graph'].find(item => [item['@type']].flat().includes('Event'))

  assert.equal(program.startDate, '2026-11-21')
  assert.equal(program.endDate, '2027-01-03')
  assert.match(page, /November 21, 2026 through January 3, 2027/)
  assert.match(page, /href="https:\/\/www\.universalstudioshollywood\.com\/web\/en\/us\/calendar-and-hours\//)
  assert.doesNotMatch(page, /not yet announced/)
  // The homepage features the events of the build month, so this card belongs to December's builds.
  if (BUILD_MONTH !== '2026-12') return
  const home = homePage(data, seasonal).html
  assert.match(home, /data-season-until="2027-01-03"[^>]*>[\s\S]*?Grinchmas runs November 21, 2026–January 3, 2027/)
})

test('the annual pass page states the Epic reservation rule and orders each tier by price', () => {
  const price = seasonal.prices.find(price => price.slug === 'annual-passes')
  const page = pricePage(price, seasonal).html

  assert.match(page, /Visits start January 4, 2027, and each one needs a reservation in advance/)
  assert.match(page, /two active Epic reservations at a time/)
  assert.ok(page.indexOf('Epic Universe access with an Orlando annual pass') < page.indexOf('What it costs'))
  // Universal prices these passes by residency, not by date, so the default callout would be wrong.
  assert.match(page, /lower figure is the Florida resident price/)
  assert.doesNotMatch(page, /Prices vary by date, park, and demand/)
  for (const suffix of [', two original parks', ' with Epic Universe']) {
    const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum'].map((tier) => price.rows.find((row) => row.label === `${tier} pass${suffix}`))
    for (let i = 1; i < tiers.length; i++) {
      assert.ok(tiers[i].rangeUsd[0] > tiers[i - 1].rangeUsd[0] && tiers[i].rangeUsd[1] > tiers[i - 1].rangeUsd[1])
    }
  }
})

test('the Epic itinerary displays the published Fyre Drill window without a Monsters Unchained closure', () => {
  const park = data.parkBySlug.get('epic-universe')
  const itinerary = firstTimerPage(park, data).html
  assert.match(itinerary, /Fyre Drill closed January 25–February 4, 2027/)
  assert.doesNotMatch(itinerary, /Monsters Unchained.*closed December 11–15/)
  assert.ok(park.attractionBySlug.get('monsters-unchained-the-frankenstein-experiment').isOpen)
})

test('the archived production stays closed and links to its successor', () => {
  const park = data.parkBySlug.get('universal-studios-florida')
  const original = park.attractionBySlug.get('universal-orlandos-horror-make-up-show')
  assert.equal(original.isOpen, false)
  for (const page of [attractionPage(original, data), ridesPage(park, data), landPage(original.landInfo, data)]) {
    assert.match(page.html, /opened December 11, 2026/)
    assert.ok(page.html.includes('href="https://www.universalorlando.com/web/en/us/things-to-do/shows/universal-orlandos-horror-make-up-show"'))
  }
})

test('Islands of Adventure uses the revised US maintenance windows', () => {
  const page = firstTimerPage(data.parkBySlug.get('islands-of-adventure'), data).html
  assert.match(page, /Barges January 15-February 15, 2027/)
  assert.match(page, /Ripsaw Falls February 17-21, 2027/)
  // Universal dropped this closure from its calendar by December 24, 2026.
  assert.doesNotMatch(page, /Forbidden Journey February 22/)
  assert.doesNotMatch(page, /January 4-8|January 9-February 2/)
})

test('parking pages agree on the December 2026 prices and the one-payment rule', async () => {
  const read = async (path) => JSON.parse(await readFile(new URL(`../data/universal/${path}`, import.meta.url), 'utf8'))
  const parking = await read('seasonal/prices/parking-and-transportation.json')
  const price = (label, resort) => parking.rows.find((r) => r.label.startsWith(label) && r.resort === resort).rangeUsd
  assert.deepEqual(price('Regular self-parking', 'universal-orlando'), [35, 35])
  assert.deepEqual(price('General parking before 5 p.m.', 'universal-hollywood'), [40, 40])
  assert.match(JSON.stringify(parking.faqs), /Yes, on the same day/)
  for (const slug of ['epic-universe', 'islands-of-adventure', 'universal-studios-florida']) {
    assert.match((await read(`parks/${slug}/park.json`)).gettingThere.parking, /\$35/, slug)
  }
  const hollywood = (await read('parks/universal-studios-hollywood/park.json')).gettingThere.parking
  assert.match(hollywood, /\$40 per car before 5 p\.m\./)
})

test('only the three Express hotels are priced as including Express Pass', async () => {
  const hotels = JSON.parse(await readFile(new URL('../data/universal/seasonal/prices/hotels.json', import.meta.url), 'utf8'))
  const included = hotels.rows.filter((r) => /Express Pass included/.test(r.label))
  assert.equal(included.length, 1)
  for (const name of ['Royal Pacific', 'Hard Rock', 'Portofino Bay']) assert.ok(included[0].note.includes(name), name)
  for (const name of ['Sapphire Falls', 'Helios Grand']) assert.ok(!included[0].note.includes(name), name)
})
