/**
 * Crawler for CoasterReady's built output.
 *
 * The link and sitemap checks both need the same four facts about a built site: which URLs
 * actually exist, which internal links each page emits, what each page declares as its
 * canonical, and what the sitemap claims. Collecting those once here means the two checks
 * cannot disagree about what the site looks like.
 *
 * Scope: this module knows about one operator — `coasterguide`, which builds coasterready.com.
 * It is deliberately operator-scoped. The repository's `scripts/audit.mjs` already covers every
 * operator, and this module exists for the checks that audit does not perform (redirect targets,
 * orphan pages, off-page canonicals, image dimensions, sitemap membership in both directions).
 * Editing the shared audit to add those checks would change the audit's behaviour for the Disney
 * and Universal sites as well, which is a repo-level decision rather than a CoasterReady one.
 *
 * Run through the two CLIs:
 *   node scripts/check-coasterready-links.mjs
 *   node scripts/check-coasterready-sitemap.mjs
 */

import { readdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative, dirname, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

export const OPERATOR = 'coasterguide'
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** The operator's own output directory. */
export function defaultDistDir () {
  return join(ROOT, 'dist', OPERATOR)
}

/**
 * Resolve the output directory from argv.
 *
 * `--dist <path>` points the check at a different build — a fixture directory in the unit
 * tests, or a build of another operator when the same checks are extended. Everything else on
 * the command line is ignored so the CLIs can be dropped into a CI step unchanged.
 */
export function distDirFromArgs (argv = process.argv.slice(2)) {
  const i = argv.indexOf('--dist')
  if (i !== -1 && argv[i + 1]) {
    const given = argv[i + 1]
    return isAbsolute(given) ? given : join(process.cwd(), given)
  }
  return defaultDistDir()
}

/* ------------------------------------------------------------------ *
 * Redirects
 * ------------------------------------------------------------------ */

/**
 * Parse a Cloudflare Pages `_redirects` file.
 *
 * Each line is `from  to  status`. A `from` ending in `/*` is a wildcard rule matching
 * everything below that prefix; anything else is an exact path.
 *
 * The file is the host's own rule table, so it — not a copy kept in the checker — is the
 * authority on which URLs are redirected. A link that points at one of these paths costs a
 * round trip and hides the real destination from a crawler.
 */
export function parseRedirects (text) {
  const rules = []
  for (const line of String(text).split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const parts = trimmed.split(/\s+/)
    if (parts.length < 2) continue
    const [from, to, status] = parts
    const wildcard = from.endsWith('/*')
    rules.push({
      from,
      to,
      status: status || '301',
      wildcard,
      prefix: wildcard ? from.slice(0, -2) : null,
    })
  }
  return rules
}

/**
 * Find the redirect rule that catches a path, if any.
 *
 * A rule matches the path exactly as the host's rule table writes it. The build emits both
 * the bare and the trailing-slash form of every exact rule, so an exact match is enough and
 * a rule is never treated as catching a path it does not name.
 *
 * A wildcard rule matches the prefix followed by a slash and anything after it — including
 * the prefix with an empty remainder, which is how `/foo/*` treats `/foo/`. It does not match
 * its own bare prefix; the build writes a second, exact rule for that form.
 */
export function matchRedirect (rules, path) {
  for (const rule of rules) {
    if (rule.wildcard) {
      if (path === rule.prefix + '/' || path.startsWith(rule.prefix + '/')) return rule
      continue
    }
    if (path === rule.from) return rule
  }
  return null
}

/* ------------------------------------------------------------------ *
 * HTML parsing
 * ------------------------------------------------------------------ */

const decodeEntities = (s) => String(s)
  .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'")

/** The URL path a built file is served at. */
export function urlForFile (distDir, file) {
  const rel = relative(distDir, file).split('\\').join('/')
  if (rel === 'index.html') return '/'
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length)
  return '/' + rel
}

/** Strip the query and fragment from a link target. */
export function pathOf (href) {
  if (!href) return ''
  try {
    if (/^https?:\/\//i.test(href)) return new URL(href).pathname
  } catch { return '' }
  return href.split('#')[0].split('?')[0]
}

/**
 * Read one built HTML page.
 *
 * Only the facts the checks need are extracted. This is not an HTML parser — it reads the
 * output the build itself wrote, which has a known shape (double-quoted attributes, no
 * attribute values containing `>`), and the alternative would be a dependency the site does
 * not otherwise have.
 */
export function parsePage (distDir, file, html) {
  const url = urlForFile(distDir, file)

  const titleMatch = html.match(/<title>([^<]*)<\/title>/)
  const descMatch = html.match(/<meta[^>]*\bname="description"[^>]*\bcontent="([^"]*)"/)
  const canonicalMatch = html.match(/<link[^>]*\brel="canonical"[^>]*\bhref="([^"]*)"/)
  /*
   * A page can carry more than one robots meta tag: the layout emits the default
   * `index, follow` and a page-level override emits `noindex,follow` underneath it. Reading
   * only the first would call every noindex page indexable, which puts the utility pages
   * into the sitemap and hides the real membership failures. Any tag saying noindex wins.
   */
  const robotsValues = [...html.matchAll(/<meta[^>]*\bname="robots"[^>]*\bcontent="([^"]*)"/g)].map((m) => m[1])

  const links = []
  for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) links.push(m[1])

  const images = []
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0]
    const missing = []
    if (!/\bwidth="/.test(tag)) missing.push('width')
    if (!/\bheight="/.test(tag)) missing.push('height')
    const src = (tag.match(/\bsrc="([^"]*)"/) || [])[1] || null
    images.push({ tag, src, missing })
  }

  return {
    url,
    file,
    html,
    title: titleMatch ? decodeEntities(titleMatch[1]).trim() : null,
    description: descMatch ? decodeEntities(descMatch[1]).trim() : null,
    canonical: canonicalMatch ? canonicalMatch[1] : null,
    noindex: robotsValues.some((v) => /noindex/i.test(v)),
    utility: url === '/404.html' || url === '/offline/',
    links,
    images,
  }
}

/* ------------------------------------------------------------------ *
 * Crawl
 * ------------------------------------------------------------------ */

async function walk (dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await walk(path, out)
    else out.push(path)
  }
  return out
}

/**
 * Crawl a built operator directory.
 *
 * Returns the served URL set, every HTML page, the redirect rules the host will apply, and
 * the parsed sitemap.
 */
export async function crawlSite (distDir = defaultDistDir()) {
  if (!existsSync(distDir)) {
    throw new Error(`No build found at ${distDir}. Run: node src/build.mjs ${OPERATOR}`)
  }

  const files = await walk(distDir)

  /** Every URL the build actually produced, in the form links will reference it. */
  const served = new Set()
  for (const file of files) {
    const rel = '/' + relative(distDir, file).split('\\').join('/')
    served.add(rel)
    if (rel.endsWith('/index.html')) served.add(rel.slice(0, -'index.html'.length))
  }

  const htmlFiles = files.filter((f) => f.endsWith('.html'))
  const pages = []
  for (const file of htmlFiles) {
    pages.push(parsePage(distDir, file, await readFile(file, 'utf8')))
  }
  pages.sort((a, b) => a.url.localeCompare(b.url))

  const redirectsPath = join(distDir, '_redirects')
  const redirects = existsSync(redirectsPath)
    ? parseRedirects(await readFile(redirectsPath, 'utf8'))
    : []

  const sitemapPath = join(distDir, 'sitemap.xml')
  const sitemap = existsSync(sitemapPath) ? await readFile(sitemapPath, 'utf8') : ''
  const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])

  return { distDir, files, served, pages, redirects, sitemap, sitemapUrls }
}

/* ------------------------------------------------------------------ *
 * Shared reporting
 * ------------------------------------------------------------------ */

/**
 * Print an issue-count table and the offending entries.
 *
 * Every issue type is printed even when its count is zero, so a green run says "0 of these"
 * rather than staying silent about what was checked.
 */
export function report (title, counts, offenders) {
  console.log(`\n  ${title}`)
  const width = Math.max(...Object.keys(counts).map((k) => k.length))
  for (const [label, count] of Object.entries(counts)) {
    console.log(`    ${label.padEnd(width)}  ${count}`)
  }
  const listed = Object.entries(offenders).filter(([, list]) => list.length)
  if (listed.length) {
    console.log('')
    for (const [label, list] of listed) {
      console.log(`    ${label}:`)
      for (const item of list) console.log(`      · ${item}`)
      if (list.length > 60) console.log(`      … and ${list.length - 60} more`)
    }
  }
}
