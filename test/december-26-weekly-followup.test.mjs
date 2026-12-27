import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => JSON.parse(readFileSync(new URL('../data/' + path, import.meta.url), 'utf8'))

test('December price comparison retains the September bands and separate renewal dates', () => {
  const prices = read('coasterguide/seasonal/prices/annual-passes.json')
  assert.equal(prices.rows.length, 7)
  assert.equal(prices.freshness.verified, '2026-12')
  assert.equal(prices.freshness.reviewBy, '2027-01')
  assert.match(prices.priceNote.body, /different pass tiers, not the price of one pass changing by visit date/)
  assert.deepEqual(prices.rows.find(r => r.label.startsWith('Knott')).rangeUsd, [140, 375])
  assert.match(prices.rows.find(r => r.label.startsWith('Great America')).note, /December 27, 2026.*January 4, 2027 for Gold and January 3 for Prestige/)
  assert.match(prices.rows.find(r => r.label.startsWith('LEGOLAND California')).note, /January 3, 2027/)
  assert.match(prices.rows.find(r => r.label.startsWith('LEGOLAND Florida')).note, /sale end was not verified/)
  const archive = prices.sections.find(s => s.heading.startsWith('September 2026 archive'))
  assert.match(archive.body.join(' '), /Knott’s all tiers \$115–\$215/)
  assert.ok(prices.rows.every(r => r.asOf === 'December 26, 2026'))
  assert.match(archive.body.join(' '), /SeaWorld comparison was \$120–\$200 across parks in September 2026/)
})

test('California Premium pass One Shot is distinct from paid Fastrack in both guides', () => {
  for (const path of ['coasterguide/guides/line-skip-passes.json', 'coasterguide/seasonal/prices/line-skip.json']) {
    const guide = read(path)
    const ca = guide.sections.flatMap(s => s.body).find(p => p.startsWith('California’s [Premium Annual Pass One Shot benefit]'))
    assert.match(ca, /california-support\.legoland\.com/)
    assert.match(ca, /Galacticoaster, Technic Coaster and Coastersaurus are excluded/)
    assert.match(ca, /December 25–January 2/)
    assert.match(ca, /separate from purchased Fastrack and disability accommodations/)
    assert.ok(guide.sections.some(s => s.body.some(p => p.startsWith('Florida’s [Premium Annual Pass One Shot benefit]'))))
  }
  const prices = read('coasterguide/seasonal/prices/line-skip.json')
  const historicKnotts = prices.rows.filter(r => r.label.includes('Knott'))
  assert.equal(historicKnotts.length, 2)
  assert.ok(historicKnotts.every(r => r.asOf === 'September 2026'))
  assert.equal(prices.freshness.verified, '2026-12')
  assert.equal(read('coasterguide/guides/line-skip-passes.json').lastVerified, '2026-12')
  assert.equal(read('coasterguide/guides/line-skip-passes.json').checked.date, '2026-12-26')
  assert.match(prices.sections.find(s => s.heading.startsWith('Knott’s Fast Lane')).body.join(' '), /starting at \$75.*\$699.*\$999/)
})

test('NYE notes distinguish campuses and expire after December 31', () => {
  const coaster = read('coasterguide/seasonal/visit-notes/december-holidays-2026.json')
  const ca = coaster.find(s => s.name === 'Kids’ New Year’s Eve in Carlsbad')
  const fl = coaster.find(s => s.name === 'Kids’ New Year’s Eve in Winter Haven')
  assert.match(ca.note, /6:45 p\.m\. PT.*6 p\.m\. PT/)
  assert.match(fl.note, /7 p\.m\. ET.*6:15 p\.m\. ET/)
  for (const n of [ca, fl]) assert.equal(n.until, '2026-12-31')
  const orlando = read('universal/seasonal/visit-notes/december-2026-orlando.json').filter(n => n.name === 'December 31 New Year’s Eve')
  assert.deepEqual(orlando.map(n => n.parkSlug).sort(), ['epic-universe', 'islands-of-adventure', 'universal-studios-florida'])
  assert.ok(orlando.every(n => n.until === '2026-12-31' && n.showInFirstTimer && new URL(n.source).protocol === 'https:' && new URL(n.source).hostname === 'media.universalparksusa.com'))
  assert.match(orlando.find(n => n.parkSlug === 'epic-universe').note, /Cosmos Fountain.*as the park closes/)
  const hollywood = read('universal/seasonal/visit-notes/december-2026-hollywood.json').find(n => n.name === 'December 31 EVE celebration')
  assert.equal(hollywood.until, '2026-12-31')
  assert.match(hollywood.note, /9 p\.m\. PT.*2 a\.m\. PT/)
})

test('Orlando Express copy does not promise disputed Epic Platinum coverage', () => {
  const document = read('universal/guides/express-pass.json')
  assert.equal(document.checked.date, '2026-12-26')
  const guide = document.sections.find(s => s.id === 'platinum-pass-express')
  assert.match(guide.body.join(' '), /one Express entry per ride.*footnote on the same page excludes it/)
  assert.match(guide.body.join(' '), /Visits using annual passes that include Epic Universe start January 4, 2027/)
  assert.match(guide.body.join(' '), /Helios Grand Hotel alone does not include Express Unlimited/)
  const pass = read('universal/seasonal/prices/annual-passes.json').rows.find(r => r.label === 'Platinum pass with Epic Universe')
  assert.match(pass.note, /footnote excludes Epic Universe.*Confirm with Universal/)
})
