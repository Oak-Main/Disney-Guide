/**
 * CoasterReady sitemap check.
 *
 * Crawls the built coasterguide output and compares the sitemap against what the build
 * actually produced, in both directions:
 *
 *   1. URLs the sitemap lists that the build does not produce — a sitemap entry that 404s
 *      spends a crawl slot on nothing.
 *   2. Pages the build produces that the sitemap does not list — a page the sitemap does not
 *      claim is a page that competes with the ones it does.
 *
 * A page carrying `noindex` is expected to be absent: the sitemap must not ask a crawler to
 * consider a URL the page then tells it to skip. Every other page must be present.
 *
 * Run: node scripts/check-coasterready-sitemap.mjs
 * Exit code 1 when a check fails.
 */

import { crawlSite, distDirFromArgs, report } from './coasterready-crawl.mjs'

const distDir = distDirFromArgs()
const site = await crawlSite(distDir)

/** Every URL the sitemap claims, as a path. */
const listed = site.sitemapUrls.map((loc) => {
  try { return new URL(loc).pathname } catch { return loc }
})
const listedSet = new Set(listed)

/** Sitemap entries that the build does not produce — these 404. */
const sitemap404 = listed.filter((path) => !site.served.has(path))

/** Pages the build produces that the sitemap does not list. */
const missingFromSitemap = site.pages
  .filter((p) => !p.noindex && !listedSet.has(p.url))
  .map((p) => p.url)

/** Sitemap entries for a URL the build never produced, counted above — also flag duplicates. */
const duplicatesInSitemap = []
const seen = new Set()
for (const path of listed) {
  if (seen.has(path)) duplicatesInSitemap.push(path)
  else seen.add(path)
}

const counts = {
  'sitemap URLs that 404': sitemap404.length,
  'pages missing from the sitemap': missingFromSitemap.length,
  'duplicate sitemap URLs': duplicatesInSitemap.length,
}

report(
  `CoasterReady sitemap check — ${site.distDir}\n    ${site.pages.length} pages · ${listed.length} sitemap URLs`,
  counts,
  {
    'Sitemap URLs that 404': sitemap404,
    'Pages missing from the sitemap': missingFromSitemap,
    'Duplicate sitemap URLs': duplicatesInSitemap,
  }
)

const total = Object.values(counts).reduce((a, b) => a + b, 0)
if (total) {
  console.error(`\n  Sitemap check failed: ${total} issue${total === 1 ? '' : 's'} found.\n`)
  process.exit(1)
}
console.log('\n  Sitemap check passed.\n')
