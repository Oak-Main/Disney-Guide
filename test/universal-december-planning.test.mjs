import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { homePage } from '../src/pages/core.mjs'
import { firstTimerPage } from '../src/pages/park.mjs'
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
  const home = homePage(data, seasonal).html
  assert.match(home, /data-season-until="2027-01-03"[^>]*>[\s\S]*?Grinchmas runs November 21, 2026–January 3, 2027/)
})

test('Orlando rollout and launch figures appear above the historical annual-pass prices', () => {
  const price = seasonal.prices.find(price => price.slug === 'annual-passes')
  const page = pricePage(price, seasonal).html

  assert.match(page, /December 1 for Platinum.*December 9 for Gold.*December 19 for Silver.*December 21 for Bronze/)
  assert.match(page, /January 4, 2027, and require a separate park reservation/)
  assert.match(page, /two active Epic reservations at a time/)
  assert.match(page, /\$449\.99 Bronze, \$579\.99 Silver, \$799\.99 Gold and \$1,199\.99 Platinum/)
  assert.ok(page.indexOf('Epic Universe access for existing Orlando passholders') < page.indexOf('What it costs'))
})

test('the Epic itinerary displays the published Fyre Drill window without a Monsters Unchained closure', () => {
  const park = data.parkBySlug.get('epic-universe')
  const itinerary = firstTimerPage(park, data).html
  assert.match(itinerary, /Fyre Drill closed January 25–February 4, 2027/)
  assert.doesNotMatch(itinerary, /Monsters Unchained.*closed December 11–15/)
  assert.ok(park.attractionBySlug.get('monsters-unchained-the-frankenstein-experiment').isOpen)
})
