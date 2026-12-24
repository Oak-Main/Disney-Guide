import { html, raw, escapeHtml, truncate, plain } from '../lib/html.mjs'
import * as S from '../lib/schema.mjs'
import { urls } from '../lib/data.mjs'
import { hasPalette, hasChrome, palettePaper, isHollywoodEdition } from '../lib/palette.mjs'
import { BUILD_MONTH } from '../lib/staleness.mjs'
import { ga4AsksFirst, ga4LoaderId } from '../lib/ga4.mjs'

// CSS/JS URLs are cached as immutable: increment this when publishing changed assets.
export const ASSET_VERSION = '34'
const v = (path, version = ASSET_VERSION) => `${path}?v=${version}`

export function scriptUrl (site, path) {
  if (path === '/assets/js/live-park-data.js') return v(path, '34.waits')
  return v(path, site.scriptVersions?.[path] || (path === '/assets/js/app.js' ? '33.search2' : ASSET_VERSION))
}

const TITLE_MAX = 66

/**
 * Last resort for the one part of the title that is not optional.
 *
 * `composeTitle` drops the tail and then the brand suffix, but `page.title` itself has no floor —
 * so "For the First Time in Forever: A Frozen Sing-Along Celebration (Hollywood Studios)" shipped
 * at 82 characters and got cut by the search engine instead, mid-word and past the park.
 *
 * A trailing parenthetical is the park and it is the part that must survive: it is the whole
 * reason the title carries it (see park.mjs — Space Mountain exists at both resorts). So the
 * subtitle goes first, which is usually the right edit anyway — Expedition Everest is the name,
 * "Legend of the Forbidden Mountain" is decoration — and only then does the name get trimmed.
 */
export function fitTitle (title, max = TITLE_MAX) {
  if (title.length <= max) return title

  const qualifier = (title.match(/ \([^()]*\)$/) || [''])[0]
  const name = qualifier ? title.slice(0, -qualifier.length) : title
  const budget = max - qualifier.length

  const subtitle = name.search(/(: | [-–—~] )/)
  if (subtitle > 0 && subtitle <= budget) return name.slice(0, subtitle) + qualifier
  if (name.length <= budget) return name + qualifier

  const cut = name.slice(0, budget - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[,:;–—-]$/, '')}…${qualifier}`
}

/**
 * Compose the <title> to fit.
 *
 * Attraction names run from "Dumbo" to "Under the Sea ~ Journey of the Little Mermaid", so a fixed
 * template either wastes the pixel budget or blows past it. `page.title` is the part that must
 * always survive; `page.titleTail` is the keyword descriptor and the brand suffix is the least
 * important — each is appended only while it still fits inside roughly what Google renders.
 *
 * `page.titleMax` lets a page type state its own ceiling. Park, land, ride and restaurant pages
 * pass 60; every other page type keeps the default, so their titles are composed exactly as before.
 */
function composeTitle (site, page) {
  const max = page.titleMax || TITLE_MAX
  let out = fitTitle(page.title || site.brand.name, max)
  const tailMax = Math.min(60, max)
  if (page.titleTail && (out + page.titleTail).length <= tailMax) out += page.titleTail
  const suffix = ` | ${site.meta.defaultTitleSuffix}`
  if ((out + suffix).length <= max) out += suffix
  return out
}

function metaTags (site, page) {
  const title = composeTitle(site, page)
  const description = truncate(page.description || site.meta.defaultDescription, 300)
  const canonical = `${site.brand.origin}${page.url}`
  return html`
    <title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${canonical}">
    <meta name="robots" content="index, follow, max-image-preview:large">
    <meta property="og:type" content="${page.ogType || 'website'}">
    <meta property="og:title" content="${page.title || site.brand.name}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:site_name" content="${site.brand.name}">
    <meta property="og:locale" content="en_US">
    ${site.socialImage ? html`
    <meta property="og:image" content="${site.socialImage}">
    <meta property="og:image:width" content="1280">
    <meta property="og:image:height" content="672">
    <meta name="twitter:image" content="${site.socialImage}">
    <meta name="twitter:card" content="summary_large_image">` : html`
    <meta name="twitter:card" content="summary">`}
    ${site.meta.twitterSite ? html`<meta name="twitter:site" content="${site.meta.twitterSite}">` : ''}
    ${page.noindex ? html`<meta name="robots" content="noindex,follow">` : ''}
    ${site.hasPodcast ? html`<link rel="alternate" type="application/rss+xml" title="${site.podcast.title || site.brand.name}" href="${site.brand.origin}/podcast.xml">` : ''}
  `
}

function siteHeader (site, page) {
  return html`
    <header class="site-header" data-pagefind-ignore data-nav${hasChrome(site) ? raw(` data-chrome="${site.brand.chrome}"`) : ''}>
      <div class="shell site-header__inner">
        <a class="brandmark" href="/">
          <span class="brandmark__mark" aria-hidden="true">${site.brand.logoMark}</span>
          <span class="brandmark__text">
            <span class="brandmark__name">${site.brand.name}</span>
            <span class="brandmark__tag">Independent &amp; unofficial</span>
          </span>
        </a>

        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">
          <span class="nav-toggle__bars" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="visually-hidden">Menu</span>
        </button>

        <nav class="primary-nav" id="primary-nav" aria-label="Primary">
          <ul>
            ${site.nav.primary.map((item) => html`
              <li><a href="${item.href}"${raw(page.url.startsWith(item.href) && item.href !== '/' ? ' aria-current="true"' : '')}>${item.label}</a></li>
            `)}
          </ul>
        </nav>

        <div class="header-actions">
          <button class="icon-button" type="button" data-search-open aria-label="Search the site">
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="9" cy="9" r="6"/><path d="M13.5 13.5 18 18"/></svg>
          </button>

        </div>
      </div>
    </header>
  `
}

function searchDialog (site) {
  return html`
    <div class="search-overlay" data-pagefind-ignore data-search-overlay hidden>
      <div class="search-panel" role="dialog" aria-modal="true" aria-label="Search ${site.brand.name}">
        <div class="search-panel__field">
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="9" cy="9" r="6"/><path d="M13.5 13.5 18 18"/></svg>
          <input type="search" data-search-input placeholder="Search rides, restaurants, snacks, guides…" autocomplete="off" spellcheck="false" aria-label="Search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="site-search-results">
          <button type="button" class="search-panel__close" data-search-close aria-label="Close search">Esc</button>
        </div>
        <div class="search-panel__results" id="site-search-results" data-search-results role="listbox" aria-label="Search results" aria-live="polite">
          <p class="search-panel__hint">Start typing — every ride, restaurant, snack, and guide on the site is searchable.</p>
        </div>
      </div>
    </div>
  `
}

function siteFooter (site) {
  // Derives from BUILD_MONTH so the two can never disagree — a hardcoded year silently goes
  // wrong on January 1 while the staleness contract still reads current.
  const year = Number(BUILD_MONTH.slice(0, 4))
  return html`
    <footer class="site-footer" data-pagefind-ignore>
      <div class="shell">
        <div class="site-footer__grid">
          <div class="site-footer__brand">
            <a class="brandmark brandmark--footer" href="/">
              <span class="brandmark__mark" aria-hidden="true">${site.brand.logoMark}</span>
              <span class="brandmark__name">${site.brand.name}</span>
            </a>
            <p class="site-footer__tagline">${site.brand.tagline}</p>
            <p class="site-footer__note">${site.legal.accuracyNote}</p>
          </div>
          ${site.nav.footer.filter((column) => !site.brand.networkLinksOnAboutOnly || column !== networkLinksColumn(site)).map((column) => html`
            <nav class="site-footer__col" aria-label="${column.heading}">
              <h2>${column.heading}</h2>
              <ul>
                ${column.links.map((link) => html`<li><a href="${link.href}">${link.label}</a></li>`)}
              </ul>
              ${column.heading === 'Our park-guide network' ? html`<p class="site-footer__network-note">Independent editorial sites with separate datasets and zero park sponsorship.</p>` : ''}
            </nav>
          `)}
        </div>
        <div class="site-footer__legal">
          <p class="disclaimer">${site.legal.disclaimer}</p>
          <p class="copyright"><span class="footer-ferris" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1"><circle cx="10" cy="10" r="8"/><circle cx="10" cy="10" r="1.5" fill="currentColor"/><path d="M10 2v16M2 10h16M4.3 4.3l11.4 11.4M15.7 4.3L4.3 15.7" stroke-width=".5"/></svg></span> © ${year} ${site.legal.copyrightHolder}. Independent editorial. <a href="${urls.editorial()}">How we work</a> · <a href="${urls.affiliate()}">Affiliate disclosure</a> · <a href="${urls.privacy()}">Privacy</a></p>
        </div>
      </div>
    </footer>
  `
}

/** Keep authored network labels and links in one source of truth. */
export function networkLinksColumn (site) {
  return site.nav.footer.find((column) => column.heading === 'Our park-guide network')
}

/**
 * @param {object} opts
 * @param {object} opts.site      site.json
 * @param {object} opts.page      { url, title, description, ogType?, noindex?, bodyClass? }
 * @param {import('../lib/html.mjs').Raw} opts.body
 * @param {Array}  [opts.schema]  JSON-LD nodes to merge into the graph
 * @param {string[]} [opts.scripts] extra deferred script srcs
 */
export function renderPage ({ site, page, body, schema = [], scripts = [] }) {
  const graph = [
    S.organization(site),
    S.website(site),
    S.webPage(site, {
      url: page.url,
      title: page.title || site.brand.name,
      description: page.description || site.meta.defaultDescription,
      trail: page.trail,
      modified: page.modified,
    }),
    page.trail && page.trail.length > 1 ? S.breadcrumbs(site, page.trail) : null,
    ...schema,
  ].filter(Boolean)

  const jsonLd = S.serialize(graph)
  // Keep rider details out of URLs if the local save handler fails to load.
  const localFormPolicy = site.operator === 'disney' && page.url === urls.myRiders()
    ? html`<meta http-equiv="Content-Security-Policy" content="form-action 'none'">\n`
    : ''

  return '<!doctype html>\n' + html`<html lang="en"${isHollywoodEdition(site) ? raw(' class="hrg-edition"') : ''}>
<head>
<meta charset="utf-8">
${localFormPolicy}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${palettePaper(site) || '#100f0c'}">
<meta name="color-scheme" content="dark">
${metaTags(site, page)}${site.brand?.motif === 'studio-call-sheet' && site.brand.font?.format === 'woff2' ? html`<link rel="preload" href="${site.brand.font.file}" as="font" type="font/woff2" crossorigin>` : ''}
<link rel="stylesheet" href="${v('/assets/css/main.css')}">
${(hasPalette(site) || hasChrome(site)) ? html`<link rel="stylesheet" href="${v('/assets/css/operator.css', site.brand.assetVersion || ASSET_VERSION)}">` : ''}
<link rel="stylesheet" href="${v('/assets/css/print.css')}" media="print">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/icon-180.png">
<link rel="sitemap" type="application/xml" href="/sitemap.xml">
<script type="application/ld+json">${raw(jsonLd)}</script>
${ga4LoaderId(site) ? html`<!-- ga4:start --><script async src="${v('/ga4.js', ga4AsksFirst(site) ? site.brand.assetVersion || ASSET_VERSION : ASSET_VERSION)}"></script>${ga4AsksFirst(site) ? '' : html`<script async src="https://www.googletagmanager.com/gtag/js?id=${ga4LoaderId(site)}"></script>`}<!-- ga4:end -->` : ''}
</head>
<body class="${page.bodyClass || ''}">
<a class="skip-link" href="#main">Skip to content</a>
${siteHeader(site, page)}
<main id="main" tabindex="-1"${raw(page.noindex || /^\/(?:404\.html|offline\/|privacy\/|terms\/|affiliate-disclosure\/|editorial-policy\/|contact\/|about\/)$/.test(page.url) ? ' data-pagefind-ignore' : ' data-pagefind-body')}>
${body}
</main>
${siteFooter(site)}
${searchDialog(site)}
<script defer src="${scriptUrl(site, '/assets/js/app.js')}"></script>
${scripts.map((src) => html`<script defer src="${scriptUrl(site, src)}"></script>`)}
${site.analytics && site.analytics.enabled && site.analytics.token ? html`
<script id="analytics-config" type="application/json" data-token="${site.analytics.token}">{ "provider": "${site.analytics.provider || 'cloudflare-web-analytics'}" }</script>
<script defer src="${scriptUrl(site, '/assets/js/analytics.js')}"></script>` : ''}
</body>
</html>
`.toString()
}

export { escapeHtml, plain }
