import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { priceTable } from '../src/templates/seasonal-components.mjs'

const ROOT = new URL('../data/disney/', import.meta.url).pathname
const price = async (slug) => JSON.parse(await readFile(join(ROOT, 'seasonal/prices', `${slug}.json`), 'utf8'))

// Ticket, pass and Lightning Lane prices from before the October 6, 2026 increase.
const RETIRED = [
  /\$119 to \$209/, /\$104 to \$214/, /\$169 to \$279/, /\$129 to \$449/, /\$300 to \$400/,
  /\$12 to \$2[57]\b/, /\$12-25/, /Multi Pass[^.]*\$34\b/, /\$1,230/, /\$1,560/, /\$30 to \$45/,
  /does not include (photo )?downloads/,
]

test('no Ride Ready page repeats a price from before the October 2026 increase', async () => {
  const files = (await readdir(ROOT, { recursive: true })).filter((f) => f.endsWith('.json'))
  for (const file of files) {
    const text = await readFile(join(ROOT, file), 'utf8')
    for (const old of RETIRED) assert.doesNotMatch(text, old, `${file} still carries ${old}`)
  }
})

test('the Lightning Lane guide dates its prices to the same month as the price page', async () => {
  const guide = await readFile(join(ROOT, 'guides/lightning-lane.json'), 'utf8')
  assert.match(guide, /Price framing, as of December 2026/)
  assert.doesNotMatch(guide, /(cost|ranges here are framed|Price framing,) as of July 2026/)
})

test('pass break-evens follow from the pass and ticket prices on the same page', async () => {
  const { breakEven, rows } = await price('annual-passes')
  const parking = rows.find((r) => /self-parking/.test(r.label)).rangeUsd[0]
  for (const b of breakEven) {
    const ticket = rows.find((r) => /gate ticket/.test(r.label) && r.resort === b.resort).rangeUsd
    const extra = /driving/.test(b.pass) ? parking : 0
    const [low, high] = b.priceRangeUsd
    const expected = [Math.ceil(low / (ticket[1] + extra)), Math.ceil(high / (ticket[0] + extra))]
    assert.deepEqual(b.daysToBreakEven, expected, b.pass)
  }
})

test('the ticket and pass pages agree on the one-day gate prices', async () => {
  const [tickets, passes] = await Promise.all([price('park-tickets'), price('annual-passes')])
  for (const resort of ['walt-disney-world', 'disneyland']) {
    const gate = tickets.rows.find((r) => r.label === '1-day, one park, adult' && r.resort === resort)
    const compared = passes.rows.find((r) => /gate ticket/.test(r.label) && r.resort === resort)
    assert.deepEqual(gate.rangeUsd, compared.rangeUsd, resort)
  }
})

test('a fixed price renders once, not as a range', () => {
  const row = { label: 'Pass', resort: 'disneyland', rangeUsd: [599, 599], fixedPrice: true, asOf: 'December 2026' }
  const out = String(priceTable([row]))
  assert.equal(out.match(/\$599/g).length, 1)
})
