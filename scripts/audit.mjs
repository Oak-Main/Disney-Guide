/**
 * Post-build audit of dist/.
 *
 * Catches the things a data validator cannot: broken internal links, duplicate or missing titles
 * and meta descriptions, pages with zero or several H1s, malformed JSON-LD, unclosed placeholders,
 * and pages missing the required legal disclaimer.
 *
 * Three of these only matter because part of the site expires:
 *
 *   1. Every page carrying a dated claim renders a freshness ribbon.
 *   2. Every page past its review date renders the staleness banner, the banner and the ribbon
 *      agree — they come from one call, so a disagreement means something is rendering the banner
 *      from data rather than from the build month — and a page carrying it that is listed in the
 *      sitemap is demoted, editions included.
 *   3. No page emits an `Event` JSON-LD node without a `startDate`, and no stale page emits `offers`.
 *      Structured data is what an answer engine quotes back, so it is the last place an unconfirmed
 *      date or an expired price should survive.
 *
 * Run: npm run audit:site   (after npm run build)
 */

import { readdir, readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname, extname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Audits one operator's rendered output — `npm run audit:site disney`, or every built operator by
 * default. Each is a separate site on its own domain, so they are audited separately: a link that
 * resolves on one has no bearing on the other.
 */
const { resolveTargets } = await import('../src/lib/data.mjs')
const requested = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const ALL = (await resolveTargets(requested, { label: 'node scripts/audit.mjs' })).map((o) => o.slug)
const TARGETS = (requested.length ? requested : ALL).filter((slug) => existsSync(join(ROOT, 'dist', slug)))

if (!TARGETS.length) {
  console.error('\n  Nothing built under dist/. Run `npm run build` first.\n')
  process.exit(1)
}

let DIST = ''
const problems = []
const notes = []
const fail = (page, message) => problems.push(`${page}: ${message}`)
const note = (page, message) => notes.push(`${page}: ${message}`)

async function walk (dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await walk(path, out)
    else out.push(path)
  }
  return out
}

async function auditOperator (slug) {
  DIST = join(ROOT, 'dist', slug)

  const files = await walk(DIST)
  const htmlFiles = files.filter((f) => f.endsWith('.html'))

  /** Every URL the build actually produced, in the form links will reference it. */
  const served = new Set()
  for (const file of files) {
    const rel = '/' + relative(DIST, file).split('\\').join('/')
    served.add(rel)
    if (rel.endsWith('/index.html')) served.add(rel.slice(0, -'index.html'.length))
  }

  // Reset per operator: two independent sites may legitimately share a title, and one site's
  // link graph says nothing about another's.
  const titles = new Map()
  const descriptions = new Map()
  const bannerPages = new Set()
  let totalLinks = 0
  let ribbons = 0
  let banners = 0
  let soldOuts = 0
  let noindexPages = 0
  let eventNodes = 0

  /**
   * The staleness banner, matched by its own title.
   *
   * The footer's accuracy note explains that stale pages carry a banner, so a looser match for the
   * phrase alone flags every page on the site.
   */
  const STALE_BANNER = /Some details on this page are past their review date/

  /**
   * The sold-out banner, matched by its own title for the same reason. A page carrying it must not
   * also publish an offer or the ticket box: both would tell a reader to buy what the operator has
   * said cannot be bought.
   */
  const SOLD_OUT_BANNER = /Every \d{4} date is sold out/
  const EVENT_PAGE = /^\/events\/[^/]+\/$/

  /** Sections whose leaf pages make dated claims and therefore owe the reader a provenance strip. */
  const DATED_SECTIONS = ['/events/', '/when-to-go/', '/holidays/', '/prices/', '/closures/']

  /** Entities inflate a length check five-fold — measure what a search engine would render. */
  const decode = (s) => String(s)
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')

  const pick = (html, re) => { const m = html.match(re); return m ? decode(m[1]) : null }

  for (const file of htmlFiles) {
    const html = await readFile(file, 'utf8')
    const page = '/' + relative(DIST, file).split('\\').join('/').replace(/index\.html$/, '')
    const isUtility = page === '/404.html' || page === '/offline/'
    if (/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html)) noindexPages++

    /* -- head -- */
    const title = pick(html, /<title>([^<]*)<\/title>/)
    if (!title) fail(page, 'no <title>')
    else {
      if (title.length > 75) note(page, `title is ${title.length} chars — likely truncated in results`)
      if (!isUtility) {
        if (titles.has(title)) fail(page, `duplicate <title> — also used by ${titles.get(title)}`)
        else titles.set(title, page)
      }
    }

    const description = pick(html, /<meta name="description" content="([^"]*)"/)
    if (!description) fail(page, 'no meta description')
    else if (!isUtility) {
      if (description.length < 70) note(page, `meta description is short (${description.length} chars)`)
      if (description.length > 170) note(page, `meta description is long (${description.length} chars)`)
      if (descriptions.has(description)) fail(page, `duplicate meta description — also used by ${descriptions.get(description)}`)
      else descriptions.set(description, page)
    }

    if (!/<link rel="canonical"/.test(html)) fail(page, 'no canonical link')

    /* -- headings -- */
    const h1s = html.match(/<h1[\s>]/g) || []
    if (h1s.length === 0) fail(page, 'no <h1>')
    if (h1s.length > 1) fail(page, `${h1s.length} <h1> elements — there must be exactly one`)

    /* -- structured data -- */
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
    if (!ld) fail(page, 'no JSON-LD block')
    else {
      try {
        const parsed = JSON.parse(ld[1].replace(/\\u003c/g, '<'))
        const graph = parsed['@graph'] || [parsed]
        if (!isUtility && !graph.some((n) => n['@type'] === 'BreadcrumbList') && page !== '/') {
          note(page, 'no BreadcrumbList in the JSON-LD graph')
        }
        for (const node of graph) {
          if (![].concat(node['@type'] || []).includes('Event')) continue
          eventNodes++
          // An Event without a startDate is either ignored or filled in with a guess. We would rather
          // publish no node at all — see src/lib/seasonal-schema.mjs.
          if (!node.startDate) fail(page, 'Event JSON-LD with no startDate — it should have fallen back to Article')
          if (node.offers && STALE_BANNER.test(html)) {
            fail(page, 'stale page still publishes an offers block')
          }
          if (node.offers && SOLD_OUT_BANNER.test(html)) {
            fail(page, 'sold-out edition still publishes an offers block')
          }
        }
      } catch (e) {
        fail(page, `JSON-LD does not parse — ${e.message}`)
      }
    }

    /* -- the freshness contract -- */
    const isDated = DATED_SECTIONS.some((s) => page.startsWith(s)) && page.split('/').length > 3
    const hasRibbon = /class="freshness /.test(html)
    const hasBanner = STALE_BANNER.test(html)
    if (isDated && !hasRibbon) fail(page, 'dated page with no freshness ribbon')
    if (hasRibbon) ribbons++
    if (hasBanner) {
      banners++
      bannerPages.add(page)
      // Both come from one staleness() call, so a disagreement means something is rendering the
      // banner from authored data rather than from the build month.
      if (!/freshness--danger|freshness--stale/.test(html)) {
        fail(page, 'staleness banner without a stale ribbon — the two are computed together and must agree')
      }
    }
    if (SOLD_OUT_BANNER.test(html)) {
      soldOuts++
      if (EVENT_PAGE.test(page) && /<aside class="affiliate">/.test(html)) {
        fail(page, 'sold-out event page still renders the ticket box')
      }
    }

    /* -- legal -- */
    if (!/not affiliated with/i.test(html)) fail(page, 'missing the unaffiliated disclaimer')

    /*
     * The FTC disclosure has to sit with the link, and today it does — affiliateBox() emits both or
     * neither, so there is no path through the templates that separates them. That is a property of
     * one component rather than of the output, which is exactly the kind of guarantee that survives
     * until someone hand-rolls a second affiliate link and nothing notices. This notices.
     */
    if (/rel="sponsored/.test(html) && !/affiliate__disclosure/.test(html)) {
      fail(page, 'sponsored link with no affiliate disclosure block')
    }

    /* -- leaked placeholders -- */
    if (/\bTODO\b|\bTBD\b|Lorem ipsum|\[object Object\]|undefined<\/|>NaN</.test(html)) {
      fail(page, 'contains placeholder or undefined output')
    }
    if (/<p>…<\/p>|>…</.test(html)) note(page, 'contains a bare ellipsis — possible unfilled field')

    /* -- images -- */
    for (const img of html.match(/<img\b[^>]*>/g) || []) {
      if (!/\balt=/.test(img)) fail(page, 'an <img> has no alt attribute')
    }

    /* -- internal links -- */
    for (const m of html.matchAll(/\bhref="(\/[^"#?]*)(?:[#?][^"]*)?"/g)) {
      const href = m[1]
      totalLinks++
      if (href.startsWith('/assets/')) {
        if (!served.has(href)) fail(page, `asset link 404: ${href}`)
        continue
      }
      if (!served.has(href) && !served.has(href.endsWith('/') ? href : href + '/')) {
        fail(page, `internal link 404: ${href}`)
      }
    }
  }

  /* -- required files -- */
  for (const required of ['/sitemap.xml', '/robots.txt', '/llms.txt', '/manifest.webmanifest', '/sw.js', '/search-index.json', '/404.html', '/_headers', '/_redirects']) {
    if (!served.has(required)) fail('build', `missing required output ${required}`)
  }

  /* -- map PNG freshness --
     The PNG plates are rasterised by a separate script rather than by the build, which keeps the site
     dependency-free but means they can silently fall behind the geometry or styling they came from.

     Compared by content hash, not by mtime. Timestamps reported drift that was not there: git does
     not preserve mtimes, so on any fresh clone — every CI run — the plates looked older than their
     sources and all six warned on plates that were byte-for-byte correct. The geometry path was
     wrong as well (data/parks/<slug> rather than data/<operator>/parks/<slug>), so the geometry
     side of that comparison never resolved and only the stylesheet was ever consulted. Hashing the
     built SVG covers geometry and styling together, because the SVG is rendered from both. */
  {
    const stamp = join(DIST, 'assets', 'img', 'maps', 'GENERATED.json')
    const recorded = existsSync(stamp) ? (JSON.parse(await readFile(stamp, 'utf8')).sources || null) : null
    for (const svg of files.filter((f) => f.includes('/maps/') && f.endsWith('.svg'))) {
      const slug = svg.split('/').pop().replace('-map.svg', '')
      const png = join(DIST, 'assets', 'img', 'maps', `${slug}-map.png`)
      if (!existsSync(png)) { note('maps', `${slug} has no PNG plate — run \`npm run maps:png\``); continue }
      if (!recorded) { note('maps', 'GENERATED.json records no source hashes — run `npm run maps:png`'); break }
      const current = createHash('sha256').update(await readFile(svg, 'utf8'), 'utf8').digest('hex').slice(0, 16)
      if (recorded[slug] !== current) {
        note('maps', `${slug} PNG was rendered from different geometry or styling — run \`npm run maps:png\``)
      }
    }
  }

  /* -- sitemap sanity -- */
  if (served.has('/sitemap.xml')) {
    const sitemap = await readFile(join(DIST, 'sitemap.xml'), 'utf8')
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    for (const loc of locs) {
      const path = new URL(loc).pathname
      if (!served.has(path)) fail('sitemap.xml', `lists a URL that was not built: ${path}`)
    }
    /*
     * Every page that is not noindex belongs in the sitemap, and nothing else does. Counting the
     * noindex pages rather than assuming two of them (404 and offline) keeps this honest as dated
     * editions come and go — it was that assumption, plus a slack of two, that let thirteen
     * noindexed event editions sit in the sitemap without the audit saying a word.
     */
    const indexable = htmlFiles.length - noindexPages
    if (locs.length !== indexable) {
      note('sitemap.xml', `${locs.length} URLs but ${indexable} indexable pages (${htmlFiles.length} built, ${noindexPages} noindex) — check the exclusions`)
    }
  }


  let bytes = 0
  for (const file of files) bytes += (await stat(file)).size

  // A stale page keeps its place in the index but loses its crawl priority; if banners exist and no
  // entry was demoted, the two halves of that rule have come apart.
  const sitemapXml = await readFile(join(DIST, 'sitemap.xml'), 'utf8')
  const entries = [...sitemapXml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)]
  const demoted = entries.filter(([, , rest]) => /<priority>0\.3<\/priority>/.test(rest)).length
  if (banners && !demoted) fail('sitemap.xml', `${banners} page(s) carry a staleness banner but none were demoted in the sitemap`)
  // … and the rule is per page. An edition carries its own freshness block and its own banner, so
  // it has to be demoted on its own account: a stale edition at 0.6 above its demoted pattern page
  // is the crawler being told the expired half of a topic is the half to prefer.
  const priorityOf = new Map(entries.map(([, loc, rest]) => [new URL(loc).pathname, (rest.match(/<priority>([\d.]+)<\/priority>/) || [])[1] || '']))
  for (const page of bannerPages) {
    if (priorityOf.has(page) && priorityOf.get(page) !== '0.3') fail('sitemap.xml', `${page} carries a staleness banner but is listed at priority ${priorityOf.get(page)}`)
  }

  console.log(`
    ${slug} — ${htmlFiles.length} pages · ${totalLinks} internal links · ${(bytes / 1024 / 1024).toFixed(2)} MB
    ${ribbons} freshness ribbons · ${banners} staleness banner${banners === 1 ? '' : 's'}${soldOuts ? ` · ${soldOuts} sold-out banner${soldOuts === 1 ? '' : 's'}` : ''} · ${demoted} sitemap demotion${demoted === 1 ? '' : 's'} · ${eventNodes} Event JSON-LD node${eventNodes === 1 ? '' : 's'}`)

}

/* -- run -- */
for (const slug of TARGETS) await auditOperator(slug)

if (notes.length) {
  console.log(`\n  ${notes.length} note${notes.length === 1 ? '' : 's'}:`)
  for (const n of notes.slice(0, 40)) console.log(`    · ${n}`)
  if (notes.length > 40) console.log(`    … and ${notes.length - 40} more`)
}

if (problems.length) {
  console.error(`\n  ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n`)
  const shown = problems.slice(0, 80)
  for (const p of shown) console.error(`    ✗ ${p}`)
  if (problems.length > shown.length) console.error(`    … and ${problems.length - shown.length} more`)
  console.error('')
  process.exit(1)
}

console.log(`\n  No problems found across ${TARGETS.length} site${TARGETS.length === 1 ? '' : 's'}.\n`)
