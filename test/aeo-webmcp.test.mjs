import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import { loadData } from '../src/lib/data.mjs'
import { RIDE_READY_CHECKED } from '../src/lib/aeo.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { homePage } from '../src/pages/core.mjs'
import { heightCheckerPage } from '../src/pages/tools.mjs'

const root = new URL('..', import.meta.url)

const EXPECTED_TOOLS = {
  universal: 'check_universal_park_ride_heights',
  disney: 'check_disney_park_ride_heights',
  coasterguide: 'check_regional_coaster_park_heights',
}

for (const [operator, toolname] of Object.entries(EXPECTED_TOOLS)) {
  test(`${operator}: Height Checker form exposes WebMCP metadata without toolautosubmit`, async () => {
    const data = await loadData(operator)
    const html = heightCheckerPage(data).html
    assert.match(html, new RegExp(`<form[^>]+toolname="${toolname}"`))
    assert.match(html, /tooldescription="[^"]{20,}"/)
    assert.match(html, /toolparamdescription="[^"]{20,}"/)
    assert.doesNotMatch(html, /\btoolautosubmit\b/i)

    const ldRaw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]
    const graph = JSON.parse(ldRaw.replace(/\\u003c/g, '<'))['@graph']
    assert.ok(graph.some((n) => n['@type'] === 'Organization'))
    assert.ok(graph.some((n) => n['@type'] === 'WebApplication'))
    assert.ok(graph.some((n) => n['@type'] === 'FAQPage'))
  })

  test(`${operator}: homepage renders CITABLE article, comparison table, conditional hook, and synced JSON-LD`, async () => {
    const data = await loadData(operator)
    const seasonal = await loadSeasonal(operator, data)
    const html = homePage(data, seasonal).html
    assert.match(html, /<article id="[^"]+" class="band band--tint aeo-brief"/)
    assert.ok(html.includes(`Last updated: ${operator === 'disney' ? RIDE_READY_CHECKED.prices : '2026-12-14'}`))
    assert.match(html, /<aside class="aeo-key-facts" aria-label="Key facts">/)
    // CoasterReady keeps its rung table in the height guide, so the phone home page links to it instead.
    if (operator === 'coasterguide') assert.match(html, /\/guides\/height-requirements\/#regional-coaster-height-ladder-by-threshold/)
    else assert.match(html, /<caption>/)

    const ldRaw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]
    const graph = JSON.parse(ldRaw.replace(/\\u003c/g, '<'))['@graph']
    assert.ok(graph.some((n) => n['@type'] === 'Organization'))
    assert.ok(graph.some((n) => n['@type'] === 'WebApplication'))
    const faq = graph.find((n) => n['@type'] === 'FAQPage')
    assert.ok(faq && faq.mainEntity.length >= 3)
    for (const entry of faq.mainEntity) {
      assert.ok(html.includes(entry.name), `FAQ question must appear in visible DOM: ${entry.name}`)
    }
  })
}

test('Height Checker SubmitEvent.agentInvoked returns deterministic JSON matching visible DOM counts', async () => {
  for (const [operator, scriptRel] of [
    ['universal', './assets/js/height-checker.js'],
    ['disney', './assets/js/height-checker.js'],
    ['coasterguide', './data/coasterguide/assets/js/height-checker.js'],
  ]) {
    const data = await loadData(operator)
    const page = heightCheckerPage(data).html
    const payload = JSON.parse(page.match(/<script type="application\/json" id="height-data">([\s\S]*?)<\/script>/)[1])
    const formListeners = {}
    const slider = {
      value: '44',
      min: '28',
      max: operator === 'coasterguide' ? '84' : '56',
      addEventListener () {},
      getAttribute () { return null },
      setAttribute () {},
    }
    const form = {
      addEventListener (name, handler) { formListeners[name] = handler },
    }
    const canEl = { textContent: '' }
    const cantEl = { textContent: '' }
    const unknownEl = { textContent: '' }
    const results = { innerHTML: '', replaceChildren () {} }
    const elements = {
      '[data-height-slider]': slider,
      '[data-height-form]': form,
      '[data-height-can]': canEl,
      '[data-height-cant]': cantEl,
      '[data-height-unknown]': unknownEl,
      '[data-height-results]': results,
    }
    const renderedChips = []
    const stubNode = (tag) => ({
      style: {}, attrs: {},
      setAttribute (name, value) { this.attrs[name] = value ?? '' },
      append () {},
      set textContent (value) { this.text = value; if (tag === 'li' && /^Emperor(?:$| (?!:))/.test(value)) renderedChips.push(this) },
    })
    const document = {
      readyState: 'complete',
      getElementById (id) { return id === 'height-data' ? { textContent: JSON.stringify(payload) } : null },
      querySelector (sel) { return elements[sel] ?? null },
      createElement: stubNode,
      createDocumentFragment: stubNode,
    }
    const source = await readFile(new URL(scriptRel, root), 'utf8')
    new Function('window', 'document', 'localStorage', source)(
      { matchMedia: () => ({ matches: true }) },
      document,
      { getItem () { return null }, setItem () {} },
    )

    assert.equal(typeof formListeners.submit, 'function')
    let prevented = false
    let responded = null
    formListeners.submit({
      agentInvoked: true,
      preventDefault () { prevented = true },
      respondWith (promise) { responded = promise },
    })
    assert.equal(prevented, true)
    assert.ok(responded instanceof Promise)
    const json = await responded
    assert.equal(json.riderHeightInches, 44)
    assert.equal(String(json.summary.heightConditionsMet), canEl.textContent)
    assert.equal(String(json.summary.outsideHeightLimits), cantEl.textContent)
    assert.equal(String(json.summary.needsRuleChecking), unknownEl.textContent)
    if (operator === 'coasterguide') {
      const unverified = payload.parks.flatMap(p => p.rides).filter(r => r.h == null).length
      assert.ok(unverified > 0 && json.summary.needsRuleChecking >= unverified, 'every unverified ride height stays under needs checking')
      for(const [height,blocked] of [[51.99,true],[52,false],[78,false],[78.01,true]]){
        renderedChips.length = 0
        slider.value = String(height)
        formListeners.submit({agentInvoked:true,preventDefault(){},respondWith(p){responded=p}})
        const boundary=await responded
        const sd=boundary.parks.find(p=>p.park==='SeaWorld San Diego')
        assert.equal(boundary.riderHeightInches,height)
        assert.equal(String(boundary.summary.outsideHeightLimits),cantEl.textContent)
        assert.equal(String(boundary.summary.needsRuleChecking),unknownEl.textContent)
        const chip=renderedChips.find(chip=>Object.hasOwn(chip.attrs,'data-blocked')===blocked)
        assert.ok(chip,'visible Emperor classification at '+height)
        assert.equal(sd.blockedRides.some(r=>r.name==='Emperor'),blocked)
        assert.equal(sd.eligibleRides.includes('Emperor'),!blocked)
        assert.equal(sd.checkOtherRiderRules.includes('Emperor'),!blocked,'meeting the height rule still points to the other rider rules')
        assert.equal(sd.needsCheckingRides.some(r=>r.name==='Emperor'),false)
        if(height>78)assert.match(chip.text,/exceeds 78 in maximum/)
      }
    }
  }
})
