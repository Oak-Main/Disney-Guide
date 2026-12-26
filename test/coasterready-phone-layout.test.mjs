import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadData } from '../src/lib/data.mjs'
import { loadSeasonal } from '../src/lib/seasonal-data.mjs'
import { paletteCss } from '../src/lib/palette.mjs'
import { homePage } from '../src/pages/core.mjs'
import { guidePage } from '../src/pages/docs.mjs'
import { heightsPage } from '../src/pages/park.mjs'
import { heightCheckerPage } from '../src/pages/tools.mjs'
import { heightRequirementCell } from '../src/templates/components.mjs'

const data = await loadData('coasterguide')

test('the phone table layout ships only to the operator that asks for it', async () => {
  assert.match(paletteCss(data.site), /\.data-table tbody td::before/)
  for (const slug of ['disney', 'universal']) {
    assert.doesNotMatch(paletteCss((await loadData(slug)).site) || '', /\.height-list/)
  }
})

test('the height checker puts the slider and its totals ahead of the reference brief', async () => {
  const page = heightCheckerPage(data).html
  const order = ['data-height-slider', 'data-height-can', 'data-height-companion-age', 'data-height-results', 'class="aeo-bluf"']
    .map((mark) => page.indexOf(mark))
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), order.join(', '))
  const article = page.slice(page.indexOf('<article id="coasterready-height-checker"'), page.indexOf('</article>'))
  assert.match(article, /data-height-slider[\s\S]*data-height-results/)
  assert.equal(page.match(/id="interactive-height-checker"/g).length, 1)
  assert.doesNotMatch(page, /WebMCP-ready/)
})

test('a folded height rule keeps every limit in view and the source one tap away', () => {
  const cell = String(heightRequirementCell({
    status: 'open', heightIn: 42, heightMaxIn: 77, accompaniedBelowIn: 48,
    heightNote: 'Riders under 48 inches need a companion. Source: https://example.com/ride (checked December 24, 2026).',
  }, { folded: true }))
  const visible = cell.replace(/<details[\s\S]*<\/details>/, '')
  assert.match(visible, /42&quot;[\s\S]*77&quot; maximum · Accompaniment required below 48&quot;/)
  assert.match(cell, /<details[\s\S]*href="https:\/\/example\.com\/ride"/)
  const unclear = String(heightRequirementCell({ status: 'open', heightIn: 42, heightRuleCheck: true }, { folded: true }))
  assert.match(unclear, /Check the other height rules/)
})

test('every current ride with an unenforced height rule says so outside the fold', () => {
  for (const park of data.parks) {
    const page = heightsPage(park, data).html
    for (const [cell] of page.matchAll(/<div class="height-cell"[\s\S]*?<\/div>/g)) {
      const visible = cell.replace(/<details[\s\S]*<\/details>/, '')
      if (/data-height-rule-check="true"/.test(cell)) assert.match(visible, /Check the other height rules/)
      if (/data-accompanied-below=/.test(cell)) assert.match(visible, /Accompaniment required below/)
      if (/data-height-max=/.test(cell)) assert.match(visible, /maximum/)
    }
  }
})

test('the home page leads with parks and the rung table lives in the height guide', async () => {
  const home = homePage(data, await loadSeasonal('coasterguide', data)).html
  assert.ok(home.indexOf('Start with your park') < home.indexOf('id="coasterready-home"'))
  assert.doesNotMatch(home, /<section id="regional-coaster-height-ladder-by-threshold"/)
  const guide = guidePage(data.guides.find((g) => g.slug === 'height-requirements'), data).html
  assert.match(guide, /<section id="regional-coaster-height-ladder-by-threshold"/)
})

test('numeric sorting reads the recorded value, not digits from the surrounding text', async () => {
  const source = await readFile(new URL('../assets/js/app.js', import.meta.url), 'utf8')
  const cellValue = new Function(`${source.match(/  function cellValue[\s\S]*?\n  }\n/)[0]}; return cellValue`)()
  const inner = { getAttribute: () => '42' }
  const cell = { hasAttribute: () => false, querySelector: () => inner, textContent: '42" · 107cm · 48 inches alone' }
  assert.equal(cellValue({ children: [cell] }, 0, 'number'), 42)
})
