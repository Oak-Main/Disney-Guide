import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { loadData } from '../src/lib/data.mjs'
import { COASTERGUIDE_PARK_FACT_SOURCES } from '../src/lib/aeo.mjs'
import { emitAeoMirrors } from '../src/lib/aeo-mirrors.mjs'
import { heightStatus } from '../src/lib/eligibility.mjs'
import { heightCheckerPage } from '../src/pages/tools.mjs'
import { parkHub, accessibilityPage } from '../src/pages/park.mjs'
import { guidePage } from '../src/pages/docs.mjs'

const data = await loadData('coasterguide')
const origin = data.site.brand.origin.replace(/\/+$/, '')

/** Key-fact list items of a park hub as { label, text, links: [{ href, label }] }. */
function keyFacts (html) {
  const aside = html.match(/<aside class="aeo-key-facts"[\s\S]*?<\/aside>/)
  assert.ok(aside, 'park hub renders a key-facts panel')
  return [...aside[0].matchAll(/<li><strong>([^<]+):<\/strong>([\s\S]*?)<\/li>/g)].map(([, label, body]) => ({
    label,
    text: body,
    links: [...body.matchAll(/<a href="([^"]+)" rel="noopener">([^<]+)<\/a>/g)].map(([, href, text]) => ({ href, label: text })),
  }))
}

const factFor = (facts, label) => {
  const fact = facts.find(f => f.label === label)
  assert.ok(fact, `missing key fact ${label}`)
  return fact
}

function assertCoverageAndGuidance (park, facts) {
  const base = `${origin}/${park.resort}/${park.slug}`
  assert.deepEqual(factFor(facts, 'Tracked attractions').links, [{ href: `${base}/rides/`, label: 'CoasterReady catalog coverage' }])
  assert.deepEqual(factFor(facts, 'Dining &amp; snacks').links, [{ href: `${base}/dining/`, label: 'CoasterReady catalog coverage' }])
  assert.deepEqual(factFor(facts, 'Typical visit length').links, [{ href: `${base}/first-timer-guide/`, label: 'CoasterReady guidance' }])
}

test('SeaWorld San Diego hub cites its own FAQ and accessibility guide for ride rules, never SeaWorld Orlando', () => {
  const park = data.parkBySlug.get('seaworld-san-diego')
  const html = parkHub(park, data).html
  const facts = keyFacts(html)
  assert.deepEqual(factFor(facts, 'Height requirements').links.map(l => l.href), [
    'https://seaworld.com/san-diego/faq/',
    'https://seaworld.com/san-diego/rides/',
    'https://seaworld.com/san-diego/-/media/migrated-media/seaworld-san-diego/files/pdf/access-guide-2024-new.pdf#page=13',
  ])
  assertCoverageAndGuidance(park, facts)
  for (const fact of facts) {
    for (const { href } of fact.links) {
      assert.doesNotMatch(href, /seaworld\.com\/(orlando|san-antonio)|sixflags\.com|legoland\.com/, `${fact.label} cites another park: ${href}`)
    }
  }
})

test('Knott’s hub cites a ride-specific official page for every recorded minimum', () => {
  const park = data.parkBySlug.get('knotts-berry-farm')
  const facts = keyFacts(parkHub(park, data).html)
  const heights = factFor(facts, 'Height requirements').links
  const rides = COASTERGUIDE_PARK_FACT_SOURCES['knotts-berry-farm'].rides
  assert.equal(heights.length, park.heightAttractions.length)
  for (const ride of park.heightAttractions) {
    assert.ok(Object.hasOwn(rides, ride.slug), `${ride.name} needs a ride-specific source`)
    assert.ok(heights.some(l => l.href === rides[ride.slug].url), `${ride.name} source is cited`)
  }
  for (const { href } of heights) assert.match(href, /^https:\/\/www\.sixflags\.com\/knotts\/attractions\/[a-z-]+$/)
  assertCoverageAndGuidance(park, facts)
  assert.equal(facts.flatMap(f => f.links).some(l => /magicmountain/.test(l.href)), false)
})

test('every CoasterReady park hub cites only its own park’s official pages or CoasterReady itself', () => {
  for (const park of data.parks) {
    const facts = keyFacts(parkHub(park, data).html)
    assertCoverageAndGuidance(park, facts)
    const entry = COASTERGUIDE_PARK_FACT_SOURCES[park.slug] || {}
    const allowed = new Set([...(entry.heights || []), ...Object.values(entry.rides || {})].map(s => s.url))
    for (const { href } of factFor(facts, 'Height requirements').links) {
      if (href.startsWith(origin)) {
        assert.equal(href, `${origin}/${park.resort}/${park.slug}/height-requirements/`)
        assert.equal(allowed.size, 0, `${park.slug} has official sources but cites its own records`)
      } else {
        assert.ok(allowed.has(href), `${park.slug} cites ${href}, which is not mapped to this park`)
      }
    }
  }
})

test('SeaWorld Emperor uses operator-verified limits and other park rider rules remain unchanged', () => {
  const payload = JSON.parse(heightCheckerPage(data).html.match(/id="height-data">([\s\S]+?)<\/script>/)[1])
  const rules = slug => {
    const park = data.parkBySlug.get(slug)
    const rides = payload.parks.find(p => p.url === park.url).rides
    const unverified = rides.filter(r => r.h == null).map(r => r.n).sort()
    return { recorded: rides.filter(r => r.h != null).map(r => [r.n, r.h, r.max ?? null]).sort(), unverified }
  }
  assert.deepEqual(rules('seaworld-san-diego'), {
    recorded: [['Arctic Rescue', 48, 77], ['Electric Eel', 54, null], ['Emperor', 52, 78], ['Journey to Atlantis', 42, null], ['Manta', 48, null], ['Shipwreck Rapids', 42, 74]].sort(),
    unverified: [],
  })
  assert.deepEqual(rules('knotts-berry-farm'), {
    recorded: [['GhostRider', 48, null], ['HangTime', 48, 77], ['Jaguar!', 48, null], ['MonteZOOMa: The Forbidden Fortress', 48, 79], ['Xcelerator The Ride', 52, null], ['Calico Mine Ride', 46, null], ['Calico River Rapids', 46, null], ['Pony Express', 48, null], ['Sierra Sidewinder', 42, null], ['Silver Bullet', 54, null], ['Sol Spin', 54, null], ['Supreme Scream', 52, null], ['Coast Rider', 44, null], ['Snoopy’s Tenderpaw Twister Coaster', 36, null], ['Timber Mountain Log Ride', 36, null], ['Knott’s Bear-y Tales: Return to the Fair', 46, null], ['La Revolución', 48, null]].sort(),
    unverified: [],
  })
})

test('Emperor height checker rejects below 52 and above 78; height match is not clearance', () => {
  const payload = JSON.parse(heightCheckerPage(data).html.match(/id="height-data">([\s\S]+?)<\/script>/)[1])
  const park = data.parkBySlug.get('seaworld-san-diego')
  const ride = payload.parks.find(p => p.url === park.url).rides.find(r => r.n === 'Emperor')
  assert.equal(ride.h, 52)
  assert.equal(ride.max, 78)
  assert.equal(heightStatus(51.99, ride), 'near')
  assert.equal(heightStatus(52, ride), 'meets')
  assert.equal(heightStatus(78, ride), 'meets')
  assert.equal(heightStatus(78.01, ride), 'over')
})

test('the shared Markdown mirror compiler keeps the corrected park-hub labels and sources', async () => {
  const root = await mkdtemp(join(tmpdir(), 'hub-md-'))
  try {
    const dist = join(root, 'dist')
    const pages = []
    for (const slug of ['seaworld-san-diego', 'knotts-berry-farm']) {
      const park = data.parkBySlug.get(slug)
      const file = `${park.resort}/${park.slug}/index.html`
      await mkdir(dirname(join(dist, file)), { recursive: true })
      await writeFile(join(dist, file), parkHub(park, data).html, 'utf8')
      pages.push({ id: slug, path: park.url, file, title: park.name })
    }
    const config = JSON.parse(await readFile(new URL('../aeo.config.coasterguide.json', import.meta.url), 'utf8'))
    const correctedOn = { 'height-requirements': '2026-12-24', 'oscars-rocking-eel': '2026-12-21' }
    for (const slug of ['height-requirements', 'oscars-rocking-eel']) {
      const guide = data.guideBySlug.get(slug)
      const entry = config.pages.find(p => p.path === '/guides/' + slug + '/')
      assert.ok(entry)
      const html = guidePage(guide, data).html
      const facts = keyFacts(html)
      const correction = factFor(facts, 'Emperor rider limits')
      assert.match(correction.text, /52-inch minimum and 78-inch maximum/)
      assert.equal(correction.links[0].href, COASTERGUIDE_PARK_FACT_SOURCES['seaworld-san-diego'].rides.emperor.url)
      const revised = correctedOn[slug]
      assert.ok(html.includes(`Last updated: ${revised}`))
      assert.ok(html.includes(`"dateModified":"${revised}"`))
      await mkdir(dirname(join(dist, entry.file)), { recursive: true })
      await writeFile(join(dist, entry.file), html, 'utf8')
      pages.push(entry)
    }
    const heightTable=data.guideBySlug.get('height-requirements').sections.find(s=>s.id==='by-park').table
    assert.deepEqual(heightTable.columns,['Park','Under 48','48','52','54'])
    assert.deepEqual(heightTable.rows.find(row=>row[0]==='SeaWorld San Diego'),['SeaWorld San Diego','Journey to Atlantis (42, companion below 48), Shipwreck Rapids (42, 74-inch maximum)','Manta, Arctic Rescue (77-inch maximum)','Emperor (78-inch maximum)','Electric Eel'])
    await writeFile(join(root, 'aeo.config.coasterguide.json'), JSON.stringify({ origin, name: 'CoasterReady', pages }), 'utf8')
    await emitAeoMirrors(root, dist, 'coasterguide')

    for(const slug of ['height-requirements','oscars-rocking-eel']){
      const mirror=await readFile(join(dist,'guides/'+slug+'.md'),'utf8')
      assert.match(mirror,/52-inch minimum and 78-inch maximum/)
      assert.ok(mirror.includes(COASTERGUIDE_PARK_FACT_SOURCES['seaworld-san-diego'].rides.emperor.url))
      assert.ok(mirror.includes(`Last updated: ${correctedOn[slug]}`))
    }
    const sd = await readFile(join(dist, 'southern-california/seaworld-san-diego.md'), 'utf8')
    assert.match(sd, /- Tracked attractions: .*CoasterReady catalog coverage.*\(https:\/\/coasterready\.com\/southern-california\/seaworld-san-diego\/rides\/\)/)
    assert.match(sd, /- Height requirements: .*SeaWorld San Diego FAQ: ride height requirements\s*;\s*SeaWorld San Diego rides\s*;\s*SeaWorld San Diego Emperor Ride Accessibility Guide.*\(https:\/\/seaworld\.com\/san-diego\/faq\/\)/)
    assert.match(sd, /- Typical visit length: .*CoasterReady guidance/)
    assert.doesNotMatch(sd, /seaworld\.com\/orlando|magicmountain/)

    const kn = await readFile(join(dist, 'southern-california/knotts-berry-farm.md'), 'utf8')
    const knHeights = kn.split('\n').find(line => line.startsWith('- Height requirements: '))
    for (const { label } of Object.values(COASTERGUIDE_PARK_FACT_SOURCES['knotts-berry-farm'].rides)) assert.ok(knHeights.includes(label), label)
    assert.match(knHeights, /https:\/\/www\.sixflags\.com\/knotts\/attractions\/[a-z-]+/)
    assert.match(kn, /- Dining & snacks: .*CoasterReady catalog coverage.*\(https:\/\/coasterready\.com\/southern-california\/knotts-berry-farm\/dining\/\)/)
    assert.doesNotMatch(kn, /magicmountain/)

    const kv = JSON.parse(await readFile(join(dist, '_aeo_kv/kv_upload.json'), 'utf8'))
    assert.ok(kv.some(e => e.key === 'coasterready.com/southern-california/seaworld-san-diego.md' && e.value === sd))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('SeaWorld San Diego accessibility distinguishes advertised ASL service from conditional sensory breaks', () => {
  const park = data.parkBySlug.get('seaworld-san-diego')
  const html = accessibilityPage(park, data).html
  assert.match(html, /href="https:\/\/seaworld\.com\/san-diego\/events\/asl-saturday\/"/)
  assert.match(html, /href="https:\/\/seaworld\.com\/san-diego\/park-info\/accessibility-guide\/"/)
  assert.match(html, /January 2, 2027/)
  assert.match(html, /first Saturday of each month/)
  assert.match(html, /selected shows/)
  assert.match(html, /designated viewing seating/)
  assert.match(html, /SeaWorld app/)
  assert.match(html, /arrive early/)
  assert.match(html, /at least 14 days/)
  assert.match(html, /ASL and sensory guidance source checked December 29, 2026/)
  assert.match(html, /Park-wide last verified July 2026/)
  assert.match(html, /Potential calmer breaks and assistance/)
  assert.match(html, /not operator-designated quiet rooms/)
  assert.doesNotMatch(html, /the quiet rooms are the exhibits|low-sensory refuges by design|best sensory-reset spaces|Staffed and quiet/)
  assert.equal(park.lastVerified, '2026-07')
  const knott = accessibilityPage(data.parkBySlug.get('knotts-berry-farm'), data).html
  assert.match(knott, /Where to go when it is too much/)
  assert.match(knott, /Real places in this park to sit down, cool off, and lower the volume\./)
  assert.doesNotMatch(knott, /ASL and sensory guidance source checked|Park-wide last verified/)
})
