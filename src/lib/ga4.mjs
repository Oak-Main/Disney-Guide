/**
 * Google Analytics 4, delivered in-page and under the site's own Content-Security-Policy.
 *
 * Each operator's `site.analytics` names up to two kinds of measurement ID:
 *
 *   gtagId         — the site's own GA4 property. Optional: an operator without one ships the
 *                    roll-up alone.
 *   gtagRollupIds  — the cross-site roll-up stream(s) the site reports into as well.
 *
 * The layout emits exactly one gtag.js loader (the per-site ID when there is one, else the first
 * roll-up) and a same-origin bootstrap, /ga4.js, that configures every ID. The bootstrap is a file
 * rather than an inline <script> because the CSP carries no 'unsafe-inline', no nonce, and no hash
 * for scripts — an inline `gtag('config', …)` is refused, and GA4 then records nothing.
 *
 * The per-site ID lives here in the page, not in Cloudflare Zaraz: Zaraz GA4 tools on these zones
 * fire but GA4 recorded zero sessions from them, while in-page tags record normally.
 */

const MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/

/** Every ID the site configures, per-site first, de-duplicated. Empty means no GA4 at all. */
export function ga4Ids (site) {
  const a = (site && site.analytics) || {}
  const ids = [...new Set([a.gtagId, ...(a.gtagRollupIds || [])].filter(Boolean))]
  // The IDs are written into a script file, so anything but a measurement ID is refused outright.
  for (const id of ids) {
    if (!MEASUREMENT_ID.test(id)) throw new Error(`site.analytics: "${id}" is not a GA4 measurement ID`)
  }
  return ids
}

/** The single ID the gtag.js loader is requested with, or null when the site has none. */
export function ga4LoaderId (site) {
  return ga4Ids(site)[0] || null
}

/**
 * True when the site asks visitors in Europe before Google Analytics loads
 * (`site.analytics.consent: "europe"`). Such a site ships no gtag.js loader in its markup: /ga4.js
 * adds the loader itself, once the visit is known to be elsewhere or the visitor has said yes.
 */
export function ga4AsksFirst (site) {
  const mode = site && site.analytics && site.analytics.consent
  if (mode == null) return false
  // A typo must not quietly turn the question off.
  if (mode !== 'europe') throw new Error(`site.analytics.consent: "${mode}" is not a known mode`)
  return ga4Ids(site).length > 0
}

/** EU members, their outermost regions with codes of their own, the rest of the EEA, the UK and Switzerland. */
export const ASK_FIRST_COUNTRIES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV',
  'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'AX', 'GF', 'GP', 'MF', 'MQ', 'RE', 'YT',
  'IS', 'LI', 'NO', 'GB', 'CH',
]

/** localStorage key holding "granted" or "denied". Named on the privacy page. */
export const GA4_CHOICE_KEY = 'rrg-ga-choice'

/** Runs in the browser. Serialized into /ga4.js, so it may use only its arguments and globals. */
function askFirst (ids, countries, KEY) {
  var loaded = false

  function gtag () { window.dataLayer.push(arguments) }

  function saved () {
    try { return localStorage.getItem(KEY) } catch (e) { return null }
  }

  function load () {
    ids.forEach(function (id) { window['ga-disable-' + id] = false })
    if (loaded) return
    loaded = true
    window.dataLayer = window.dataLayer || []
    gtag('js', new Date())
    ids.forEach(function (id) { gtag('config', id) })
    var s = document.createElement('script')
    s.async = true
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ids[0]
    document.head.appendChild(s)
  }

  function stop () {
    ids.forEach(function (id) { window['ga-disable-' + id] = true })
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim()
      if (!/^_ga(_|$)/.test(name)) return
      var gone = name + '=; Max-Age=0; path=/'
      document.cookie = gone
      document.cookie = gone + '; domain=.' + location.hostname.replace(/^www\./, '')
    })
  }

  function decide (value) {
    try { localStorage.setItem(KEY, value) } catch (e) { /* storage blocked: the answer holds for this page */ }
    if (value === 'granted') load()
    else stop()
  }

  function ready (fn) {
    if (document.readyState !== 'loading') fn()
    else document.addEventListener('DOMContentLoaded', fn)
  }

  function ask (returnTo) {
    if (document.querySelector('.consent-bar')) return
    var bar = document.createElement('div')
    bar.className = 'consent-bar'
    bar.setAttribute('role', 'region')
    bar.setAttribute('aria-label', 'Analytics choice')
    bar.innerHTML =
      '<p>May we use Google Analytics to count visits? It sets cookies in this browser. The site works the same either way. <a href="/privacy/#consent">Privacy details</a></p>' +
      '<span class="consent-bar__actions">' +
        '<button type="button" class="btn btn--ghost btn--small" data-ga-choice="denied">No thanks</button>' +
        '<button type="button" class="btn btn--ghost btn--small" data-ga-choice="granted">Allow</button>' +
      '</span>'
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ga-choice]')
      if (!b) return
      decide(b.getAttribute('data-ga-choice'))
      bar.remove()
      if (returnTo) returnTo.focus()
    })
    document.body.appendChild(bar)
    if (returnTo) bar.querySelector('button').focus()
  }

  // The privacy page offers the choice to everyone, wherever they are.
  ready(function () {
    var heading = location.pathname === '/privacy/' && document.getElementById('consent')
    if (!heading) return
    var p = document.createElement('p')
    p.innerHTML = '<button type="button" class="btn btn--ghost btn--small">Change my Google Analytics choice</button>'
    p.firstChild.addEventListener('click', function () { ask(p.firstChild) })
    heading.insertAdjacentElement('afterend', p)
  })

  var choice = saved()
  if (choice === 'granted') return load()
  if (choice === 'denied') return stop()

  // Cloudflare answers this path itself, on every host it serves. No answer means ask.
  fetch('/cdn-cgi/trace', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.text() : '' })
    .catch(function () { return '' })
    .then(function (text) {
      if (saved()) return
      var m = /^loc=([A-Z]{2})$/m.exec(text)
      if (m && m[1] !== 'XX' && countries.indexOf(m[1]) === -1) load()
      else ready(function () { ask() })
    })
}

/** Contents of /ga4.js, or null when the site has no GA4 ID. */
export function ga4Bootstrap (site) {
  const ids = ga4Ids(site)
  if (!ids.length) return null
  if (ga4AsksFirst(site)) {
    return [
      '/* Generated by src/build.mjs from site.analytics — see src/lib/ga4.mjs. */',
      `(${askFirst})(${JSON.stringify(ids)}, ${JSON.stringify(ASK_FIRST_COUNTRIES)}, ${JSON.stringify(GA4_CHOICE_KEY)});`,
      '',
    ].join('\n')
  }
  return [
    '/* Generated by src/build.mjs from site.analytics — see src/lib/ga4.mjs. */',
    'window.dataLayer = window.dataLayer || [];',
    'function gtag() { window.dataLayer.push(arguments); }',
    'gtag("js", new Date());',
    ...ids.map((id) => `gtag("config", ${JSON.stringify(id)});`),
    '',
  ].join('\n')
}
