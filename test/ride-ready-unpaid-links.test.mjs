import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadData, urls } from '../src/lib/data.mjs'
import { legalPages } from '../src/pages/legal.mjs'
import { affiliateBox } from '../src/templates/components.mjs'

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))

test('Ride Ready does not claim a commission while no partner account exists', async () => {
  const site = await read('../data/disney/site.json')
  for (const [kind, partner] of Object.entries(site.affiliates)) {
    assert.equal(partner.commission, false, kind)
    assert.equal(new URL(partner.href).search, '', `${kind} carries no partner code`)
    const box = String(affiliateBox(site, { kind, heading: 'Where we buy', body: 'The one we use' }))
    assert.match(box, /earn nothing if you buy/)
    assert.doesNotMatch(box, /Where we buy|The one we use|may earn a commission/)
  }
  assert.doesNotMatch(JSON.stringify(site.home), /affiliate links|would earn/i)

  const page = legalPages(await loadData('disney')).find((p) => p.url === urls.affiliate()).html
  assert.match(page, /No link here earns a commission today/)
  assert.doesNotMatch(page, /We earn a commission|Amazon/)
})

test('the packing guide does not claim links it does not have', async () => {
  const guide = JSON.stringify(await read('../data/disney/guides/what-to-pack.json'))
  assert.doesNotMatch(guide, /affiliate links|commission/i)
})
