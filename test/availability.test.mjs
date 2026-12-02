import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  AVAILABILITY_STATUS, isSoldOut, soldOutEdition, availabilityDate, availabilityProblems
} from '../src/lib/availability.mjs'
import * as SS from '../src/lib/seasonal-schema.mjs'
import { soldOutBanner, eventCard, editionList } from '../src/templates/seasonal-components.mjs'

const SOURCE = 'https://disneyworld.disney.go.com/events-tours/magic-kingdom/mickeys-very-merry-christmas-party/'

const soldOutBlock = {
  status: 'sold-out',
  asOf: '2026-12-02',
  sourceUrl: SOURCE,
  note: "Disney's event page states that all 2026 event dates have sold out, and the resort's Holidays page repeats it.",
}

const announced = { year: 2026, status: 'announced', startDate: '2026-11-08', endDate: '2026-12-22', titleTail: ': All Dates Sold Out' }
const confirmedFreshness = { verified: '2026-12', confidence: 'confirmed', reviewBy: '2027-03', cycle: 'annual' }
const BUILD = { buildDate: '2026-12-02' }

/* ------------------------------------------------------------------ *
 * The predicate
 * ------------------------------------------------------------------ */

test('only an announced edition with a sold-out block is sold out', () => {
  assert.equal(isSoldOut({ ...announced, availability: soldOutBlock }), true)
  // A past or cancelled edition carrying the same block is history, not a warning about tonight.
  assert.equal(isSoldOut({ ...announced, status: 'past', availability: soldOutBlock }), false)
  assert.equal(isSoldOut({ ...announced, status: 'cancelled', availability: soldOutBlock }), false)
  assert.equal(isSoldOut(announced), false)
  assert.equal(isSoldOut(null), false)
  assert.deepEqual([...AVAILABILITY_STATUS], ['sold-out'])
})

test('soldOutEdition reads the latest announced edition only', () => {
  const soldOut = { ...announced, availability: soldOutBlock }
  const onSale = { ...announced, year: 2027, titleTail: ': Dates & Prices' }
  assert.equal(soldOutEdition({ editions: [soldOut] }), soldOut)
  // An older sold-out season says nothing about the one currently on sale.
  assert.equal(soldOutEdition({ editions: [onSale, soldOut] }), null)
  assert.equal(soldOutEdition({ editions: [{ year: 2025, status: 'past' }] }), null)
  assert.equal(soldOutEdition({ editions: [] }), null)
  assert.equal(soldOutEdition({}), null)
  assert.equal(soldOutEdition(null), null)
})

test('the availability date is formatted without Date, so no time zone can move the day', () => {
  assert.equal(availabilityDate('2026-12-02'), 'December 2, 2026')
  assert.equal(availabilityDate('2027-01-03'), 'January 3, 2027')
  // Anything that is not an ISO day is passed through rather than guessed at.
  assert.equal(availabilityDate('last week'), 'last week')
  assert.equal(availabilityDate(undefined), '')
})

/* ------------------------------------------------------------------ *
 * The shape rule — the same function the validator runs
 * ------------------------------------------------------------------ */

test('an edition with no availability block is fine', () => {
  assert.deepEqual(availabilityProblems(announced, confirmedFreshness, BUILD), [])
  assert.deepEqual(availabilityProblems({}, null, BUILD), [])
})

test('a well-formed sold-out block passes', () => {
  assert.deepEqual(availabilityProblems({ ...announced, availability: soldOutBlock }, confirmedFreshness, BUILD), [])
})

test('the status has to come from the contract', () => {
  const problems = (block) => availabilityProblems({ ...announced, availability: block }, confirmedFreshness, BUILD).map((p) => p.message)
  assert.match(problems({ ...soldOutBlock, status: undefined }).join('\n'), /missing required "status"/)
  assert.match(problems({ ...soldOutBlock, status: 'soldout' }).join('\n'), /"status" is "soldout", expected one of: sold-out/)
  assert.match(problems(['sold-out']).join('\n'), /must be an object/)
})

test('a sold-out block is only meaningful on an announced, confirmed edition', () => {
  const past = availabilityProblems({ ...announced, status: 'past', availability: soldOutBlock }, confirmedFreshness, BUILD)
  assert.match(past.map((p) => p.message).join('\n'), /only permitted on an announced edition/)
  const expected = availabilityProblems({ ...announced, availability: soldOutBlock }, { ...confirmedFreshness, confidence: 'expected' }, BUILD)
  assert.match(expected.map((p) => p.message).join('\n'), /freshness\.confidence to be "confirmed"/)
})

test('asOf is the day the statement was read, and it cannot be in the future or ahead of the verification', () => {
  const problems = (asOf, freshness = confirmedFreshness, buildDate = '2026-12-02') =>
    availabilityProblems({ ...announced, availability: { ...soldOutBlock, asOf } }, freshness, { buildDate }).map((p) => p.message).join('\n')
  for (const bad of ['2026-13-01', '2026-12-2', '2026-12', '2026-02-30', 20261202, null]) {
    assert.match(problems(bad), /"asOf" must be an ISO calendar day/, `expected ${bad} to be rejected`)
  }
  assert.match(problems('2026-12-03'), /after the build date 2026-12-02/)
  // The ribbon would otherwise read "Checked September" beside a December observation.
  assert.match(problems('2026-12-02', { ...confirmedFreshness, verified: '2026-09' }), /"asOf" is in 2026-12 but the edition was last verified 2026-09/)
  assert.doesNotMatch(problems('2026-12-02'), /after the build date|last verified/)
})

test('the statement needs an https source and a note of substance', () => {
  const problems = (over) => availabilityProblems({ ...announced, availability: { ...soldOutBlock, ...over } }, confirmedFreshness, BUILD)
  assert.match(problems({ sourceUrl: 'http://example.com/sold-out' }).map((p) => p.message).join('\n'), /needs an https "sourceUrl"/)
  assert.match(problems({ sourceUrl: undefined }).map((p) => p.message).join('\n'), /needs an https "sourceUrl"/)
  assert.match(problems({ note: undefined }).map((p) => p.message).join('\n'), /missing required string "note"/)
  assert.match(problems({ note: 'Sold out.' }).map((p) => p.message).join('\n'), /"note" is too short/)
  // A long note is a style finding, not an invalid record.
  const long = problems({ note: 'x'.repeat(241) })
  assert.equal(long.length, 1)
  assert.equal(long[0].warn, true)
})

test('a sold-out edition cannot still be introduced by a date in its title tail', () => {
  const dated = { ...announced, titleTail: ': Nov 8 – Dec 22', availability: soldOutBlock }
  assert.match(availabilityProblems(dated, confirmedFreshness, BUILD).map((p) => p.message).join('\n'), /"titleTail" must say so/)
  // No title tail is an override of nothing, so there is nothing to contradict.
  assert.deepEqual(availabilityProblems({ ...announced, titleTail: undefined, availability: soldOutBlock }, confirmedFreshness, BUILD), [])
})

/* ------------------------------------------------------------------ *
 * Structured data
 * ------------------------------------------------------------------ */

const site = {
  brand: { origin: 'https://ridereadyguide.com', locale: 'en-US' },
  author: { name: 'Ride Ready Guide', url: '/about/' },
}

const continuousEvent = {
  name: 'EPCOT International Food & Wine Festival',
  slug: 'epcot-food-and-wine-festival',
  category: 'festival',
  summary: 'A festival at EPCOT.',
  url: '/events/epcot-food-and-wine-festival/',
  editionUrl: '/events/epcot-food-and-wine-festival/2026/',
  parkName: 'EPCOT',
  parkUrl: '/walt-disney-world/epcot/',
  locality: 'Bay Lake, Florida',
  pricing: { model: 'included' },
  typicalWindow: { daysOfWeek: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
}

const confirmed = {
  year: 2026,
  status: 'announced',
  startDate: '2026-08-14',
  endDate: '2026-10-31',
  priceRangeUsd: [129, 229],
  dates: 'August 14 – October 31, 2026',
}

test('a sold-out edition keeps its Event node but publishes no offer', () => {
  const onSale = SS.event(site, continuousEvent, confirmed, { stale: false })
  assert.equal(onSale.offers.lowPrice, 129)
  const soldOut = SS.event(site, continuousEvent, { ...confirmed, availability: soldOutBlock }, { stale: false })
  assert.ok(soldOut)
  // The dates stay: they are the record. The price band goes: it would be quoted back as an offer.
  assert.equal(soldOut.startDate, '2026-08-14')
  assert.equal(soldOut.offers, undefined)
})

/* ------------------------------------------------------------------ *
 * The page
 * ------------------------------------------------------------------ */

test('the sold-out banner is dated, sourced, and withheld from an edition that is not sold out', () => {
  const html = String(soldOutBanner({ ...announced, availability: soldOutBlock }))
  assert.match(html, /Every 2026 date is sold out/)
  assert.match(html, /December 2, 2026/)
  assert.match(html, /not an offer/)
  assert.ok(html.includes(SOURCE), 'the operator page is linked')
  // Checked on apostrophe-free stretches: the escaper's choice of &#39; or &apos; is not the point.
  const body = html.replace(/&#39;|&apos;/g, "'")
  assert.ok(body.includes(soldOutBlock.note), 'the operator statement is quoted')
  assert.equal(String(soldOutBanner(announced)), '')
  assert.equal(String(soldOutBanner({ ...announced, status: 'past', availability: soldOutBlock })), '')
})

test('an event card wears a sold-out badge only when its latest announced season is sold out', () => {
  const event = { name: 'Very Merry', category: 'hard-ticket', summary: 'A party.', url: '/events/x/', pricing: { model: 'per-night' } }
  const soldOut = { ...announced, availability: soldOutBlock }
  assert.match(String(eventCard({ ...event, editions: [soldOut] }, null)), /2026 sold out/)
  assert.doesNotMatch(String(eventCard({ ...event, editions: [{ ...announced }] }, null)), /sold out/)
  assert.doesNotMatch(String(eventCard({ ...event, editions: [{ ...announced, year: 2027 }, soldOut] }, null)), /sold out/)
})

test('the edition list says Sold out where it would otherwise say Announced', () => {
  const html = String(editionList([{ ...announced, availability: soldOutBlock }, { year: 2025, status: 'past' }], {}))
  assert.match(html, /Sold out/)
  assert.doesNotMatch(html, /Announced/)
  assert.match(html, /2025/)
})
