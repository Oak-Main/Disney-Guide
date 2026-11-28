import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildServiceWorker } from '../src/build.mjs'
import { loadData } from '../src/lib/data.mjs'
import { accessibilityPage, firstTimerPage, landPage, mapPage, parkHub, ridesPage } from '../src/pages/park.mjs'
import { renderParkMap } from '../src/lib/map.mjs'

const data = await loadData('disney')
const dca = data.parkBySlug.get('california-adventure')

test('Anaheim eligibility and the hotel entry stay scoped to Disneyland Resort', () => {
  const disneyland = data.parkBySlug.get('disneyland-park')
  for (const park of [dca, disneyland]) {
    const { html } = accessibilityPage(park, data)
    assert.match(html, /by live video or in person at Accessibility Services/)
    assert.match(html, /November 19, 2026 construction notice/)
    assert.match(html, /Ticket Booth 6/)
    assert.match(html, /href="https:\/\/disneyland\.disney\.go\.com\/guest-services\/accessibility-services-kiosk\//)
  }
  for (const page of [firstTimerPage(disneyland, data), parkHub(dca, data)]) {
    assert.match(page.html, /one entry to one eligible Lightning Lane Multi Pass attraction on one day/)
    assert.match(page.html, /same park on the same date/)
    assert.doesNotMatch(page.html, /bonus Multi Pass/i)
  }
  const orlando = accessibilityPage(data.parkBySlug.get('magic-kingdom'), data)
  assert.doesNotMatch(orlando.html, /Ticket Booth 6|in person at Accessibility Services|hotel-park-benefits/)
})

test('the DCA map and access list share the walkway and relief directions', () => {
  const access = accessibilityPage(dca, data)
  const map = mapPage(dca, data)
  const download = renderParkMap(dca, { standalone: true })
  for (const html of [access.html, map.html, String(download.svg)]) {
    assert.match(html, /walkway between Avengers Campus and Cars Land has reopened/)
    assert.match(html, /Luigi&#39;s Rollickin&#39; Roadsters, across from the Take-a Brake restrooms/)
  }
})

test('the retired trolley keeps both bookmark targets and leaves transfer and ride totals', () => {
  const trolley = dca.attractionBySlug.get('red-car-trolley')
  assert.equal(trolley.isOpen, false)
  assert.equal(trolley.url, '/disneyland/california-adventure/rides/#red-car-trolley')
  const access = accessibilityPage(dca, data)
  assert.doesNotMatch(access.html, /Red Car Trolley/)
  for (const page of [ridesPage(dca, data), landPage(trolley.landInfo, data)]) {
    assert.equal(page.html.match(/id="red-car-trolley"/g)?.length, 1)
    assert.match(page.html, /Last operated February 8, 2025/)
    assert.doesNotMatch(page.html, /Tips for Red Car Trolley/)
  }
})

test('the DCA downloads and offline SVG use the generated plate revision, while Florida URLs stay stable', async (t) => {
  const generated = JSON.parse(await readFile(new URL('../data/disney/map-downloads/GENERATED.json', import.meta.url), 'utf8'))
  const revision = generated.sources['california-adventure']
  assert.match(revision, /^[a-f0-9]{16}$/)
  const dir = await mkdtemp(join(tmpdir(), 'anaheim-map-offline-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await mkdir(join(dir, 'maps'))
  const expected = []
  const pages = []
  for (const park of [dca, data.parkBySlug.get('magic-kingdom')]) {
    const query = park === dca ? `?v=${revision}` : ''
    const svg = `/maps/${park.slug}-map.svg`
    const png = `/assets/img/maps/${park.slug}-map@2x.png`
    const page = mapPage(park, data)
    assert.ok(page.html.includes(`href="${svg}${query}" download`))
    assert.ok(page.html.includes(`href="${png}${query}" download`))
    await writeFile(join(dir, svg), '<svg/>')
    expected.push(svg + query)
    pages.push(page)
  }
  await buildServiceWorker(dir, data, pages)
  const worker = await readFile(join(dir, 'sw.js'), 'utf8')
  const cacheKeys = JSON.parse(worker.match(/var PRECACHE_URLS = (\[[^\n]+\])/)[1])
  assert.deepEqual(cacheKeys.filter(url => url.startsWith('/maps/')).sort(), expected.sort())
})
