import { readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

export const FIRST_SEARCH_BYTES = 300_000
const HEADER_ALLOWANCE = 15_000

async function fileSizes(root, directory = root) {
  const sizes = {}
  const entries = (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) Object.assign(sizes, await fileSizes(root, path))
    else if (entry.isFile()) sizes[relative(root, path).split(sep).join('/')] = (await stat(path)).size
  }
  return sizes
}

export async function addTransferBudget(site, bundle) {
  const legacy = await readFile(join(site, 'search-index.json'))
  // Older browsers use the plain legacy index without starting Pagefind.
  if (legacy.length + HEADER_ALLOWANCE > FIRST_SEARCH_BYTES) throw new Error('Plain legacy search exceeds the first-search budget')
  const { items } = JSON.parse(legacy)
  const compact = items.map(({ t, u, c }) => ({ t, u, c }))
  const compressed = gzipSync(JSON.stringify({ items: compact }), { level: 9 })
  await writeFile(join(site, 'search-index.json.gz'), compressed)

  const worker = join(bundle, 'pagefind-worker.js')
  const engine = 'pagefind-worker-engine.js'
  const original = await readFile(worker, 'utf8')
  if (!original.includes('pagefind_version="1.6.0"')) throw new Error('Reverify the search worker budget integration for this Pagefind version')
  const sizes = await fileSizes(bundle)
  const fixed = sizes['pagefind.js'] + sizes['pagefind-worker.js'] +
    (await stat(join(site, 'assets/js/search-pagefind.js'))).size + compressed.length + HEADER_ALLOWANCE
  delete sizes['pagefind.js']
  delete sizes['pagefind-worker.js']

  // Pagefind uses a classic same-origin worker. Install its fetch guard before loading
  // the pinned runtime. The manifest contains raw file sizes, an upper bound on encoded bodies.
  const wrapper = `
const sizes = ${JSON.stringify(sizes)};
const base = new URL('.', self.location.href);
let remaining = SEARCH_BUDGET_BYTES;
const fetchPagefind = self.fetch.bind(self);
self.addEventListener('message', ({ data }) => {
  // Only the site's search controller enables normal transfer on subsequent queries.
  if (data?.method === 'search' && data.args?.[1]?.allowAdditionalSearchTransfer === true) remaining = Infinity;
});
self.fetch = (input, options) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, base);
  const path = url.pathname.slice(base.pathname.length);
  const bytes = Object.hasOwn(sizes, path) ? sizes[path] : NaN;
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || !Number.isFinite(bytes) || bytes > remaining) {
    return Promise.reject(new Error('Pagefind asset exceeds the cold-search transfer allowance'));
  }
  remaining -= bytes;
  return fetchPagefind(input, options);
};
importScripts('./${engine}');
`.trimStart()
  const placeholder = 'SEARCH_BUDGET_BYTES'
  const workerBytes = Buffer.byteLength(wrapper.replace(placeholder, '000000'))
  const allowed = FIRST_SEARCH_BYTES - fixed - workerBytes
  const core = Object.entries(sizes).reduce((bytes, [name, size]) => bytes + (name.includes('/') ? 0 : size), 0)
  if (allowed < core + 20_000) throw new Error('Pagefind leaves too little transfer budget for a first query')
  await rename(worker, join(bundle, engine))
  await writeFile(worker, wrapper.replace(placeholder, String(allowed)))
  return { firstSearchByteLimit: FIRST_SEARCH_BYTES, firstSearchAssetAllowance: allowed, gzipLegacyBytes: compressed.length }
}
