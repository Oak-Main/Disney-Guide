/**
 * Zero-dependency Node compiler for CITABLE Markdown mirrors, compact <4 KB llms.txt,
 * and _aeo_kv/kv_upload.json during `npm run build` (including Cloudflare Pages deploys
 * where Python/BeautifulSoup is not installed).
 *
 * Uses a single-pass HTML state-machine tokenizer and single-pass entity decoder (no
 * regex HTML stripping or multi-pass entity unescaping) for CodeQL safety and linear time.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'

const MAX_LLMS_BYTES = 4096
const UTM_RE = /[?&]utm_[a-z0-9_]+=/i
const SKIP_TAGS = new Set(['script', 'style', 'template', 'noscript', 'svg', 'form', 'nav', 'footer', 'button'])
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

/** Single-pass HTML entity decoder — never double-unescapes nested entities. */
function decodeEntities (text) {
  return String(text || '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (full, dec, hex, name) => {
    if (dec) return String.fromCodePoint(Number(dec))
    if (hex) return String.fromCodePoint(parseInt(hex, 16))
    const key = String(name || '').toLowerCase()
    return Object.hasOwn(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : full
  })
}

function normalizeWs (text) {
  return decodeEntities(text).replace(/\s+/g, ' ').trim()
}

function escapeTableCell (text) {
  return normalizeWs(text).replace(/\\/g, '\\\\').replace(/\|/g, '\\|')
}

function mdRelFromRoute (route) {
  if (!route || route === '/') return 'index.md'
  return `${route.replace(/^\/+|\/+$/g, '')}.md`
}

function slugFromRoute (route) {
  if (!route || route === '/') return 'index'
  return route.replace(/^\/+|\/+$/g, '').replace(/\//g, '-')
}

/** Parse HTML attributes from the raw substring inside `<tag ...>`. */
function parseAttrs (raw) {
  const attrs = {}
  const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  for (const m of raw.matchAll(re)) {
    const key = m[1].toLowerCase()
    const val = m[2] ?? m[3] ?? m[4] ?? ''
    attrs[key] = decodeEntities(val)
  }
  return attrs
}

/** Linear-time DOM tree builder (no regex tag sanitization). */
function parseHtmlTree (htmlText) {
  const root = { tag: '#root', attrs: {}, children: [] }
  const stack = [root]
  const src = String(htmlText || '')
  let i = 0
  const len = src.length

  while (i < len) {
    const lt = src.indexOf('<', i)
    if (lt < 0) {
      if (i < len) stack[stack.length - 1].children.push({ text: src.slice(i) })
      break
    }
    if (lt > i) {
      stack[stack.length - 1].children.push({ text: src.slice(i, lt) })
    }
    if (src.startsWith('<!--', lt)) {
      const endComment = src.indexOf('-->', lt + 4)
      i = endComment < 0 ? len : endComment + 3
      continue
    }
    if (src.startsWith('<!', lt) || src.startsWith('<?', lt)) {
      const gt = src.indexOf('>', lt + 2)
      i = gt < 0 ? len : gt + 1
      continue
    }
    // Scan to closing `>` respecting quoted attribute values.
    let gt = lt + 1
    let quote = ''
    while (gt < len) {
      const ch = src[gt]
      if (quote) {
        if (ch === quote) quote = ''
      } else if (ch === '"' || ch === "'") {
        quote = ch
      } else if (ch === '>') {
        break
      }
      gt++
    }
    if (gt >= len) break
    const inner = src.slice(lt + 1, gt).trim()
    i = gt + 1
    if (!inner) continue

    if (inner[0] === '/') {
      const closeName = inner.slice(1).trim().split(/\s+/)[0].toLowerCase()
      for (let k = stack.length - 1; k >= 1; k--) {
        if (stack[k].tag === closeName) {
          stack.length = k
          break
        }
      }
      continue
    }

    const selfClosing = inner.endsWith('/')
    const cleanedInner = selfClosing ? inner.slice(0, -1).trim() : inner
    const sp = cleanedInner.search(/\s/)
    const tag = (sp < 0 ? cleanedInner : cleanedInner.slice(0, sp)).toLowerCase()
    const attrStr = sp < 0 ? '' : cleanedInner.slice(sp + 1)
    const node = { tag, attrs: parseAttrs(attrStr), children: [] }
    stack[stack.length - 1].children.push(node)

    if (tag === 'script' || tag === 'style') {
      const closeToken = `</${tag}`
      const lower = src.toLowerCase()
      const closeIdx = lower.indexOf(closeToken, i)
      if (closeIdx >= 0) {
        const closeGt = src.indexOf('>', closeIdx + closeToken.length)
        i = closeGt < 0 ? len : closeGt + 1
      } else {
        i = len
      }
      continue
    }

    if (!selfClosing && !VOID_TAGS.has(tag)) {
      stack.push(node)
    }
  }
  return root
}

function findFirst (node, predicate) {
  if (!node || !node.children) return null
  for (const child of node.children) {
    if (child.tag && predicate(child)) return child
    const nested = findFirst(child, predicate)
    if (nested) return nested
  }
  return null
}

function findAll (node, predicate, out = []) {
  if (!node || !node.children) return out
  for (const child of node.children) {
    if (child.tag) {
      if (predicate(child)) out.push(child)
      findAll(child, predicate, out)
    }
  }
  return out
}

function nodeText (node) {
  if (!node) return ''
  if (typeof node.text === 'string') return node.text
  if (SKIP_TAGS.has(node.tag)) return ''
  if (Object.hasOwn(node.attrs || {}, 'hidden') || node.attrs?.['aria-hidden'] === 'true') return ''
  return (node.children || []).map(nodeText).join(' ')
}

function renderTableNode (tableNode) {
  const lines = []
  const caption = findFirst(tableNode, (n) => n.tag === 'caption')
  if (caption) {
    const capTxt = normalizeWs(nodeText(caption))
    if (capTxt) lines.push(`**${capTxt}**`, '')
  }
  const rows = findAll(tableNode, (n) => n.tag === 'tr')
    .map((tr) =>
      (tr.children || [])
        .filter((c) => c.tag === 'th' || c.tag === 'td')
        .map((c) => escapeTableCell(nodeText(c)))
    )
    .filter((r) => r.length)
  if (!rows.length) return lines
  const width = Math.max(...rows.map((r) => r.length))
  const padded = rows.map((r) => r.concat(Array(width - r.length).fill('')))
  lines.push(`| ${padded[0].join(' | ')} |`)
  lines.push(`| ${Array(width).fill('---').join(' | ')} |`)
  for (const row of padded.slice(1)) lines.push(`| ${row.join(' | ')} |`)
  lines.push('')
  return lines
}

function extractArticleMarkdown (htmlText, canonicalUrl, route, fallbackTitle) {
  const tree = parseHtmlTree(htmlText)
  const h1Node = findFirst(tree, (n) => n.tag === 'h1')
  const titleNode = h1Node || findFirst(tree, (n) => n.tag === 'title')
  const title = titleNode ? normalizeWs(nodeText(titleNode)) : fallbackTitle

  const descMeta = findFirst(tree, (n) => n.tag === 'meta' && (n.attrs.name || '').toLowerCase() === 'description')
  const description = descMeta ? normalizeWs(descMeta.attrs.content || '') : ''

  const mainNode = findFirst(tree, (n) => n.tag === 'main') || tree
  const articleNode = findFirst(mainNode, (n) => n.tag === 'article') || mainNode
  const articleId = articleNode.attrs?.id || slugFromRoute(route)

  const fullText = normalizeWs(nodeText(articleNode))
  const updatedMatch = fullText.match(/Last updated:\s*(\d{4}-\d{2}-\d{2})/i)
  const lastUpdated = updatedMatch ? updatedMatch[1] : '2026-12-14'

  const lines = []
  function walk (node) {
    if (!node || !node.tag) return
    if (SKIP_TAGS.has(node.tag)) return
    if (Object.hasOwn(node.attrs || {}, 'hidden') || node.attrs?.['aria-hidden'] === 'true') return

    if (node.tag === 'h1' || node.tag === 'h2' || node.tag === 'h3' || node.tag === 'h4') {
      const level = Number(node.tag[1])
      const txt = normalizeWs(nodeText(node))
      if (txt) lines.push(`${'#'.repeat(level)} ${txt}`, '')
      return
    }
    if (node.tag === 'p') {
      const txt = normalizeWs(nodeText(node))
      if (txt) lines.push(txt, '')
      return
    }
    if (node.tag === 'ul' || node.tag === 'ol') {
      let idx = 0
      for (const li of (node.children || []).filter((c) => c.tag === 'li')) {
        idx++
        const prefix = node.tag === 'ol' ? `${idx}.` : '-'
        const txt = normalizeWs(nodeText(li))
        const linkNode = findFirst(li, (a) => a.tag === 'a' && typeof a.attrs.href === 'string' && a.attrs.href.startsWith('https://'))
        if (txt) {
          const href = linkNode?.attrs?.href
          lines.push(href && !txt.includes(href) ? `${prefix} ${txt} (${href})` : `${prefix} ${txt}`)
        }
      }
      lines.push('')
      return
    }
    if (node.tag === 'table') {
      lines.push(...renderTableNode(node))
      return
    }
    if (node.tag === 'aside') {
      const label = normalizeWs(node.attrs['aria-label'] || 'Key Facts')
      lines.push(`### ${label}`, '')
      for (const child of node.children || []) walk(child)
      return
    }
    for (const child of node.children || []) walk(child)
  }
  walk(articleNode)

  const bodyMd = lines.join('\n').trim() || `# ${title}\n\n${fullText}`
  const sha256 = createHash('sha256').update(bodyMd, 'utf8').digest('hex')
  const fm = [
    '---',
    `title: ${JSON.stringify(title)}`,
    `canonical_url: ${JSON.stringify(canonicalUrl)}`,
    `route: ${JSON.stringify(route)}`,
    `article_id: ${JSON.stringify(articleId)}`,
    `last_updated: ${JSON.stringify(lastUpdated)}`,
    `content_sha256: ${JSON.stringify(sha256)}`,
    ...(description ? [`description: ${JSON.stringify(description)}`] : []),
    '---',
    '',
  ]
  const markdown = `${fm.join('\n')}${bodyMd}\n`
  return { markdown, meta: { title, description, route, canonicalUrl, lastUpdated, sha256 } }
}

function buildCompactLlmsTxt (config, pagesMeta, origin) {
  const name = config.name || new URL(origin).hostname
  const description = config.description || 'Verified public calculators and reference guides.'
  const lines = [`# ${name}`, '', `> ${description}`, '', '## Canonical Markdown Mirrors', '']
  for (const meta of pagesMeta) {
    const mdRel = mdRelFromRoute(meta.route)
    const desc = meta.description ? ` — ${meta.description}` : ''
    lines.push(`- [${meta.title}](${origin}/${mdRel})${desc}`)
  }
  let text = `${lines.join('\n').trim()}\n`
  if (UTM_RE.test(text)) throw new Error('llms.txt must not contain UTM tracking parameters')
  if (Buffer.byteLength(text, 'utf8') >= MAX_LLMS_BYTES) {
    const compact = [`# ${name}`, '', `> ${description.slice(0, 200)}`, '', '## Canonical Markdown Mirrors', '']
    for (const meta of pagesMeta) {
      const mdRel = mdRelFromRoute(meta.route)
      compact.push(`- [${meta.title.slice(0, 80)}](${origin}/${mdRel})`)
    }
    text = `${compact.join('\n').trim()}\n`
    if (Buffer.byteLength(text, 'utf8') >= MAX_LLMS_BYTES) {
      throw new Error(`llms.txt exceeds ${MAX_LLMS_BYTES} bytes (${Buffer.byteLength(text, 'utf8')} bytes)`)
    }
  }
  return text
}

/** Compile static public *.md mirrors, <4 KB llms.txt, and _aeo_kv/kv_upload.json into dist/<operator>/. */
export async function emitAeoMirrors (rootDir, distDir, operatorSlug) {
  const configPath = join(rootDir, `aeo.config.${operatorSlug}.json`)
  if (!existsSync(configPath)) return null

  const config = JSON.parse(await readFile(configPath, 'utf8'))
  const origin = String(config.origin || '').replace(/\/+$/, '')
  const host = new URL(origin).hostname.toLowerCase()
  const kvDir = join(distDir, '_aeo_kv')
  await mkdir(kvDir, { recursive: true })

  const kvEntries = []
  const seenKeys = new Set()
  const pagesMeta = []
  const addKv = (key, value) => {
    if (seenKeys.has(key)) return
    seenKeys.add(key)
    kvEntries.push({ key, value })
  }

  for (const page of config.pages || []) {
    const htmlFile = join(distDir, page.file)
    if (!existsSync(htmlFile)) continue
    const htmlText = await readFile(htmlFile, 'utf8')
    const route = page.path || '/'
    const canonicalUrl = `${origin}${route}`
    const { markdown, meta } = extractArticleMarkdown(htmlText, canonicalUrl, route, page.title || route)
    if (UTM_RE.test(markdown)) throw new Error(`Compiled Markdown for ${route} contains UTM parameters`)

    const mdRel = mdRelFromRoute(route)
    const outPub = join(distDir, mdRel)
    const outKv = join(kvDir, mdRel)
    await mkdir(dirname(outPub), { recursive: true })
    await mkdir(dirname(outKv), { recursive: true })
    await writeFile(outPub, markdown, 'utf8')
    await writeFile(outKv, markdown, 'utf8')

    addKv(`${host}/${mdRel}`, markdown)
    addKv(`${host}/aeo/${slugFromRoute(route)}.md`, markdown)
    pagesMeta.push(meta)
  }

  const llmsTxt = buildCompactLlmsTxt(config, pagesMeta, origin)
  await writeFile(join(distDir, 'llms.txt'), llmsTxt, 'utf8')
  await writeFile(join(kvDir, 'llms.txt'), llmsTxt, 'utf8')
  addKv(`${host}/llms.txt`, llmsTxt)

  await writeFile(join(kvDir, 'kv_upload.json'), `${JSON.stringify(kvEntries, null, 2)}\n`, 'utf8')
  return { pages: pagesMeta.length, kvEntries: kvEntries.length, llmsBytes: Buffer.byteLength(llmsTxt, 'utf8') }
}
