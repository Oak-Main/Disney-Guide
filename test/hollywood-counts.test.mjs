import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/*
 * The height guide and the coaster comparisons state totals in prose. Those
 * totals drifted when rides closed or were retyped, so pin them to the ride data.
 */
const ROOT = 'data/universal'
const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const open = readdirSync(join(ROOT, 'parks')).flatMap((park) => {
  const { attractions } = JSON.parse(read(`parks/${park}/attractions.json`))
  return attractions.filter((a) => a.status !== 'closed').map((a) => ({ ...a, parkSlug: park }))
})
const withMinimum = open.filter((a) => a.heightIn > 0)

test('the height guides state the same totals as the ride data', () => {
  const guide = read('guides/height-requirements.json')
  const total = withMinimum.length
  const atForty = withMinimum.filter((a) => a.heightIn === 40).length
  const clearedAtForty = withMinimum.filter((a) => a.heightIn <= 40).length
  const orlando = withMinimum.filter((a) => a.parkSlug !== 'universal-studios-hollywood').length
  assert.ok(guide.includes(`There are ${total} operating`), `guide total should be ${total}`)
  assert.ok(guide.includes(`${atForty} attractions sit at exactly that height`), `rides at 40 inches should be ${atForty}`)
  assert.ok(guide.includes(`At 40 they clear ${clearedAtForty}`), `rides cleared at 40 inches should be ${clearedAtForty}`)
  assert.ok(guide.includes(`${orlando} operating attractions across the three Orlando parks`), `Orlando total should be ${orlando}`)
  for (const slug of ['epic-universe', 'universal-studios-hollywood']) {
    assert.ok(read(`guides/height-requirements-${slug}.json`).includes(`there are ${total} operating`), slug)
  }
})

test('coaster comparisons agree with the four Epic Universe coasters in the data', () => {
  const coasters = open.filter((a) => a.parkSlug === 'epic-universe' && a.type === 'roller-coaster')
  assert.equal(coasters.length, 4)
  const thrill = read('compare/best-universal-park-for-thrill-seekers.json')
  assert.ok(thrill.includes('Four coasters. Stardust Racers is the serious one.'))
  for (const slug of ['best-universal-park-for-thrill-seekers', 'epic-universe-vs-islands-of-adventure', 'universal-park-rankings']) {
    assert.doesNotMatch(read(`compare/${slug}.json`), /fields two\.|coasters to two|will find two coasters|"Two coasters/, slug)
  }
})
