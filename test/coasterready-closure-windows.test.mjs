import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { parkHub } from '../src/pages/park.mjs'
import { closuresPage, closuresIndex } from '../src/seasonal/reference.mjs'

async function surfaces (instant, parkSlug) {
  const data = await loadData('coasterguide')
  const seasonal = await loadSeasonal('coasterguide', data, new Date(instant))
  const park = data.parkBySlug.get(parkSlug)
  const tracker = seasonal.closuresByResort.get(park.resort)
  return [parkHub(park, data).html, closuresPage(tracker, seasonal).html, closuresIndex(seasonal).html]
}

test('Carlsbad hub derives its two expiring ride notices from the durable tracker rows', async () => {
  const [hub, tracker, index] = await surfaces('2026-11-27T03:00:00Z', 'legoland-california')
  for (const [name, end] of [['Explorer River Quest', 17], ['LEGO Technic Coaster', 18]]) {
    assert.equal(hub.split(name).length - 1, 1, name)
    assert.ok(hub.includes(`<strong>${name}.</strong> Closure window: November 30–December ${end}, 2026`))
    assert.ok(hub.includes(`data-season-until="2026-12-${end}" data-season-time-zone="America/Los_Angeles"`))
  }
  assert.match(hub, /LEGOLAND Castle Hotel.*November 30, December 1–2 and December 7–9/)
  assert.match(hub, /data-season-until="2026-12-09" data-season-time-zone="America\/Los_Angeles"/)
  for (const page of [tracker, index]) assert.doesNotMatch(page, /LEGOLAND Castle Hotel/)

  const [hotelEnded] = await surfaces('2026-12-10T08:00:00Z', 'legoland-california')
  assert.doesNotMatch(hotelEnded, /LEGOLAND Castle Hotel/)
  assert.match(hotelEnded, /Explorer River Quest/)
  const [riverLast] = await surfaces('2026-12-18T07:59:59Z', 'legoland-california')
  assert.match(riverLast, /Explorer River Quest/)
  assert.match(riverLast, /LEGO Technic Coaster/)
  const [riverEnded] = await surfaces('2026-12-18T08:00:00Z', 'legoland-california')
  assert.doesNotMatch(riverEnded, /Explorer River Quest/)
  assert.match(riverEnded, /LEGO Technic Coaster/)
  const [afterBoth, trackerAfterBoth, indexAfterBoth] = await surfaces('2026-12-19T08:00:00Z', 'legoland-california')
  assert.doesNotMatch(afterBoth, /Explorer River Quest|LEGO Technic Coaster/)
  for (const page of [trackerAfterBoth, indexAfterBoth]) {
    assert.match(page, /Explorer River Quest/)
    assert.match(page, /LEGO Technic Coaster/)
  }
})

test('the Florida seasonal window expires without declaring the water park open', async () => {
  for (const page of await surfaces('2027-02-13T04:59:59Z', 'legoland-florida')) {
    assert.match(page, /plans to reopen February 13, 2027, subject to change/)
  }
  for (const page of await surfaces('2027-02-13T05:00:00Z', 'legoland-florida')) {
    assert.doesNotMatch(page, /plans to reopen February 13|Water Park is (now )?open/)
  }
})
