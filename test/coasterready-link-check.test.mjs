/**
 * Tests for the CoasterReady link and sitemap checks.
 *
 * The checks exist to fail a build, so the thing worth testing is that they *can* fail. A
 * check that has never been observed red is indistinguishable from a check that always passes,
 * so every detector here is run against a fixture built to break exactly one thing, and the
 * expected count is asserted.
 *
 * The fixture is a miniature built site: a handful of HTML pages, an asset or two, a
 * `_redirects` file and a sitemap. It is written to a temporary directory and removed afterwards.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseRedirects, matchRedirect } from '../scripts/coasterready-crawl.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const LINK_CHECK = join(ROOT, 'scripts', 'check-coasterready-links.mjs')
const SITEMAP_CHECK = join(ROOT, 'scripts', 'check-coasterready-sitemap.mjs')

/** Run one of the check CLIs against a fixture directory and collect its result. */
function run (script, distDir) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, '--dist', distDir], { cwd: ROOT })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => { stdout += d })
    child.stderr.on('data', (d) => { stderr += d })
    child.on('close', (code) => resolve({ code, stdout, stderr }))
  })
}

/** A page with the head fields the checks read. `images` holds full `<img>` markup. */
function page ({ title, description, canonical, links = [], images = [], robots = 'index, follow' }) {
  return [
    '<!doctype html><html lang="en"><head>',
    `<title>${title}</title>`,
    description === null ? '' : `<meta name="description" content="${description}">`,
    canonical ? `<link rel="canonical" href="${canonical}">` : '',
    robots ? `<meta name="robots" content="${robots}">` : '',
    '</head><body>',
    ...links.map((href) => `<a href="${href}">link</a>`),
    ...images,
    '</body></html>',
  ].join('\n')
}

/**
 * Write a fixture site.
 *
 * `pages` maps a URL path to its HTML; `sitemap` is the list of paths the sitemap claims;
 * `redirects` is the `_redirects` body. Assets the pages reference are written too, so a
 * fixture only breaks the thing it means to break.
 */
async function writeFixture (dir, { pages, sitemap = [], redirects = '', assets = [] }) {
  for (const [url, html] of Object.entries(pages)) {
    const file = url === '/' ? join(dir, 'index.html') : join(dir, url.replace(/^\//, ''), 'index.html')
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, html, 'utf8')
  }
  for (const asset of assets) {
    const file = join(dir, asset.replace(/^\//, ''))
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, 'fixture asset', 'utf8')
  }
  const locs = sitemap.map((p) => `  <url><loc>https://coasterready.com${p}</loc></url>`).join('\n')
  await writeFile(join(dir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs}\n</urlset>\n`, 'utf8')
  if (redirects) await writeFile(join(dir, '_redirects'), redirects, 'utf8')
}

/**
 * A fixture that trips every detector the link and sitemap checks own, and nothing else.
 *
 *   /            links to a missing URL, to a redirected URL and to /beta/, and carries an
 *                image with no dimensions
 *   /alpha/      clean, and links to /delta/ so that page is reachable
 *   /beta/       duplicate title, no meta description, off-page canonical, unsized image
 *   /gamma/      an orphan — no page links to it
 *   /delta/      reachable, but absent from the sitemap
 *   /missing/    claimed by the sitemap, never built
 */
async function brokenFixture (t) {
  const dir = await mkdtemp(join(tmpdir(), 'coasterready-check-'))
  t.after(() => rm(dir, { recursive: true, force: true }))

  await writeFixture(dir, {
    pages: {
      '/': page({
        title: 'Fixture home',
        description: 'The home page of the broken link-check fixture.',
        canonical: 'https://coasterready.com/',
        links: ['/alpha/', '/beta/', '/legacy/', '/nowhere/'],
        images: ['<img src="/assets/img/hero.jpg" alt="x">'],
      }),
      '/alpha/': page({
        title: 'Alpha page',
        description: 'A page with a description of its own.',
        canonical: 'https://coasterready.com/alpha/',
        links: ['/', '/delta/'],
      }),
      '/beta/': page({
        title: 'Alpha page',
        description: null,
        canonical: 'https://coasterready.com/alpha/',
        images: ['<img src="/assets/img/beta.jpg" alt="x">'],
      }),
      '/gamma/': page({
        title: 'Gamma page',
        description: 'A description shared with another page.',
        canonical: 'https://coasterready.com/gamma/',
      }),
      '/delta/': page({
        title: 'Delta page',
        description: 'A description shared with another page.',
        canonical: 'https://coasterready.com/delta/',
      }),
    },
    sitemap: ['/', '/alpha/', '/beta/', '/gamma/', '/missing/'],
    redirects: '# Legacy paths\n/legacy/  /alpha/  301\n',
    assets: ['/assets/img/hero.jpg', '/assets/img/beta.jpg'],
  })
  return dir
}

/** A fixture with none of the defects. */
async function cleanFixture (t) {
  const dir = await mkdtemp(join(tmpdir(), 'coasterready-check-'))
  t.after(() => rm(dir, { recursive: true, force: true }))

  await writeFixture(dir, {
    pages: {
      '/': page({
        title: 'Fixture home',
        description: 'The home page of the clean link-check fixture.',
        canonical: 'https://coasterready.com/',
        links: ['/alpha/'],
        images: ['<img src="/assets/img/hero.jpg" alt="x" width="1920" height="1080">'],
      }),
      '/alpha/': page({
        title: 'Alpha page',
        description: 'A page with a description of its own.',
        canonical: 'https://coasterready.com/alpha/',
        links: ['/'],
        images: ['<img src="/assets/img/hero.jpg" alt="x" width="1920" height="1080">'],
      }),
    },
    sitemap: ['/', '/alpha/'],
    redirects: '# Legacy paths\n/legacy/  /alpha/  301\n',
    assets: ['/assets/img/hero.jpg'],
  })
  return dir
}

/** Pull one count out of the report table the CLIs print. */
function count (stdout, label) {
  const line = stdout.split('\n').find((l) => l.includes(label))
  assert.ok(line, `no line for "${label}" in:\n${stdout}`)
  const value = line.trim().split(/\s{2,}/).pop()
  return Number(value)
}

test('the link check fails a fixture carrying every defect it looks for', async (t) => {
  const dir = await brokenFixture(t)
  const { code, stdout } = await run(LINK_CHECK, dir)

  assert.equal(code, 1, 'the link check must fail on the broken fixture')
  assert.equal(count(stdout, 'broken internal links'), 1)
  assert.equal(count(stdout, 'links to redirected URLs'), 1)
  assert.equal(count(stdout, 'orphan pages'), 1)
  assert.equal(count(stdout, 'canonical pointing off-page'), 1)
  assert.equal(count(stdout, 'images without width/height'), 2)
  assert.equal(count(stdout, 'missing titles'), 0)
  assert.equal(count(stdout, 'duplicate titles'), 1)
  assert.equal(count(stdout, 'missing meta descriptions'), 1)
  assert.equal(count(stdout, 'duplicate meta descriptions'), 1)

  // The specific offenders, so a detector cannot pass by counting the wrong thing.
  assert.match(stdout, /\/nowhere\//)
  assert.match(stdout, /\/legacy\//)
  assert.match(stdout, /\/gamma\//)
  assert.match(stdout, /\/beta\/ → \/alpha\//)
})

test('the sitemap check fails a fixture with a dead entry and an unlisted page', async (t) => {
  const dir = await brokenFixture(t)
  const { code, stdout } = await run(SITEMAP_CHECK, dir)

  assert.equal(code, 1, 'the sitemap check must fail on the broken fixture')
  assert.equal(count(stdout, 'sitemap URLs that 404'), 1)
  assert.equal(count(stdout, 'pages missing from the sitemap'), 1)
  assert.equal(count(stdout, 'duplicate sitemap URLs'), 0)

  assert.match(stdout, /\/missing\//)
  assert.match(stdout, /\/delta\//)
})

test('both checks pass a fixture with none of the defects', async (t) => {
  const dir = await cleanFixture(t)

  const links = await run(LINK_CHECK, dir)
  assert.equal(links.code, 0, `link check should pass:\n${links.stdout}\n${links.stderr}`)
  assert.equal(count(links.stdout, 'broken internal links'), 0)
  assert.equal(count(links.stdout, 'orphan pages'), 0)
  assert.equal(count(links.stdout, 'images without width/height'), 0)

  const sitemap = await run(SITEMAP_CHECK, dir)
  assert.equal(sitemap.code, 0, `sitemap check should pass:\n${sitemap.stdout}\n${sitemap.stderr}`)
  assert.equal(count(sitemap.stdout, 'sitemap URLs that 404'), 0)
  assert.equal(count(sitemap.stdout, 'pages missing from the sitemap'), 0)
})

test('a page with no robots meta tag is treated as indexable', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'coasterready-check-'))
  t.after(() => rm(dir, { recursive: true, force: true }))

  await writeFixture(dir, {
    pages: {
      '/': page({
        title: 'Home',
        description: 'A home page for the robots test fixture.',
        canonical: 'https://coasterready.com/',
        robots: null,
      }),
    },
    sitemap: [],
  })

  const { code, stdout } = await run(SITEMAP_CHECK, dir)
  assert.equal(code, 1)
  assert.equal(count(stdout, 'pages missing from the sitemap'), 1)
})

test('a noindex page is expected to be absent from the sitemap', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'coasterready-check-'))
  t.after(() => rm(dir, { recursive: true, force: true }))

  await writeFixture(dir, {
    pages: {
      '/': page({
        title: 'Home',
        description: 'A home page for the noindex test fixture.',
        canonical: 'https://coasterready.com/',
      }),
      '/private/': page({
        title: 'Private',
        description: 'A page that asks not to be indexed.',
        canonical: 'https://coasterready.com/private/',
        robots: 'noindex,follow',
      }),
    },
    sitemap: ['/'],
  })

  const { code, stdout } = await run(SITEMAP_CHECK, dir)
  assert.equal(code, 0, `sitemap check should pass:\n${stdout}`)
})

test('redirect rules are matched exactly, and a wildcard does not match its bare prefix', () => {
  const rules = parseRedirects([
    '# Legacy paths',
    '/legacy  /alpha/  301',
    '/park/*  /resort/park/:splat  301',
    '',
  ].join('\n'))

  assert.equal(rules.length, 2)
  assert.equal(matchRedirect(rules, '/legacy').to, '/alpha/')
  assert.equal(matchRedirect(rules, '/legacy/'), null, 'a rule matches the path exactly as written')
  assert.equal(matchRedirect(rules, '/park/rides/').to, '/resort/park/:splat')
  assert.equal(matchRedirect(rules, '/park/').to, '/resort/park/:splat', 'the wildcard matches an empty remainder')
  assert.equal(matchRedirect(rules, '/park'), null, 'a wildcard rule does not match its bare prefix')
  assert.equal(matchRedirect(rules, '/nowhere/'), null)
})
