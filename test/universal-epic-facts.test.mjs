import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { accessibilityPage, attractionPage } from '../src/pages/park.mjs'
import { closuresIndex, closuresPage } from '../src/seasonal/reference.mjs'

const data = await loadData('universal')
const epic = data.parkBySlug.get('epic-universe')
const ride = (slug) => epic.attractionBySlug.get(slug)
const on = async (day) => {
  const asOf = new Date(`${day}T12:00:00.000Z`)
  const seasonal = await loadSeasonal('universal', await loadData('universal'), asOf)
  const page = (resort) => closuresPage(seasonal.closuresByResort.get(resort), seasonal, asOf).html
  return { orlando: page('universal-orlando'), hollywood: page('universal-hollywood'), index: closuresIndex(seasonal, asOf).html }
}

test('both inverting Epic Universe rides say so', () => {
  for (const slug of ['stardust-racers', 'dragon-racers-rally']) {
    const { html } = attractionPage(ride(slug), data)
    assert.match(html, /goes upside down/, slug)
    assert.doesNotMatch(html, /never goes upside down|There are no inversions/, slug)
  }
})

test("Dragon Racer's Rally is the only Epic Universe ride without Express", () => {
  const rides = epic.attractions.filter((a) => a.heightIn || ['constellation-carousel', 'fyre-drill'].includes(a.slug))
  assert.deepEqual(rides.filter((a) => a.lightningLane === 'none').map((a) => a.slug), ['dragon-racers-rally'])
  assert.match(attractionPage(ride('dragon-racers-rally'), data).html, /48 inches \(122 cm\)/)
})

test('the walking and prosthetics rules reach the ride and accessibility pages', () => {
  const walk = ['stardust-racers', 'dragon-racers-rally', 'monsters-unchained-the-frankenstein-experiment']
  assert.deepEqual(epic.attractions.filter((a) => a.accessibility.transfer === 'must-walk').map((a) => a.slug), walk)
  for (const slug of walk) assert.match(attractionPage(ride(slug), data).html, /must be able to walk independently/, slug)
  for (const slug of walk.slice(0, 2)) assert.match(attractionPage(ride(slug), data).html, /Prosthetic limbs are not permitted/, slug)
  const page = accessibilityPage(epic, data).html
  assert.match(page, /id="transfer-must-walk"/)
  assert.doesNotMatch(page, /\]\(https:/)
})

test('seven Epic Universe rides carry a single rider line', () => {
  assert.equal(epic.attractions.filter((a) => a.singleRider).length, 7)
})

test('the closure trackers name the resort and list what Universal lists', async () => {
  const { orlando, hollywood, index } = await on('2026-12-24')
  assert.match(orlando, /<title>Universal Orlando closures/)
  assert.match(hollywood, /<title>Universal Studios Hollywood closures/)
  for (const text of ['Jurassic Park River Adventure', 'Po Live', 'Bilge-Rat Barges', 'Fyre Drill', 'Ripsaw Falls', 'Volcano Bay']) assert.ok(orlando.includes(text), text)
  assert.match(hollywood, /Super Silly Fun Land Wet Play Area/)
  assert.match(hollywood, /March 28, 2027/)
  for (const page of [orlando, hollywood, index]) assert.doesNotMatch(page, /Forbidden Journey|Nothing Verified|Nothing tracked/)
})

test('tracker dates match the visit notes', async () => {
  const seasonal = await loadSeasonal('universal', data, new Date('2026-12-24T12:00:00.000Z'))
  for (const item of seasonal.closuresByResort.get('universal-orlando').items) {
    const note = data.parkBySlug.get(item.parkSlug).visitNotes?.find((n) => n.name.replaceAll('’', "'").startsWith(item.name))
    if (item.name === 'Po Live') continue
    assert.ok(note, item.name)
    // River Adventure's note runs through its reopening day.
    const last = item.attractionSlug === 'jurassic-park-river-adventure' ? '2027-01-27' : item.closedThrough
    assert.equal(note.until, last, item.name)
  }
})

test('closures leave the trackers after their last day', async () => {
  const february = (await on('2027-02-05')).orlando
  assert.doesNotMatch(february, />Fyre Drill</)
  assert.doesNotMatch(february, />Jurassic Park River Adventure</)
  assert.match(february, />Popeye &amp; Bluto/)
  assert.doesNotMatch((await on('2027-03-28')).hollywood, /<td[^>]*>[^<]*Wet Play Area/)
})
