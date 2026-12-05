/**
 * CoasterReady link check.
 *
 * Crawls the built coasterguide output and fails on the link-graph defects that the
 * repository-wide audit does not look for:
 *
 *   1. Internal links that resolve to nothing.
 *   2. Internal links that point at a URL the host redirects — the reader pays a round trip
 *      and the crawler never sees the real destination.
 *   3. Pages no other page links to. A page nothing links to is a page a crawler will only
 *      find if it guesses the URL.
 *   4. Canonicals that point somewhere other than the page they sit on.
 *   5. Images without intrinsic dimensions, which cost a layout shift on every page they sit on.
 *   6. Missing and duplicate titles and meta descriptions.
 *
 * The redirect table is read from the build's own `_redirects` file, so the check cannot drift
 * from what the host actually serves.
 *
 * Run: node scripts/check-coasterready-links.mjs
 * Exit code 1 when a check fails.
 */

import { crawlSite, distDirFromArgs, matchRedirect, pathOf, report } from './coasterready-crawl.mjs'

const distDir = distDirFromArgs()
const site = await crawlSite(distDir)

const broken = []            // internal links that resolve to nothing
const redirected = []        // internal links that point at a redirected URL
const offPageCanonicals = [] // canonicals pointing at a different URL
const missingDimensions = [] // <img> without width and/or height
const missingTitles = []
const missingDescriptions = []
const duplicateTitles = []
const duplicateDescriptions = []

/* -- per-page checks -- */
for (const page of site.pages) {
  if (!page.utility) {
    if (!page.title) missingTitles.push(page.url)
    if (!page.description) missingDescriptions.push(page.url)
  }

  if (page.canonical) {
    const canonicalPath = pathOf(page.canonical)
    if (canonicalPath !== page.url) {
      offPageCanonicals.push(`${page.url} → ${canonicalPath}`)
    }
  } else if (!page.utility) {
    offPageCanonicals.push(`${page.url} → (no canonical link)`)
  }

  for (const img of page.images) {
    if (img.missing.length) {
      missingDimensions.push(`${page.url} — ${img.src || '(no src)'} missing ${img.missing.join(' and ')}`)
    }
  }

  /*
   * Every internal reference, not only the ones in an <a>.
   *
   * A <link rel="canonical">, a <script src> and an <img src> are references too, and a broken
   * one costs a request on every page that carries it. The link graph below still counts only
   * <a href> — that is what "is this page reachable" means — but a reference that resolves to
   * nothing is a defect wherever it sits.
   */
  const references = []
  for (const m of page.html.matchAll(/\b(?:href|src)="([^"]*)"/g)) {
    if (m[1].startsWith('/')) references.push(m[1])
  }

  for (const href of references) {
    const path = pathOf(href)
    if (!path) continue

    const rule = matchRedirect(site.redirects, path)
    if (rule) {
      redirected.push(`${page.url} → ${path} (redirects to ${rule.to})`)
      continue
    }

    if (!site.served.has(path) && !site.served.has(path.endsWith('/') ? path : path + '/')) {
      broken.push(`${page.url} → ${path}`)
    }
  }
}

/* -- duplicate titles and descriptions -- */
const titleOwners = new Map()
const descOwners = new Map()
for (const page of site.pages) {
  if (page.utility) continue
  if (page.title) {
    if (titleOwners.has(page.title)) duplicateTitles.push(`"${page.title}" — ${titleOwners.get(page.title)} and ${page.url}`)
    else titleOwners.set(page.title, page.url)
  }
  if (page.description) {
    if (descOwners.has(page.description)) duplicateDescriptions.push(`"${page.description}" — ${descOwners.get(page.description)} and ${page.url}`)
    else descOwners.set(page.description, page.url)
  }
}

/* -- orphan pages -- */
const inbound = new Map()
for (const page of site.pages) {
  for (const href of page.links) {
    if (!href || !href.startsWith('/')) continue
    const path = pathOf(href)
    if (!path || path === page.url) continue
    const target = site.served.has(path) ? path : (site.served.has(path + '/') ? path + '/' : null)
    if (!target) continue
    inbound.set(target, (inbound.get(target) || 0) + 1)
  }
}
const orphans = site.pages
  .filter((p) => !p.utility && !p.noindex && !inbound.has(p.url))
  .map((p) => p.url)

/* -- report -- */
const counts = {
  'broken internal links': broken.length,
  'links to redirected URLs': redirected.length,
  'orphan pages': orphans.length,
  'canonical pointing off-page': offPageCanonicals.length,
  'images without width/height': missingDimensions.length,
  'missing titles': missingTitles.length,
  'duplicate titles': duplicateTitles.length,
  'missing meta descriptions': missingDescriptions.length,
  'duplicate meta descriptions': duplicateDescriptions.length,
}

report(
  `CoasterReady link check — ${site.distDir}\n    ${site.pages.length} pages · ${site.redirects.length} redirect rules`,
  counts,
  {
    'Broken internal links': broken,
    'Links to redirected URLs': redirected,
    'Orphan pages': orphans,
    'Canonical pointing off-page': offPageCanonicals,
    'Images without width/height': missingDimensions,
    'Missing titles': missingTitles,
    'Duplicate titles': duplicateTitles,
    'Missing meta descriptions': missingDescriptions,
    'Duplicate meta descriptions': duplicateDescriptions,
  }
)

const total = Object.values(counts).reduce((a, b) => a + b, 0)
if (total) {
  console.error(`\n  Link check failed: ${total} issue${total === 1 ? '' : 's'} found.\n`)
  process.exit(1)
}
console.log('\n  Link check passed.\n')
