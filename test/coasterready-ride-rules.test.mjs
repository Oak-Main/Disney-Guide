import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData, attractionCoverage } from '../src/lib/data.mjs'
import { eligibilityPayload, heightStatus } from '../src/lib/eligibility.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { ridesPage, heightsPage, parkHub, accessibilityPage } from '../src/pages/park.mjs'
import { heightCheckerPage } from '../src/pages/tools.mjs'

const data = await loadData('coasterguide')
const seasonal = await loadSeasonal('coasterguide', data)
const checker = heightCheckerPage(data).html
const payload = JSON.parse(checker.match(/id="height-data">([\s\S]+?)<\/script>/)[1])
function checkCatalog (park, ride, count, minimums) {
  const catalog = attractionCoverage(park)
  assert.equal(catalog.currentCount, count)
  assert.equal(park.heightAttractions.length, minimums)
  assert.equal(catalog.nonCurrentCount, 0)
  const directory = ridesPage(park, data).html
  const graph = JSON.parse(directory.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph']
  const list = graph.find(item => item['@type'] === 'ItemList')
  assert.equal(list.numberOfItems, count)
  assert.equal(list.itemListElement.filter(item => item.name === ride.name).length, 1)
  assert.ok(directory.includes('id="' + ride.slug + '"'))
  assert.ok(heightsPage(park, data).html.includes(ride.name))
  assert.ok(parkHub(park, data).html.includes('Height requirements</span><span class="hero__meta-value">' + minimums + '</span>'))
  assert.equal(accessibilityPage(park, data).html.includes('<li>' + ride.name + '</li>'), false,
    'An unverified transfer must not appear in an accessibility group')
  const entries = payload.parks.find(p => p.url === park.url).rides.filter(r => r.n === ride.name)
  assert.deepEqual(entries, [{ n: ride.name, ...eligibilityPayload(ride) }])
}

test('MonteZOOMa retains its historical anchor as a single current attraction', () => {
  const park = data.parkBySlug.get('knotts-berry-farm')
  const ride = park.attractionBySlug.get('montezoomas-revenge')
  checkCatalog(park, ride, 12, 5)
  assert.deepEqual(ride.aliases, ["Montezooma's Revenge"])
  assert.equal(ride.name, 'MonteZOOMa: The Forbidden Fortress')
  const listed = seasonal.closuresByResort.get('southern-california').items
  assert.ok(listed.every(item => !/montezooma/i.test(item.name)))
  assert.deepEqual([47.99, 48, 79, 79.01].map(h => heightStatus(h, ride)), ['near', 'review', 'review', 'over'])
})

test('Galacticoaster keeps adult and unaccompanied height conditions distinct', () => {
  const park = data.parkBySlug.get('legoland-florida')
  const ride = park.attractionBySlug.get('galacticoaster')
  checkCatalog(park, ride, 7, 1)
  assert.equal(ride.companionType, 'adult')
  for (const accompanied of [true, false]) assert.equal(heightStatus(35.99, ride, { accompanied }), 'near')
  assert.equal(heightStatus(36, ride), 'companion')
  assert.equal(heightStatus(36, ride, { accompanied: true }), 'review')
  assert.equal(heightStatus(47.99, ride), 'companion')
  assert.equal(heightStatus(48, ride), 'review')
})
