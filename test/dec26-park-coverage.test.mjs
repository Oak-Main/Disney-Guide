import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isCurrentAttraction } from '../src/lib/eligibility.mjs'

const read = path => JSON.parse(readFileSync(new URL('../data/' + path, import.meta.url), 'utf8'))

test('Studios Florida counts operating attractions and excludes Supercharged', () => {
  const dir = 'universal/parks/universal-studios-florida/'
  const park = read(dir + 'park.json')
  const open = read(dir + 'attractions.json').attractions.filter(isCurrentAttraction)
  assert.equal(park.stats.scope, 'operating')
  assert.equal(park.stats.attractionCount, open.length)
  assert.equal(park.stats.ridesWithHeightRequirements, open.filter(a => a.heightIn > 0).length)
  assert.doesNotMatch(park.summary, /nine operating/i)
})
