/**
 * Post-build static search index (Pagefind), one index per operator.
 *
 *   node scripts/pagefind.mjs              → every live operator with a built dist/<slug>/
 *   node scripts/pagefind.mjs universal    → just that one
 *
 * Runs as npm's `postbuild` hook, so `npm run build` (the command every Cloudflare Pages project
 * runs) indexes each site after it renders, and `npm run build -- universal` still builds only that
 * operator: npm passes the argument to the build, the hook indexes whatever dist/ subtrees exist.
 *
 * Each Cloudflare Pages project serves a single dist/<slug>/ subtree, so each index is built from
 * that subtree alone and written into it at /pagefind/. No operator's pages can reach another
 * operator's index. Only the page masthead (<div class="hero__body" data-pagefind-body>: title and
 * lede, plus any masthead extras such as a price block) is indexed, which keeps each pagefind/ dir
 * under its 300 KB budget (a warning, not a failure, flags an overrun so a deploy is never blocked);
 * pages marked noindex (and 404/offline shells) are skipped so search never surfaces what crawlers may not.
 *
 * The index ships without a search UI: the layout freeze rules out new visible UI, and the
 * Pagefind runtime needs 'wasm-unsafe-eval' in script-src, which the current CSP does not allow.
 * The bundled Pagefind UI files are therefore removed so only the search runtime and index ship.
 */
import { rm, readdir, readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import * as pagefind from 'pagefind'
import { resolveTargets, DIST_DIR } from '../src/lib/data.mjs'

// The UI bundles are unused (no UI shipped), and wasm.unknown is the fallback runtime for pages
// with no detected language; every page is indexed as English, so only wasm.en is ever fetched.
const UNUSED = /^(pagefind-(ui|modular-ui|component-ui|highlight)\b|wasm\.unknown\.pagefind$)/
// Inside the masthead, index the title and lede only. The eyebrow (park · land), fact chips and
// button labels repeat what the title and lede already say and would push the largest index (Ride
// Ready, ~384 pages) past the 300 KB budget. Excluded by config rather than markup so the built HTML
// carries a single attribute.
const EXCLUDE = ['.hero__eyebrow', '.hero__meta', '.hero__actions']
const BUDGET = 300_000
const NOINDEX = /<meta\s+name="robots"\s+content="[^"]*noindex/i

async function htmlFiles (dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...await htmlFiles(path))
    else if (entry.name.endsWith('.html')) found.push(path)
  }
  return found
}

async function dirBytes (dir) {
  let total = 0
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    total += entry.isDirectory() ? await dirBytes(path) : (await stat(path)).size
  }
  return total
}

async function indexOperator (operator) {
  const site = join(DIST_DIR, operator.slug)
  if (!existsSync(site)) { console.log(`  pagefind: ${operator.slug} — not built, skipped`); return }
  const out = join(site, 'pagefind')
  await rm(out, { recursive: true, force: true })

  const { index, errors } = await pagefind.createIndex({ forceLanguage: 'en', excludeSelectors: EXCLUDE })
  if (errors.length) throw new Error(errors.join('\n'))
  let pages = 0
  let skipped = 0
  for (const file of await htmlFiles(site)) {
    const content = await readFile(file, 'utf8')
    if (NOINDEX.test(content) || !content.includes('data-pagefind-body')) { skipped++; continue }
    const rel = relative(site, file).split(sep).join('/')
    const url = '/' + rel.replace(/(^|\/)index\.html$/, '$1')
    const added = await index.addHTMLFile({ url, content })
    if (added.errors.length) throw new Error(`${rel}: ${added.errors.join('\n')}`)
    pages++
  }
  const written = await index.writeFiles({ outputPath: out })
  if (written.errors.length) throw new Error(written.errors.join('\n'))

  for (const name of await readdir(out)) {
    if (UNUSED.test(name)) await rm(join(out, name), { recursive: true, force: true })
  }
  const bytes = await dirBytes(out)
  console.log(`  pagefind: ${operator.slug} — ${pages} pages indexed (${skipped} noindex/shell skipped), ${(bytes / 1000).toFixed(1)} kB in dist/${operator.slug}/pagefind/`)
  if (bytes >= BUDGET) console.warn(`  pagefind: WARNING ${operator.slug} index is ${bytes} bytes, over the ${BUDGET}-byte budget`)
}

const targets = await resolveTargets(process.argv.slice(2).filter((a) => !a.startsWith('-')), { label: 'node scripts/pagefind.mjs' })
try {
  for (const operator of targets) await indexOperator(operator)
} finally {
  await pagefind.close()
}
