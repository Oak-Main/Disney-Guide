import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { firstTimerPage, parkHub } from '../src/pages/park.mjs'
import { closuresPage, closuresIndex, pricePage } from '../src/seasonal/reference.mjs'
import { monthPage } from '../src/seasonal/months.mjs'

async function surfaces (instant, parkSlug) {
  const data = await loadData('coasterguide')
  const seasonal = await loadSeasonal('coasterguide', data, new Date(instant))
  const park = data.parkBySlug.get(parkSlug)
  const tracker = seasonal.closuresByResort.get(park.resort)
  return {
    hub: parkHub(park, data).html,
    tracker: closuresPage(tracker, seasonal).html,
    index: closuresIndex(seasonal).html,
    itinerary: firstTimerPage(park, data).html,
  }
}

test('Carlsbad hub derives its two expiring ride notices from the durable tracker rows', async () => {
  const { hub, tracker, index } = await surfaces('2026-11-27T03:00:00Z', 'legoland-california')
  for (const [name, end] of [['Explorer River Quest', 17], ['LEGO Technic Coaster', 18]]) {
    assert.equal(hub.split(`<strong>${name}.</strong>`).length - 1, 1, name)
    assert.ok(hub.includes(`<strong>${name}.</strong> Closure window: November 30–December ${end}, 2026`))
    assert.ok(hub.includes(`data-season-until="2026-12-${end}" data-season-time-zone="America/Los_Angeles"`))
  }
  assert.match(hub, /LEGOLAND Castle Hotel.*November 30, December 1–2 and December 7–9/)
  assert.match(hub, /data-season-until="2026-12-09" data-season-time-zone="America\/Los_Angeles"/)
  for (const page of [tracker, index]) assert.doesNotMatch(page, /LEGOLAND Castle Hotel/)

  const { hub: hotelEnded } = await surfaces('2026-12-10T08:00:00Z', 'legoland-california')
  assert.doesNotMatch(hotelEnded, /LEGOLAND Castle Hotel/)
  assert.match(hotelEnded, /Explorer River Quest/)
  const { hub: riverLast } = await surfaces('2026-12-18T07:59:59Z', 'legoland-california')
  assert.match(riverLast, /Explorer River Quest/)
  assert.match(riverLast, /<strong>LEGO Technic Coaster\.<\/strong>/)
  const { hub: riverEnded } = await surfaces('2026-12-18T08:00:00Z', 'legoland-california')
  assert.doesNotMatch(riverEnded, /Explorer River Quest/)
  assert.match(riverEnded, /<strong>LEGO Technic Coaster\.<\/strong>/)
  const { hub: afterBoth, tracker: trackerAfterBoth, index: indexAfterBoth } = await surfaces('2026-12-19T08:00:00Z', 'legoland-california')
  assert.doesNotMatch(afterBoth, /Explorer River Quest|<strong>LEGO Technic Coaster\.<\/strong>/)
  for (const page of [trackerAfterBoth, indexAfterBoth]) {
    assert.match(page, /Explorer River Quest/)
    assert.match(page, /LEGO Technic Coaster/)
  }
})

test('the Florida seasonal window expires without declaring the water park open', async () => {
  const { hub, tracker, index, itinerary } = await surfaces('2027-02-13T04:59:59Z', 'legoland-florida')
  for (const page of [hub, tracker, index]) {
    assert.match(page, /plans to reopen February 13, 2027, subject to change/)
  }
  assert.doesNotMatch(itinerary, /plans to reopen February 13/)
  const after = await surfaces('2027-02-13T05:00:00Z', 'legoland-florida')
  for (const page of Object.values(after)) {
    assert.doesNotMatch(page, /plans to reopen February 13|Water Park is (now )?open/)
  }
})

test('December visitor notes expire after the final park-local day', async () => {
  const cases = [
    ['knotts-berry-farm', '2027-01-04T08:00:00Z', /Merry Farm through January 3, 2027/],
    ['legoland-california', '2027-01-01T08:00:00Z', /Christmas Bricktacular, December 19-31/],
    ['great-adventure', '2027-01-04T05:00:00Z', /El Toro and Medusa are done for 2026/],
    ['legoland-florida', '2027-01-03T05:00:00Z', /Christmas Day and the Premium pass/],
    ['six-flags-over-texas', '2027-01-06T06:00:00Z', /Arlington event runs on select days through January 5, 2027/],
  ]
  for (const [slug, expires, notice] of cases) {
    const before = await surfaces(new Date(Date.parse(expires) - 1), slug)
    const after = await surfaces(expires, slug)
    assert.match(before.hub, notice)
    assert.doesNotMatch(after.hub, notice)
    assert.match(before.itinerary, notice)
    assert.doesNotMatch(after.itinerary, notice)
    if (slug === 'great-adventure') {
      assert.match(before.itinerary, /Nitro without a season-end date/)
      assert.ok(before.itinerary.indexOf('El Toro and Medusa') < before.itinerary.indexOf('Regular-season plan'))
      assert.match(before.itinerary, /Wild Safari Adventure[\s\S]*?closed for the season/)
      assert.doesNotMatch(after.itinerary, /Wild Safari Adventure[\s\S]*?closed for the season/)
      assert.match(after.itinerary, /El Toro at rope drop, twice\./)
    }
  }
})

test('the Carlsbad holiday notice and Knott’s renewal offer expire on their own pages', async () => {
  for (const [end, render, notice, time] of [
    ['2026-12-31', data => monthPage(data.monthByNumber.get(12), data), /Christmas Bricktacular, December 19-31/, '2027-01-01T08:00:00Z'],
    ['2026-12-31', data => pricePage(data.prices.find(price => price.slug === 'line-skip'), data), /Gold and Prestige renewal offer/, '2027-01-01T08:00:00Z'],
  ]) {
    const before = await loadSeasonal('coasterguide', undefined, new Date(Date.parse(time) - 1))
    const after = await loadSeasonal('coasterguide', undefined, new Date(time))
    assert.match(render(before).html, notice)
    assert.ok(render(before).html.includes(`data-season-until="${end}" data-season-time-zone="America/Los_Angeles"`))
    assert.doesNotMatch(render(after).html, notice)
  }
})
