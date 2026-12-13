import assert from 'node:assert/strict'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { eligibilityPayload, heightStatus } from '../src/lib/eligibility.mjs'

const data = await loadData('coasterguide')
const park = data.parkBySlug.get('legoland-california')
const ride = (slug) => park.attractionBySlug.get(slug)
const companion = { age: 14, heightIn: 48 }

test('The Dragon records its 40 in minimum and its 40-48 in companion band', () => {
  const dragon = ride('the-dragon')
  const payload = eligibilityPayload(dragon)
  assert.equal(payload.h, 40)
  assert.equal(payload.accompaniedBelow, 48)
  assert.deepEqual(payload.companionMinimum, { age: 14, heightIn: 48 })
  assert.notEqual(heightStatus(39, dragon), 'now')
  assert.equal(heightStatus(40, dragon), 'companion')
  assert.notEqual(heightStatus(40, dragon, { companion }), 'companion')
  assert.notEqual(heightStatus(48, dragon), 'companion')
  assert.match(dragon.heightNote, /40 inches[\s\S]*companion who is at least 14 years old and at least 48 inches tall/)
})

test('Coastersaurus records its 36 in minimum and its adult companion band', () => {
  const coaster = ride('coastersaurus')
  const payload = eligibilityPayload(coaster)
  assert.equal(payload.h, 36)
  assert.equal(payload.accompaniedBelow, 48)
  assert.equal(payload.companionType, 'adult')
  assert.notEqual(heightStatus(35, coaster), 'now')
  assert.equal(heightStatus(36, coaster), 'companion')
  assert.notEqual(heightStatus(36, coaster, { accompanied: true }), 'companion')
  assert.notEqual(heightStatus(48, coaster), 'companion')
  assert.match(coaster.heightNote, /36 inches[\s\S]*adult at least 18 years old/)
})

test('Driving School stays an age rule and never gains a height', () => {
  const driving = ride('driving-school')
  const payload = eligibilityPayload(driving)
  assert.equal(payload.h, null)
  assert.equal(heightStatus(40, driving), 'unknown')
  assert.match(driving.heightNote, /6 to 13 years old/)
  assert.match(driving.heightNote, /No height minimum is published/)
})

test('Captain Cranky is unchanged by the new records', () => {
  const cranky = ride('captain-crankys-challenge')
  const payload = eligibilityPayload(cranky)
  assert.equal(payload.h, 34)
  assert.equal(payload.accompaniedBelow, 42)
  assert.deepEqual(payload.companionMinimum, { age: 14, heightIn: 42 })
})

test('a sibling park keeps its recorded thresholds', () => {
  const knotts = data.parkBySlug.get('knotts-berry-farm')
  const montezooma = knotts.attractionBySlug.get('montezoomas-revenge')
  assert.deepEqual([47.99, 48, 79, 79.01].map(h => heightStatus(h, montezooma)), ['near', 'review', 'review', 'over'])
})
