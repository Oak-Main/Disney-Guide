import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { heightStatus } from '../src/lib/eligibility.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { touristAttraction } from '../src/lib/schema.mjs'
import { presentClosureItem } from '../src/lib/closure-window.mjs'
import { attractionPage, heightsPage } from '../src/pages/park.mjs'
import { closuresPage } from '../src/seasonal/reference.mjs'
import { statusParkPage } from '../src/seasonal/status.mjs'
import { reasonsToBump, withBuildDate } from '../scripts/bump-build-date.mjs'

const data = await loadData('disney')
const ride = (park, slug) => data.parkBySlug.get(park).attractionBySlug.get(slug)
const named = (park, text) => data.parkBySlug.get(park).attractions.find((a) => a.name.includes(text))

test('Disneyland Resort heights match what the park lists', () => {
  assert.equal(named('disneyland-park', 'Smugglers Run').heightIn, 38)
  assert.equal(named('hollywood-studios', 'Smugglers Run').heightIn, 38)
  assert.equal(named('california-adventure', 'Inside Out').heightIn, 0)
  assert.equal(named('california-adventure', 'Golden Zephyr').heightIn, 0)
})

test('a verified any-height ride is listed as such and never as a zero-inch minimum', () => {
  const park = data.parkBySlug.get('california-adventure')
  const zephyr = named('california-adventure', 'Golden Zephyr')
  assert.ok(!park.heightAttractions.includes(zephyr))
  assert.ok(!park.noHeightAttractions.includes(zephyr))
  assert.ok(park.anyHeightAttractions.includes(zephyr))
  const page = heightsPage(park, data).html
  assert.match(page, /Attractions open to any height/)
  assert.doesNotMatch(page, />0"|\b0 inches/)
  const inside = attractionPage(named('california-adventure', 'Inside Out'), data).html
  assert.doesNotMatch(inside, />0"|\b0 inches|0-inch/)
  assert.match(JSON.stringify(touristAttraction(data.site, zephyr)), /No minimum height/)
})

test('a missing height is still unverified, not cleared', () => {
  const missing = data.parks.flatMap((p) => p.attractions).find((a) => a.isOpen && a.heightIn == null)
  assert.equal(heightStatus(60, { ...missing, heightIn: null }), 'unknown')
})

test('rides that closed are closed, and rides that are running are open', () => {
  const closed = {
    'animal-kingdom': ['triceratop-spin', 'the-boneyard', 'affection-section', 'habitat-habit', 'the-animation-experience', 'dinosaur'],
    'hollywood-studios': ['star-wars-launch-bay', 'disney-junior-play-and-dance', 'lightning-mcqueens-racing-academy'],
    'magic-kingdom': ['frontierland-shootin-arcade', 'walt-disneys-carousel-of-progress'],
  }
  const open = {
    'animal-kingdom': ['blueys-wild-world', 'jumping-junction'],
    'hollywood-studios': ['the-magic-of-disney-animation', 'disney-jr-mickey-mouse-clubhouse-live'],
    'california-adventure': ['monsters-inc-mike-and-sulley-to-the-rescue'],
  }
  for (const [park, slugs] of Object.entries(closed)) for (const slug of slugs) assert.equal(ride(park, slug).isOpen, false, slug)
  for (const [park, slugs] of Object.entries(open)) for (const slug of slugs) assert.equal(ride(park, slug).isOpen, true, slug)
  assert.equal(data.parkBySlug.get('california-adventure').attractionBySlug.has('the-magic-of-disney-animation'), false)
})

test('an open-ended closure is scheduled before its first day and a refurbishment from then on', () => {
  const item = { name: 'Example', status: 'scheduled', closedFrom: '2027-01-11' }
  assert.equal(presentClosureItem(item, '2027-01-10').status, 'scheduled')
  assert.equal(presentClosureItem(item, '2027-01-11').status, 'refurbishment')
  assert.equal(presentClosureItem(item, '2027-12-01').status, 'refurbishment')
  assert.throws(() => presentClosureItem({ ...item, closedFrom: '2027-02-31' }, '2027-01-01'), /real YYYY-MM-DD/)
})

test('Haunted Mansion moves through its January closure on the status board', async () => {
  const mansion = named('disneyland-park', 'Haunted Mansion').slug
  const on = async (day) => {
    const when = new Date(`${day}T20:00:00Z`)
    const fresh = await loadData('disney')
    const seasonal = await loadSeasonal('disney', fresh, when)
    const html = statusParkPage(fresh.parkBySlug.get('disneyland-park'), fresh, seasonal, when).html
    return html.match(new RegExp(`data-ride="${mansion}"[\\s\\S]*?</div>`))[0]
  }
  assert.match(await on('2027-01-10'), />Scheduled January 11–21, 2027</)
  assert.match(await on('2027-01-21'), />Closed January 11–21, 2027</)
  assert.match(await on('2027-01-22'), />No closure listed</)
})

test('the closures pages print their planning sections', async () => {
  const seasonal = await loadSeasonal('disney', await loadData('disney'))
  for (const [resort, text] of [['disneyland', 'Monsters, Inc. is still open'], ['walt-disney-world', 'Transport and water parks']]) {
    assert.ok(closuresPage(seasonal.closuresByResort.get(resort), seasonal).html.includes(text), resort)
  }
})

test('the build date moves only on days that change a page', () => {
  const items = [{ name: 'Ride', closedFrom: '2027-01-11', closedThrough: '2027-01-21' }]
  assert.deepEqual(reasonsToBump('2027-01-05', '2027-01-10', items), [])
  assert.deepEqual(reasonsToBump('2027-01-10', '2027-01-11', items), ['Ride closes on 2027-01-11'])
  assert.deepEqual(reasonsToBump('2027-01-11', '2027-01-21', items), [])
  assert.deepEqual(reasonsToBump('2027-01-11', '2027-01-22', items), ['Ride ended on 2027-01-21'])
  assert.deepEqual(reasonsToBump('2026-12-31', '2027-01-01', []), ['the month is now 2027-01'])
  assert.deepEqual(reasonsToBump('2027-01-05', '2027-01-05', items), [])
  const source = "export const BUILD_MONTH = '2026-12'\nexport const BUILD_DATE = '2026-12-31'\n"
  assert.equal(withBuildDate(source, '2027-01-01'), "export const BUILD_MONTH = '2027-01'\nexport const BUILD_DATE = '2027-01-01'\n")
  assert.throws(() => withBuildDate('nothing here', '2027-01-01'), /not found/)
})
