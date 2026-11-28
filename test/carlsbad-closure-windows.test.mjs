import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { parkHub, ridesPage, attractionPage } from '../src/pages/park.mjs'
import { presentClosureItem } from '../src/lib/closure-window.mjs'
import { closuresPage, closuresIndex } from '../src/seasonal/reference.mjs'
import { statusParkPage } from '../src/seasonal/status.mjs'

const RIVER = 'Explorer River Quest'
const TECHNIC = 'LEGO Technic Coaster'
const RIVER_WINDOW = 'November 30–December 17, 2026'
const TECHNIC_WINDOW = 'November 30–December 18, 2026'
const SCHEDULED = 'pill pill--warn">Scheduled'
const ACTIVE = 'pill pill--warn">Closed for these dates'

function row (html, name) {
  const rows = html.match(/<tr>[\s\S]*?<\/tr>/g) || []
  return rows.find((entry) => entry.includes(`>${name}<`)) || ''
}

function statusRow (html, name) {
  const rows = html.match(/<div class="status-row[\s\S]*?<\/div>/g) || []
  return rows.find((entry) => entry.includes(`>${name}<`)) || ''
}

async function surfaces (instant) {
  const data = await loadData('coasterguide')
  const seasonal = await loadSeasonal('coasterguide', data)
  const when = new Date(instant)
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

function assertWindowsAgree (page, { river, technic }) {
  const riverRow = row(page, RIVER)
  const technicRow = row(page, TECHNIC)
  if (river) {
    assert.match(riverRow, new RegExp(RIVER_WINDOW))
    assert.match(riverRow, />Not announced</)
    assert.doesNotMatch(riverRow, /December 18, 2026|December 19, 2026/)
    assert.equal(riverRow.includes(SCHEDULED), river === 'scheduled')
    assert.equal(riverRow.includes(ACTIVE), river === 'active')
  } else {
    assert.equal(riverRow, '')
  }
  if (technic) {
    assert.match(technicRow, new RegExp(TECHNIC_WINDOW))
    assert.match(technicRow, />Not announced</)
    assert.doesNotMatch(technicRow, /December 19, 2026/)
    assert.doesNotMatch(technicRow, /December 17, 2026/)
    assert.equal(technicRow.includes(SCHEDULED), technic === 'scheduled')
    assert.equal(technicRow.includes(ACTIVE), technic === 'active')
  } else {
    assert.equal(technicRow, '')
  }
}

test('Carlsbad ride windows stay scheduled before November 30 Pacific', async () => {
  for (const instant of ['2026-11-28T20:00:00Z', '2026-11-30T07:59:59Z']) {
    const pages = await surfaces(instant)
    for (const page of [pages.tracker, pages.index]) {
      assertWindowsAgree(page, { river: 'scheduled', technic: 'scheduled' })
      assert.doesNotMatch(row(page, RIVER), /Closed/)
      assert.doesNotMatch(row(page, TECHNIC), /Closed/)
    }
    assert.match(pages.tracker, /Checked November 2026/)
    assert.match(row(pages.tracker, 'X2'), /Permanently closed/)
    assert.match(row(pages.tracker, 'Montezooma&#39;s Revenge'), /Closed indefinitely/)
  }
})

test('boundary dates close each ride only inside its own window', async () => {
  const start = await surfaces('2026-11-30T08:00:00Z')
  for (const page of [start.tracker, start.index]) {
    assertWindowsAgree(page, { river: 'active', technic: 'active' })
  }

  const riverLast = await surfaces('2026-12-18T07:59:59Z')
  for (const page of [riverLast.tracker, riverLast.index]) {
    assertWindowsAgree(page, { river: 'active', technic: 'active' })
  }

  const riverOpen = await surfaces('2026-12-18T08:00:00Z')
  for (const page of [riverOpen.tracker, riverOpen.index]) {
    assertWindowsAgree(page, { river: false, technic: 'active' })
    assert.doesNotMatch(page, new RegExp(RIVER_WINDOW))
  }

  const technicLast = await surfaces('2026-12-19T07:59:59Z')
  for (const page of [technicLast.tracker, technicLast.index]) {
    assertWindowsAgree(page, { river: false, technic: 'active' })
  }

  const bothOpen = await surfaces('2026-12-19T08:00:00Z')
  for (const page of [bothOpen.tracker, bothOpen.index]) {
    assertWindowsAgree(page, { river: false, technic: false })
    assert.doesNotMatch(page, /Explorer River Quest|LEGO Technic Coaster|November 30–December 1/)
  }
})

test('the same tracker rows are the only copy on the summary', async () => {
  const pages = await surfaces('2026-11-28T20:00:00Z')
  const quest = pages.southern.items.find((item) => item.name === RIVER)
  const technic = pages.southern.items.find((item) => item.name === TECHNIC)
  assert.equal(quest.status, 'scheduled')
  assert.equal(technic.status, 'scheduled')
  assert.equal(quest.parkSlug, 'legoland-california')
  assert.equal(technic.parkSlug, 'legoland-california')
  assert.equal(pages.southern.items.filter((item) => item.closedFrom).length, 2)
  for (const note of [quest.note, technic.note]) {
    assert.equal(pages.tracker.includes(note), true)
    assert.equal(pages.index.includes(note), true)
  }
  assert.equal(quest.reopening, undefined)
  assert.equal(technic.reopening, undefined)
  const during = await surfaces('2026-12-10T20:00:00Z')
  assertWindowsAgree(during.tracker, { river: 'active', technic: 'active' })
  assertWindowsAgree(during.index, { river: 'active', technic: 'active' })
  assert.equal(during.southern.items.find((item) => item.name === RIVER).status, 'scheduled')
  assert.equal(during.southern.items.find((item) => item.name === TECHNIC).status, 'scheduled')
})

test('the fixed build day leaves both rides scheduled', async () => {
  const data = await loadData('coasterguide')
  const seasonal = await loadSeasonal('coasterguide', data)
  const tracker = seasonal.closuresByResort.get('southern-california')
  const html = closuresPage(tracker, seasonal).html
  assertWindowsAgree(html, { river: 'scheduled', technic: 'scheduled' })
  assert.doesNotMatch(row(html, RIVER), /Closed/)
  assert.doesNotMatch(row(html, TECHNIC), /Closed/)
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
  for (const page of [pages.rides, pages.dragon, pages.coastersaurus, pages.hub, pages.floridaHub, pages.floridaTracker, pages.floridaStatus]) {
    assert.doesNotMatch(page, /Explorer River Quest|LEGO Technic Coaster|November 30–December 17|November 30–December 18/)
  }
  for (const page of [pages.tracker, pages.index, pages.hub, pages.floridaHub]) {
    assert.doesNotMatch(page, /Castle Hotel|LEGOLAND Hotel/)
  }
  assert.equal(pages.data.parkBySlug.get('legoland-california').attractionBySlug.has('explorer-river-quest'), false)
  assert.equal(pages.data.parkBySlug.get('legoland-california').attractionBySlug.has('lego-technic-coaster'), false)
})
