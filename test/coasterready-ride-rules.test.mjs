import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { loadData, attractionCoverage } from '../src/lib/data.mjs'
import { eligibilityPayload, heightStatus } from '../src/lib/eligibility.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { ridesPage, heightsPage, parkHub, accessibilityPage } from '../src/pages/park.mjs'
import { careerLadderPage, heightCheckerPage } from '../src/pages/tools.mjs'
import { guidePage } from '../src/pages/docs.mjs'

const data = await loadData('coasterguide')
const seasonal = await loadSeasonal('coasterguide', data)
const checker = heightCheckerPage(data).html
const payload = JSON.parse(checker.match(/id="height-data">([\s\S]+?)<\/script>/)[1])
function checkCatalog (park, ride, count, minimums, nonCurrent = 0) {
  const catalog = attractionCoverage(park)
  assert.equal(catalog.currentCount, count)
  assert.equal(park.heightAttractions.length, minimums)
  assert.equal(catalog.nonCurrentCount, nonCurrent)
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
  checkCatalog(park, ride, 17, 17, 1)
  assert.deepEqual(ride.aliases, ["Montezooma's Revenge"])
  assert.equal(ride.name, 'MonteZOOMa: The Forbidden Fortress')
  const listed = seasonal.closuresByResort.get('southern-california').items
  assert.ok(listed.every(item => !/montezooma/i.test(item.name)))
  assert.deepEqual([47.99, 48, 79, 79.01, 80].map(h => heightStatus(h, ride)), ['near', 'meets', 'meets', 'over', 'over'])
})

test('Knott’s preserves the Iron Reef anchor in the archive and excludes it from current lists', () => {
  const park = data.parkBySlug.get('knotts-berry-farm')
  const ride = park.attractionBySlug.get('voyage-to-the-iron-reef')
  const directory = ridesPage(park, data).html
  const graph = JSON.parse(directory.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph']
  const listing = graph.find(item => item['@type'] === 'ItemList')
  const entries = payload.parks.find(p => p.url === park.url).rides
  assert.equal(ride.status, 'closed')
  assert.equal(listing.itemListElement.some(item => item.name === ride.name), false)
  assert.equal(entries.some(item => item.n === ride.name), false)
  const archive = directory.split('Closed and non-current catalog records')[1]
  assert.match(archive, /id="voyage-to-the-iron-reef">Voyage to the Iron Reef<\/span>/)
  assert.match(archive, /Closed January 5, 2020\..*Bear-y Tales: Return to the Fair\./)
  assert.ok(archive.includes(ride.retirementSource))
})

test('Knott’s corrected heights reach the checker, including HangTime’s inclusive maximum', () => {
  const park = data.parkBySlug.get('knotts-berry-farm')
  const entries = payload.parks.find(p => p.url === park.url).rides
  for (const [slug, min, max] of [['jaguar', 48, null], ['xcelerator', 52, null], ['hangtime', 48, 77]]) {
    const ride = park.attractionBySlug.get(slug)
    const entry = entries.find(r => r.n === ride.name)
    assert.equal(entry.h, min)
    assert.equal(entry.max, max)
    assert.equal(heightStatus(min - 1, entry), 'near')
    assert.match(heightStatus(min, entry), /^(meets|review)$/)
  }
  const hangtime = entries.find(r => r.n === 'HangTime')
  assert.match(heightStatus(77, hangtime), /^(meets|review)$/)
  assert.equal(heightStatus(78, hangtime), 'over')
})

test('Captain Cranky screens the rider and companion using separate height and age limits', () => {
  const park = data.parkBySlug.get('legoland-california')
  const ride = park.attractionBySlug.get('captain-crankys-challenge')
  const entry = payload.parks.find(p => p.url === park.url).rides.find(r => r.n === ride.name)
  assert.deepEqual(entry.companionMinimum, { age: 14, heightIn: 42 })
  assert.equal(entry.h, 34)
  assert.equal(entry.accompaniedBelow, 42)
  const staticHeights = heightsPage(park, data).html
  assert.doesNotMatch(staticHeights, /id="height-34"/)
  assert.match(staticHeights, /id="height-42"[\s\S]*Minimum first met at this height:<\/strong> Captain Cranky/)
  assert.match(staticHeights, /Rides with recorded companion measurements use the solo threshold here/)
  const guide = guidePage(data.guideBySlug.get('height-requirements'), data).html
  const table = guide.split('Minimums met at each height')[1].split('</table>')[0]
  const bands = table.match(/<tr[^>]*>[\s\S]+?<\/tr>/g)
  const captainBand = bands.filter(row => row.includes("Captain Cranky"))
  assert.equal(captainBand.length, 1)
  assert.match(captainBand[0], /data-value="42"/)
  assert.match(checker, /data-height-companion-age/)
  assert.match(checker, /data-height-companion-inches/)

  for (const candidate of [ride, entry]) {
    const heights = [33, 34, 41, 42]
    const qualifying = { companion: { age: 14, heightIn: 42 } }
    assert.deepEqual(heights.map(h => heightStatus(h, candidate)), ['near', 'companion', 'companion', 'meets'])
    assert.deepEqual(heights.map(h => heightStatus(h, candidate, qualifying)), ['near', 'meets', 'meets', 'meets'])
    assert.equal(heightStatus(41, candidate, { companion: { age: 13, heightIn: 42 } }), 'companion')
    assert.equal(heightStatus(41, candidate, { companion: { age: 14, heightIn: 41 } }), 'companion')
    assert.equal(heightStatus(41, candidate, { accompanied: true }), 'companion')
  }
})

test('Galacticoaster screens the rider and a companion aged 13 or older and 48 inches tall', () => {
  const park = data.parkBySlug.get('legoland-florida')
  const ride = park.attractionBySlug.get('galacticoaster')
  checkCatalog(park, ride, 11, 8, 1)
  assert.deepEqual(ride.companionMinimum, { age: 13, heightIn: 48 })
  assert.equal(heightStatus(35.99, ride, { companion: { age: 13, heightIn: 48 } }), 'near')
  assert.equal(heightStatus(36, ride), 'companion')
  assert.equal(heightStatus(36, ride, { companion: { age: 13, heightIn: 48 } }), 'meets')
  assert.equal(heightStatus(36, ride, { companion: { age: 12, heightIn: 48 } }), 'companion')
  assert.equal(heightStatus(36, ride, { companion: { age: 13, heightIn: 47 } }), 'companion')
  assert.equal(heightStatus(47.99, ride), 'companion')
  assert.equal(heightStatus(48, ride), 'meets')
})

test('the CoasterReady Career Ladder requires a companion only within Galacticoaster’s accompanied height range', async () => {
  const script = await readFile(new URL('../data/coasterguide/assets/js/career-ladder.js', import.meta.url), 'utf8')
  const { rideNote, statusFor } = runInNewContext(script + '\nCareerLadder._internals')
  const page = careerLadderPage(data)
  const ladder = JSON.parse(page.html.match(/id="career-data">([\s\S]+?)<\/script>/)[1])
  const coaster = ladder.coasters.find(ride => ride.id === 'legoland-florida/galacticoaster')
  assert.ok(coaster)
  assert.equal(statusFor(35.99, coaster), 'near')
  assert.equal(rideNote(35.99, coaster), '')
  for (const height of [36, 40, 47.99]) {
    assert.equal(statusFor(height, coaster), 'companion')
    assert.equal(rideNote(height, coaster), ' · supervising companion required below 48 in')
  }
  assert.equal(statusFor(48, coaster), 'meets')
  assert.equal(rideNote(48, coaster), '')
  assert.equal(rideNote(40, { ...coaster, companionType: 'adult' }), ' · adult required from 36 to under 48 inches')
  assert.match(page.html, /src="\/assets\/js\/career-ladder\.js\?v=34\.1"/)
  assert.match(page.html, /<template data-career-links>/)
})

test('every current CoasterReady height names the park page it came from', () => {
  const official = /https:\/\/(?:www\.sixflags\.com|seaworld\.com|www\.legoland\.com|media\.qrtiger\.com\/files\/2025\/07\/gag_sfmm-hhla\.pdf)/
  const unverified = []
  for (const park of data.parks) {
    for (const ride of park.attractions.filter(a => a.isOpen)) {
      if (ride.heightIn == null) unverified.push(`${park.slug}/${ride.slug}`)
      else assert.match(ride.heightNote || '', official, `${park.slug}/${ride.slug} has a height without an official source`)
    }
  }
  assert.deepEqual(unverified.sort(), [
    'legoland-california/driving-school',
    'legoland-florida/driving-school',
    'seaworld-orlando/orca-encounter',
    'seaworld-san-antonio/orca-encounter',
    'seaworld-san-diego/orca-presentation',
  ])
})

test('rides with a lower accompanied height keep the solo height too', () => {
  const rules = {
    'great-adventure/the-dark-knight-coaster': [42, 48],
    'great-adventure/skull-mountain': [44, 48],
    'great-america/whizzer': [36, 42],
    'knotts-berry-farm/sierra-sidewinder': [42, 48],
    'six-flags-over-texas/texas-skyscreamer': [44, 48],
    'seaworld-orlando/ice-breaker': [48, 54],
    'seaworld-orlando/infinity-falls': [42, 48],
    'legoland-florida/boating-school': [34, 48],
  }
  for (const [key, [minimum, solo]] of Object.entries(rules)) {
    const [parkSlug, slug] = key.split('/')
    const ride = data.parkBySlug.get(parkSlug).attractionBySlug.get(slug)
    assert.deepEqual([ride.heightIn, ride.accompaniedBelowIn], [minimum, solo], key)
    assert.equal(heightStatus(minimum - 0.01, ride), 'near', key)
    assert.equal(heightStatus(solo, ride), 'meets', key)
  }
})

test('Flying School is a closed record and Boating School carries its current name', () => {
  const park = data.parkBySlug.get('legoland-florida')
  assert.equal(park.attractionBySlug.get('flying-school').status, 'closed')
  const entries = payload.parks.find(p => p.url === park.url).rides.map(r => r.n)
  assert.equal(entries.includes('Flying School'), false)
  assert.ok(entries.includes('Coast Guard Academy'))
  assert.deepEqual(park.attractionBySlug.get('boating-school').aliases, ['Boating School'])
})

test('any-height rides with a companion rule say so on the park height page', () => {
  const html = heightsPage(data.parkBySlug.get('legoland-california'), data).html
  assert.match(html, /NINJAGO The Ride<\/a> <span class="small muted">\(companion required below 48"\)|NINJAGO The Ride <span class="small muted">\(companion required below 48"\)/)
  assert.match(html, /open at this height too, some only with a supervising companion/)
  const greatAmerica = heightsPage(data.parkBySlug.get('great-america'), data).html
  assert.match(greatAmerica, /Whizzer \(with a supervising companion below 42(?:"|&quot;)\)/)
  assert.doesNotMatch(greatAmerica, /Another 0|Attractions with no verified height figure/)
})
