import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { parkHub, ridesPage, attractionPage, landPage } from '../src/pages/park.mjs'
import { parkCalendarDate, presentClosureItem } from '../src/lib/closure-window.mjs'
import { closuresPage, closuresIndex } from '../src/seasonal/reference.mjs'
import { statusParkPage } from '../src/seasonal/status.mjs'

const RIVER = 'Explorer River Quest'
const TECHNIC = 'LEGO Technic Coaster'
const RIVER_WINDOW = 'November 30–December 17, 2026'
const TECHNIC_WINDOW = 'November 30–December 18, 2026'
const boundaryCases = [
  ['2026-11-30T07:59:59.999Z', 'scheduled', 'scheduled'],
  ['2026-11-30T08:00:00.000Z', 'active-window', 'active-window'],
  ['2026-11-30T08:00:00.001Z', 'active-window', 'active-window'],
  ['2026-12-18T07:59:59.999Z', 'active-window', 'active-window'],
  ['2026-12-18T08:00:00.000Z', null, 'active-window'],
  ['2026-12-18T08:00:00.001Z', null, 'active-window'],
  ['2026-12-19T07:59:59.999Z', null, 'active-window'],
  ['2026-12-19T08:00:00.000Z', null, null],
  ['2026-12-19T08:00:00.001Z', null, null],
]

function rowsFor (html, name) {
  const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/g) || []
  return rows.filter((entry) => entry.includes(`>${name}<`))
}

function row (html, name) {
  return rowsFor(html, name)[0] || ''
}

function statusRow (html, name) {
  const rows = html.match(/<div class="status-row[\s\S]*?<\/div>/g) || []
  return rows.find((entry) => entry.includes(`>${name}<`)) || ''
}

async function surfaces (instant) {
  const data = await loadData('coasterguide')
  const when = instant === undefined ? undefined : new Date(instant)
  const seasonal = await loadSeasonal('coasterguide', data, when)
  const southern = seasonal.closuresByResort.get('southern-california')
  const orlando = seasonal.closuresByResort.get('orlando')
  const park = data.parkBySlug.get('legoland-california')
  const florida = data.parkBySlug.get('legoland-florida')
  const dragon = park.attractionBySlug.get('the-dragon')
  const coastersaurus = park.attractionBySlug.get('coastersaurus')
  return {
    data,
    southern,
    tracker: closuresPage(southern, seasonal, when).html,
    index: closuresIndex(seasonal, when).html,
    floridaTracker: closuresPage(orlando, seasonal, when).html,
    status: statusParkPage(park, data, seasonal, when).html,
    floridaStatus: statusParkPage(florida, data, seasonal, when).html,
    rides: ridesPage(park, data).html,
    dragon: attractionPage(dragon, data).html,
    coastersaurus: attractionPage(coastersaurus, data).html,
    hub: parkHub(park, data).html,
    floridaHub: parkHub(florida, data).html,
  }
}

function assertWindowsAgree (page) {
  for (const [name, window, otherEnd] of [[RIVER, RIVER_WINDOW, 18], [TECHNIC, TECHNIC_WINDOW, 17]]) {
    const rows = rowsFor(page, name)
    assert.equal(rows.length, 1, name)
    const [entry] = rows
    assert.ok(entry.includes(`>Closure window: ${window}</span>`), name)
    assert.match(entry, />Not announced</)
    assert.match(entry, /Closure dates are inclusive/)
    assert.doesNotMatch(entry, new RegExp(`December (?:${otherEnd}|19), 2026`))
    assert.doesNotMatch(entry, />Scheduled<|Closed for these dates/)
  }
}

test('Carlsbad tracker and index keep one dated label per ride across the Pacific boundaries', async () => {
  // A stated day, so the comparison does not move when the build date does.
  const fixed = await surfaces('2026-12-22T12:00:00Z')
  for (const instant of [undefined, ...boundaryCases.map(([instant]) => instant)]) {
    const pages = await surfaces(instant)
    for (const page of [pages.tracker, pages.index]) {
      assertWindowsAgree(page)
    }
    for (const ride of [RIVER, TECHNIC]) {
      assert.equal(row(pages.tracker, ride), row(fixed.tracker, ride))
      assert.equal(row(pages.index, ride), row(fixed.index, ride))
    }
    // Florida has a dated row of its own, which leaves the real build after February 12, 2027.
    if (instant !== undefined) assert.equal(pages.floridaTracker, fixed.floridaTracker)
    assert.equal(pages.status, fixed.status)
    assert.match(pages.tracker, /Checked November 2026/)
    assert.match(row(pages.tracker, 'X2'), /Permanently closed/)
    assert.doesNotMatch(pages.tracker, /Montezooma&#39;s Revenge/)
    assert.match(pages.tracker, /MonteZOOMa: The Forbidden Fortress as reopened, with a height range of 48–79 inches/)
    const reopened = pages.data.parkBySlug.get('knotts-berry-farm').attractionBySlug.get('montezoomas-revenge')
    assert.equal(reopened.isOpen, true)
    assert.deepEqual([reopened.heightIn, reopened.heightMaxIn], [48, 79])
  }
})

test('Fiesta Village describes the reopened coaster consistently with its ride entry', async () => {
  const data = await loadData('coasterguide')
  const park = data.parkBySlug.get('knotts-berry-farm')
  const ride = park.attractionBySlug.get('montezoomas-revenge')
  const land = park.landBySlug.get('fiesta-village')
  const page = landPage(land, data).html
  assert.equal(ride.isOpen, true)
  assert.ok(ride.aliases.includes("Montezooma's Revenge"))
  assert.equal(ride.accessibility.serviceAnimals, false)
  const heightFaq = park.faqs.find((faq) => faq.q.includes('height requirements'))
  assert.ok(heightFaq.a.includes(ride.name))
  assert.match(heightFaq.a, /48–79 inches/)
  assert.ok(land.summary.includes(ride.name))
  assert.match(page, /reopened/)
  assert.match(page, /48–79 inches/)
  assert.doesNotMatch(page, /has been closed|current status of Montezooma|long-awaited comeback/)
})

test('ordinary scheduled rows still evaluate each inclusive Pacific window separately', async () => {
  const { southern } = await surfaces()
  const quest = southern.items.find((item) => item.name === RIVER)
  const technic = southern.items.find((item) => item.name === TECHNIC)
  for (const [instant, riverStatus, technicStatus] of boundaryCases) {
    const day = parkCalendarDate(instant, 'America/Los_Angeles')
    assert.equal(presentClosureItem({ ...quest, status: 'scheduled' }, day)?.status ?? null, riverStatus, instant)
    assert.equal(presentClosureItem({ ...technic, status: 'scheduled' }, day)?.status ?? null, technicStatus, instant)
  }
})

test('the same tracker rows are the only copy on the summary', async () => {
  const pages = await surfaces('2026-11-28T20:00:00Z')
  const quest = pages.southern.items.find((item) => item.name === RIVER)
  const technic = pages.southern.items.find((item) => item.name === TECHNIC)
  assert.equal(quest.status, 'scheduled-window')
  assert.equal(technic.status, 'scheduled-window')
  assert.equal(quest.parkSlug, 'legoland-california')
  assert.equal(technic.parkSlug, 'legoland-california')
  assert.equal(pages.southern.items.filter((item) => item.closedFrom).length, 2)
  for (const note of [quest.note, technic.note]) {
    assert.equal(pages.tracker.includes(note), true)
    assert.equal(pages.index.includes(note), true)
  }
  assert.equal(quest.reopening, undefined)
  assert.equal(technic.reopening, undefined)
  assert.equal(row(pages.tracker, RIVER), row(pages.index, RIVER))
  assert.equal(row(pages.tracker, TECHNIC), row(pages.index, TECHNIC))
})

test('a dated row linked to a catalog ride gets the same label on the status board', async () => {
  const data = await loadData('coasterguide')
  const seasonal = await loadSeasonal('coasterguide', data)
  const tracker = seasonal.closuresByResort.get('southern-california')
  const park = data.parkBySlug.get('legoland-california')
  tracker.items.find((item) => item.name === RIVER).attractionSlug = 'the-dragon'
  tracker.items.find((item) => item.name === TECHNIC).attractionSlug = 'coastersaurus'
  for (const [instant] of boundaryCases) {
    const html = statusParkPage(park, data, seasonal, new Date(instant)).html
    assert.ok(statusRow(html, 'The Dragon').includes(`>Closure window: ${RIVER_WINDOW}</span>`))
    assert.ok(statusRow(html, 'Coastersaurus').includes(`>Closure window: ${TECHNIC_WINDOW}</span>`))
  }
})

test('impossible or reversed windows fail instead of disappearing', () => {
  assert.throws(() => presentClosureItem({ name: 'Bad day', closedFrom: '2026-02-31', closedThrough: '2026-03-01' }, '2026-03-01'), /real YYYY-MM-DD/)
  assert.throws(() => presentClosureItem({ name: 'Reversed', closedFrom: '2026-12-18', closedThrough: '2026-12-17' }, '2026-12-17'), /closedFrom after closedThrough/)
})

test('an ended window on a closed catalog ride keeps the closed state', async () => {
  const data = await loadData('coasterguide')
  const seasonal = await loadSeasonal('coasterguide', data)
  const park = data.parkBySlug.get('magic-mountain')
  const ride = park.attractionBySlug.get('superman-escape-from-krypton')
  assert.equal(ride.isOpen, false)
  const item = seasonal.closuresByResort.get('southern-california').items
    .find((entry) => entry.attractionSlug === ride.slug)
  item.status = 'scheduled'
  item.closedFrom = '2026-11-01'
  item.closedThrough = '2026-11-02'
  const html = statusParkPage(park, data, seasonal, new Date('2026-12-01T20:00:00Z')).html
  const listed = statusRow(html, ride.name)
  assert.match(listed, />Closed</)
  assert.doesNotMatch(listed, /No closure listed/)
})

test('an unaffected attraction, Florida, and hotels do not receive the Carlsbad windows', async () => {
  const pages = await surfaces('2026-11-30T16:00:00Z')
  const dragon = statusRow(pages.status, 'The Dragon')
  const coastersaurus = statusRow(pages.status, 'Coastersaurus')
  assert.match(dragon, /No closure listed/)
  assert.match(coastersaurus, /No closure listed/)
  assert.doesNotMatch(dragon, /November 30|Closed for these dates/)
  assert.doesNotMatch(coastersaurus, /November 30|Closed for these dates/)
  for (const page of [pages.rides, pages.dragon, pages.coastersaurus, pages.floridaHub, pages.floridaTracker, pages.floridaStatus]) {
    assert.doesNotMatch(page, /Explorer River Quest|November 30–December 17|November 30–December 18/)
  }
  for (const page of [pages.floridaHub, pages.floridaTracker, pages.floridaStatus]) assert.doesNotMatch(page, /LEGO Technic Coaster/)
  assert.doesNotMatch(pages.status, /Explorer River Quest|November 30–December 17/)
  assert.match(statusRow(pages.status, 'LEGO Technic Coaster'), /Closure window: November 30–December 18/)
  for (const page of [pages.tracker, pages.index, pages.floridaHub]) {
    assert.doesNotMatch(page, /Castle Hotel|LEGOLAND Hotel/)
  }
  assert.equal(pages.data.parkBySlug.get('legoland-california').attractionBySlug.has('explorer-river-quest'), false)
  assert.equal(pages.data.parkBySlug.get('legoland-california').attractionBySlug.has('lego-technic-coaster'), true)
})
