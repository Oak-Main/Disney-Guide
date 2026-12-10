# Pagefind rollout guide

Pagefind indexes the static HTML produced by each site’s build. It serves the index and browser runtime from that site’s own origin. The search control fits the existing header slot, and the browser fetches the search runtime when the input receives focus.

## Add search to a culinary site

1. Confirm the production build command, published directory, framework, and current header search slot. Build a clean checkout and verify that primary recipe content is in the emitted HTML. Prerender eligible recipe routes if the framework currently renders them only in the browser.
2. Copy [`SiteSearch.jsx`](portable-search/SiteSearch.jsx) and [`search.mjs`](portable-search/search.mjs) next to each other. For Astro, also copy [`SiteSearch.astro`](portable-search/SiteSearch.astro) and use the site’s React integration. Both adapters use the destination’s existing search classes. Mount the component in the existing search slot and map the trigger and overlay classes to that slot’s styles. Reserve the existing trigger dimensions and ensure the `[hidden]` state hides the overlay.
3. Add `data-pagefind-body` to the authored recipe or guide content. Include the title, ingredient names, cooking method, substitutions, and serving notes when those details already exist in the article. Use `data-pagefind-ignore` on navigation, the footer, legal and affiliate disclosures, signup forms, recommendations, ad containers, and repeated UI such as print and unit controls. Leave noindex, private, error, and offline pages without a `data-pagefind-body` region. Check that localized pages have the correct HTML `lang`.
4. Add an exact Pagefind version to the lockfile and run it after generating HTML. Use `npm install --save-dev --save-exact pagefind@1.6.0` where the host installs dev dependencies. Use `npm install --save-exact pagefind@1.6.0` where the host’s production build omits dev dependencies, as Ride Ready Guide does. Preserve any existing `postbuild` steps.

```json
{
  "scripts": {
    "build": "astro build",
    "postbuild": "npx --no-install pagefind --site dist"
  }
}
```

For React, keep the project’s existing static or prerender build command. Set `--site` to the actual publish directory, such as `dist` or `out`. If the host runs `astro build` directly, use `npm run build` or explicitly run Pagefind afterward. For a shared repository, index each site’s output subtree individually. Empty or replace old generated files before indexing so the published directory contains one matching set of runtime and index files.

```jsx
import SiteSearch from './SiteSearch.jsx'

<SiteSearch label="Search recipes" placeholder="Search recipes" />
```

```astro
---
import SiteSearch from './SiteSearch.astro'
---
<SiteSearch label="Search recipes" placeholder="Search recipes" />
```

The default mount expects `/pagefind/pagefind.js` on the same origin. For a subpath deployment, adapt the runtime path and check the worker path and result URLs before release. On sites with a compatible legacy index, pass `legacyIndexPath="/search-index.json"` to enable fallback. Its JSON shape is `{ "items": [{ "u": "/recipe/", "t": "Title", "k": "keywords", "c": "Optional summary" }] }`. Sites can omit the prop. An empty Pagefind result then displays the no-match state.

## Hosting and performance

- Serve `pagefind/` as part of the same immutable deployment as the HTML. Verify the generated module, worker, entry manifest, WASM, index chunks and result fragments over HTTP. Avoid adding these files to a service worker’s install-time pre-cache. Keep Pagefind’s unversioned entry and runtime revalidatable so a returning browser can load the current matching assets.
- With a restrictive Content Security Policy, give only `/pagefind/pagefind-worker.js` a policy that permits `'wasm-unsafe-eval'` in `script-src`. Keep the existing document policy intact. On Cloudflare Pages, add the exact worker rule after the catch-all and use `! Content-Security-Policy` before supplying the replacement policy. Check the actual preview response for a single effective worker CSP. Pages Functions need to set their own response headers on routes they intercept. See the [Cloudflare Pages headers documentation](https://developers.cloudflare.com/pages/configuration/headers/) and [Pagefind search API](https://pagefind.app/docs/api/).
- Record the size of the complete `pagefind/` directory separately from the first-search transfer. The rollout’s transfer limit is 300,000 bytes from first focus through the first results, including search runtime and any fallback. The component uses the API directly, so generated stock UI, component UI, modular UI, and highlight files may be removed if the site serves none of them. Keep every language runtime referenced by `pagefind-entry.json`. Measure fragment grouping carefully because it can reduce disk size while increasing bytes fetched per result.
- Capture initial navigation, first focus, and first results in a clean browser. An untouched page should make zero search-asset requests. Test a body-only phrase, a broad term, a no-match query, and fallback with the runtime interrupted. Record Lighthouse LCP, Total Blocking Time, and CLS for the same routes and use a browser trace for interactions. Lighthouse’s navigation mode does not measure field INP.

## Verify the preview and production release

1. Save the baseline commit and the host’s known-good production deployment for the site. Compare the same home, category, and recipe routes before and after at mobile and desktop widths. Verify layout outside the search slot, canonical links, robots, sitemap, JSON-LD, affiliate disclosure, and links.
2. On the standalone preview, query one phrase that appears in a recipe body and is absent from the title and fallback index. Confirm a Pagefind result links to the correct recipe. Check that a phrase unique to a different site returns zero matches and that sampled result URLs resolve on the preview origin. Verify noindex pages are absent.
3. Verify open, input focus, arrow keys, Enter, Escape, focus return, Tab, empty results, rapid typing, and network failure. Test with Pagefind assets blocked and a cached fallback when one is configured. Check at least one returning-browser navigation for stale assets.
4. Release one culinary domain at a time after the preview passes and confirm the same behavior on the signed-out production domain. If the release fails, restore the recorded known-good deployment and verify it on the custom domain. See [Cloudflare Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/).

## Culinary rollout candidates

`consomee.com`, `hongkitchen.org`, `abuelascocina.app`, `eat-the-taco.com`, `cookbrazil.org`, `norcook.app`, `colombiabyfire.com`, `silkandrice.com`, `sashimee.net`, `kbbqguide.com`, and `tasteofmedina.com`.

## Disney-Guide canary

| Domain | Publish directory | Pagefind body coverage |
| --- | --- | --- |
| `ridereadyguide.com` | `dist/disney` | Full eligible main content, including attractions and guides |
| `hollywoodrideguide.com` | `dist/universal` | Full eligible main content, including attractions and guides |
| `coasterready.com` | `dist/coasterguide` | Full eligible main content, including attractions and guides |

The first search can fall back to a compressed title index. Later searches and older browsers can use the full legacy title and keyword index. The [Disney-Guide budget script](scripts/pagefind-transfer.mjs) reserves room for the compressed titles, the search module, the worker, and response headers. The generated worker checks the remaining allowance before fetching index chunks and result fragments. The first query can load up to eight result fragments, and later queries can load more.

```bash
npm ci
npm run check
npx playwright-core install chromium
node scripts/verify-search.mjs
```
