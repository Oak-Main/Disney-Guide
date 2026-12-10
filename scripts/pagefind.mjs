/**
 * Post-build static search index (Pagefind), one index per operator.
 *
 *   node scripts/pagefind.mjs              → every live operator with a built dist/<slug>/
 *   node scripts/pagefind.mjs universal    → just that one
 *
 * Runs as npm's `postbuild` hook, so `npm run build` (the command every Cloudflare Pages project
 * runs) indexes each site after it renders, and `npm run build -- universal` still builds only that
 * operator: the renderer removes that output first; the hook skips siblings with an existing index.
 *
 * Each Cloudflare Pages project serves a single dist/<slug>/ subtree, so each index is built from
 * that subtree alone and written into it at /pagefind/. Eligible pages contribute their main
 * content. The total on-disk corpus is reported separately from the cold-search transfer limit.
 */
import { rm, readdir, readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import * as pagefind from 'pagefind'
import { resolveTargets, DIST_DIR } from '../src/lib/data.mjs'
import { addTransferBudget } from './pagefind-transfer.mjs'

// The stock UI bundles are unused, and wasm.unknown is the fallback runtime for pages
// with no detected language; every page is indexed as English, so only wasm.en is ever fetched.
const UNUSED = /^(pagefind-(ui|modular-ui|component-ui|highlight)\b|wasm\.unknown\.pagefind$)/
// Repeated chrome, data appendices and utility panels duplicate the same facts across pages.
// Keep authored descriptions, experiences, scare/accessibility notes, tips, guide prose and FAQs.
const EXCLUDE = ['nav', 'footer', '.hero__aside', '.doc-layout__aside',
  '.link-grid', '[data-print-hide]', 'img', 'svg']
const NOINDEX = /<meta\s+name="robots"\s+content="[^"]*noindex/i

async function htmlFiles (dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...await htmlFiles(path))
    else if (entry.name.endsWith('.html')) found.push(path)
  }
  return found.sort()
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
  if (process.env.npm_lifecycle_event === 'postbuild' && existsSync(out)) return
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
  await rm(out, { recursive: true, force: true })
  const written = await index.writeFiles({ outputPath: out })
  if (written.errors.length) throw new Error(written.errors.join('\n'))

  for (const name of await readdir(out)) {
    if (UNUSED.test(name)) await rm(join(out, name), { recursive: true, force: true })
  }
  const transfer = await addTransferBudget(site, out)
  const bytes = await dirBytes(out)
  console.log(JSON.stringify({ operator: operator.slug, pages, bytes, skipped, ...transfer }))
  await index.deleteIndex()
}

const targets = await resolveTargets(process.argv.slice(2), { label: 'node scripts/pagefind.mjs' })
try {
  for (const operator of targets) await indexOperator(operator)
} finally {
  await pagefind.close()
}
