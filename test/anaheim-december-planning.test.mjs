import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { resortPages } from '../src/pages/core.mjs'
import { parkHub } from '../src/pages/park.mjs'
import { eventPage } from '../src/seasonal/events.mjs'
import { pricePage } from '../src/seasonal/reference.mjs'

test('the Anaheim park overview and its FAQ direct visitors to the current Monorail schedule', async () => {
  const data = await loadData('disney')
  const page = parkHub(data.parkBySlug.get('disneyland-park'), data).html
  const schema = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])
  const questions = schema['@graph'].find(item => item['@type'] === 'FAQPage').mainEntity
  const answer = questions.find(faq => faq.name === 'Is the Disneyland Monorail running?').acceptedAnswer.text

  assert.equal(page.split('href="https://disneyland.disney.go.com/attractions/disneyland/disneyland-monorail/"').length - 1, 3)
  assert.match(answer, /board in Downtown Disney for Tomorrowland/)
  assert.match(answer, /walk via the main entrance Esplanade/)
  assert.doesNotMatch(page, /closed for refurbishment since March 30, 2026|closed for refurbishment as of July 2026/)
  const resort = resortPages(data).find(page => page.url === '/disneyland/')
  assert.match(resort.html, /href="https:\/\/disneyland\.disney\.go\.com\/attractions\/disneyland\/disneyland-monorail\/"[^>]*>official Monorail hours<\/a>/)
})

test('the resident offer expires after May 27 in Anaheim without changing the price bands', async () => {
  const lastDay = await loadSeasonal('disney', undefined, new Date('2027-05-28T06:59:59Z'))
  const expired = await loadSeasonal('disney', undefined, new Date('2027-05-28T07:00:00Z'))
  const priceFor = data => data.prices.find(price => price.slug === 'park-tickets')
  const before = pricePage(priceFor(lastDay), lastDay).html
  const after = pricePage(priceFor(expired), expired).html

  assert.match(before, /data-season-until="2027-05-27" data-season-time-zone="America\/Los_Angeles"/)
  assert.match(before, /\$249 total per guest/)
  assert.match(before, /(?:separate )?\$354 Park Hopper option with Lightning Lane Multi Pass/)
  assert.match(before, /href="https:\/\/disneyland\.disney\.go\.com\/experience-updates\/park-reservations\//)
  assert.doesNotMatch(after, /2027 Southern California resident ticket/)
  assert.deepEqual(priceFor(lastDay).rows, priceFor(expired).rows)
})

test('the Lunar New Year guide publishes the verified 2027 festival edition', async () => {
  const data = await loadSeasonal('disney', undefined, new Date('2026-12-11T22:00:00Z'))
  const event = data.eventBySlug.get('lunar-new-year-at-disney-california-adventure')
  const edition = event.editions.find(edition => edition.year === 2027)
  assert.equal(edition.status, 'announced')
  assert.equal(edition.startDate, '2027-01-22')
  assert.equal(edition.endDate, '2027-02-21')
  assert.match(eventPage(event, data).html, /January 22 through February 21, 2027/)
})
