import test from 'node:test'
import assert from 'node:assert/strict'
import { heightStatus, isCurrentAttraction } from '../src/lib/eligibility.mjs'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { ridesPage, heightsPage } from '../src/pages/park.mjs'
import { statusParkPage } from '../src/seasonal/status.mjs'

const data = await loadData('coasterguide')
const ride = (park, slug) => data.parkBySlug.get(park).attractionBySlug.get(slug)

// Minimum, height to ride alone and maximum, as the parks' own pages listed them on December 25, 2026.
const HEADLINERS = [
  ['six-flags-over-texas', 'tormenta-rampaging-run', 48, null, 78],
  ['great-america', 'wrath-of-rakshasa', 48, null, 78],
  ['great-adventure', 'the-flash-vertical-velocity', 48, 56, null],
  ['great-america', 'the-flash-vertical-velocity', 52, null, 80],
  ['magic-mountain', 'wonder-woman-flight-of-courage', 48, null, null],
  ['seaworld-orlando', 'penguin-trek', 42, 52, 78],
  ['seaworld-san-antonio', 'texas-stingray', 46, null, null],
  ['seaworld-san-antonio', 'barracuda-strike', 42, 48, 77],
  ['legoland-california', 'galacticoaster', 36, 48, 78],
]

test('headline rides carry the official minimum, solo height and maximum on every surface', () => {
  for (const [parkSlug, slug, min, solo, max] of HEADLINERS) {
    const park = data.parkBySlug.get(parkSlug)
    const entry = ride(parkSlug, slug)
    assert.ok(entry, `${parkSlug}/${slug} is listed`)
    assert.ok(isCurrentAttraction(entry), entry.name)
    assert.deepEqual([entry.heightIn, entry.accompaniedBelowIn ?? null, entry.heightMaxIn ?? null], [min, solo, max], entry.name)
    assert.equal(heightStatus(min - 1, entry), 'near', entry.name)
    if (max) assert.equal(heightStatus(max + 1, entry), 'over', entry.name)
    assert.ok(ridesPage(park, data).html.includes(`id="${slug}"`), entry.name)
    assert.ok(heightsPage(park, data).html.includes(entry.name), entry.name)
  }
})

test('coaster counts in the park guides and rankings match the listed records', () => {
  const count = (slug) => data.parkBySlug.get(slug).attractions
    .filter((a) => a.type === 'roller-coaster' && isCurrentAttraction(a)).length
  assert.equal(count('magic-mountain'), 16)
  assert.equal(count('great-america'), 16)
  assert.equal(count('great-adventure'), 14)
  assert.equal(count('six-flags-over-texas'), 14)
  assert.equal(count('knotts-berry-farm'), 10)
  assert.equal(count('seaworld-orlando'), 7)
  assert.equal(count('seaworld-san-antonio'), 6)
  assert.equal(count('legoland-california'), 4)
  assert.equal(count('legoland-florida'), 4)
})

test('LEGOLAND companions must be 14 at Carlsbad’s Galacticoaster and 13 at Florida’s', () => {
  assert.deepEqual(ride('legoland-california', 'galacticoaster').companionMinimum, { age: 14, heightIn: 48 })
  assert.deepEqual(ride('legoland-florida', 'galacticoaster').companionMinimum, { age: 13, heightIn: 48 })
  assert.deepEqual(ride('legoland-florida', 'the-lego-movie-masters-of-flight').companionMinimum, { age: 14, heightIn: 52 })
})

test('rides the parks list as closed show that on the status board', async () => {
  const seasonal = await loadSeasonal('coasterguide', data)
  const now = new Date('2026-12-26T20:00:00Z')
  for (const [parkSlug, names] of [
    ['great-adventure', ['Nitro', 'El Toro', 'Medusa', 'Runaway Train']],
    ['great-america', ['Raging Bull', 'Maxx Force']],
    ['six-flags-over-texas', ['Shock Wave']],
    ['seaworld-san-antonio', ['Steel Eel', 'Catapult Falls']],
  ]) {
    const rows = statusParkPage(data.parkBySlug.get(parkSlug), data, seasonal, now).html.match(/<div class="status-row[\s\S]*?<\/div>/g)
    for (const name of names) {
      const row = rows.find((entry) => entry.includes(`>${name}<`))
      assert.ok(row, name)
      assert.doesNotMatch(row, /No closure listed/, name)
    }
  }
})
