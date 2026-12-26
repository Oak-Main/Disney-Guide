import { html, raw, each, inline, paragraphs, escapeHtml, truncate, attrs } from '../lib/html.mjs'
import * as f from '../lib/format.mjs'
import { isHollywoodEdition } from '../lib/palette.mjs'
import { isKnownHeight, isCurrentAttraction, eligibilityPayload } from '../lib/eligibility.mjs'

/* ------------------------------------------------------------------ *
 * Structure
 * ------------------------------------------------------------------ */

export function shell (content, className = '') {
  return html`<div class="shell ${className}">${content}</div>`
}

export function visitNotes (notes = [], { boxed = false } = {}) {
  return notes.map(({ name, note, until, timeZone }) => {
    const expiry = attrs(until ? { 'data-season-until': until, 'data-season-time-zone': timeZone } : {})
    if (boxed) return html`<div${expiry}>${callout({ title: name, body: note })}</div>`
    return html`<p${expiry}><strong>${name}.</strong> ${inline(note)}</p>`
  })
}

export function breadcrumbs (trail) {
  if (!trail || trail.length < 2) return raw('')
  return html`
    <nav class="breadcrumbs" aria-label="Breadcrumb" data-pagefind-ignore>
      <div class="shell">
        <ol>
          ${trail.map((crumb, i) => html`
            <li>${i === trail.length - 1
              ? html`<span aria-current="page">${crumb.label}</span>`
              : html`<a href="${crumb.href}">${crumb.label}</a>`}</li>
          `)}
        </ol>
      </div>
    </nav>
  `
}

/**
 * Page hero. `meta` is an array of {label, value} chips; `actions` an array of {href,label,primary}.
 */
/**
 * The page masthead.
 *
 * `image` is optional and, when supplied, promotes the hero to its photographic form: a full-bleed
 * picture behind a two-layer scrim. `video` uses the same treatment, placing a named poster under a
 * decorative, muted loop so there is always a stable first paint and reduced-motion fallback. The
 * scrim is not decoration — it is what keeps the headline above AA contrast over media whose
 * brightness nobody controls, so it is applied whenever media is present and never applied when it
 * is not.
 *
 * With no image this renders exactly as before, on the gradient. That is the state the site ships in
 * today, and the state it returns to if a photograph or video is ever pulled.
 */
export function hero ({ eyebrow, title, lede, meta, actions, tone = 'default', aside, image, video, afterTitle }) {
  const hasMedia = Boolean(video || image)
  /*
   * An action whose cross-link does not resolve on this operator is dropped rather than rendered.
   * `linkGrid` has always done this; the hero did not, so a link with no href shipped as a button
   * pointing at the current page — an empty href a crawler follows to the page it is already on.
   */
  const renderableActions = (actions || []).filter((a) => a && a.href)
  return html`
    <section class="hero hero--${tone}${hasMedia ? ' hero--photo' : ''}${video ? ' hero--video' : ''}">
      ${video ? html`
        <div class="hero__media" aria-hidden="true">
          <img class="hero__poster" src="${video.poster}" alt="" width="${video.width || 1920}" height="${video.height || 1080}" fetchpriority="high" decoding="async">
          <video class="hero__video" autoplay muted loop playsinline preload="metadata" poster="${video.poster}" tabindex="-1" disablepictureinpicture>
            <source src="${video.src}" type="${video.type || 'video/mp4'}">
          </video>
          <div class="hero__scrim"></div>
        </div>` : image ? html`
        <div class="hero__media" aria-hidden="${image.alt ? 'false' : 'true'}">
          ${photo(image, { className: 'hero__photo', sizes: '100vw', priority: true })}
          <div class="hero__scrim"></div>
        </div>` : ''}
      <div class="shell hero__inner">
        <div class="hero__body">
          ${eyebrow ? html`<p class="hero__eyebrow" data-pagefind-ignore>${eyebrow}</p>` : ''}
          <h1 class="hero__title">${title}</h1>${afterTitle || ''}
          ${lede ? html`<p class="hero__lede">${inline(lede)}</p>` : ''}
          ${meta && meta.length ? html`
            <ul class="hero__meta" data-pagefind-ignore>
              ${meta.filter(Boolean).map((m) => html`
                <li><span class="hero__meta-label">${m.label}</span><span class="hero__meta-value">${m.value}</span></li>
              `)}
            </ul>` : ''}
          ${renderableActions.length ? html`
            <div class="hero__actions" data-pagefind-ignore>
              ${renderableActions.map((a) => html`
                <a class="btn ${a.primary ? 'btn--primary' : 'btn--ghost'}" href="${a.href}">${a.label}</a>
              `)}
            </div>` : ''}
        </div>
        ${aside ? html`<div class="hero__aside">${aside}</div>` : ''}
      </div>
    </section>
  `
}

/**
 * A full-bleed photographic interlude between content bands — the emotional beat of the page.
 * Renders nothing without a resolved photo, so a pulled image degrades to the page it replaced,
 * never to an empty stage. The scrim follows the hero's two-layer discipline: linear where the
 * text sits, radial so the corners hold.
 */
export function photoBand ({ image, kicker, title, lede, href, label }) {
  if (!image) return raw('')
  return html`
    <section class="photo-band">
      <div class="photo-band__media" aria-hidden="${image.alt ? 'false' : 'true'}">
        ${photo(image, { className: 'photo-band__photo', sizes: '100vw' })}
        <div class="photo-band__scrim"></div>
      </div>
      <div class="shell photo-band__inner">
        ${kicker ? html`<p class="photo-band__kicker">${kicker}</p>` : ''}
        <h2 class="photo-band__title">${title}</h2>
        ${lede ? html`<p class="photo-band__lede">${inline(lede)}</p>` : ''}
        ${href && label ? html`<p class="photo-band__actions"><a class="btn btn--primary" href="${href}">${label}</a></p>` : ''}
      </div>
    </section>
  `
}

export function section ({ id, title, kicker, intro, children, tone = '', wide = false, hide }) {
  return html`
    <section class="band ${tone ? `band--${tone}` : ''}"${id ? raw(` id="${escapeHtml(id)}"`) : raw('')}${hide === 'checklist' ? raw(' data-checklist-hide') : raw('')}>
      <div class="shell ${wide ? 'shell--wide' : ''}">
        ${title ? html`
          <header class="band__head">
            ${kicker ? html`<p class="kicker">${kicker}</p>` : ''}
            <h2>${title}</h2>
            ${intro ? html`<p class="band__intro">${inline(intro)}</p>` : ''}
          </header>` : ''}
        ${children}
      </div>
    </section>
  `
}

export function prose (paras, className = '') {
  return html`<div class="prose ${className}">${paragraphs(paras)}</div>`
}

/* ------------------------------------------------------------------ *
 * Small pieces
 * ------------------------------------------------------------------ */

export function pill (label, tone = '') {
  return html`<span class="pill ${tone ? `pill--${tone}` : ''}">${label}</span>`
}

export function heightBadge (inches) {
  if (!isKnownHeight(inches)) return html`<span class="hbadge hbadge--unverified">Height unverified</span>`
  if (inches === 0) return html`<span class="hbadge hbadge--short"><strong>Any height</strong></span>`
  const tone = inches >= 44 ? 'tall' : inches >= 40 ? 'mid' : 'short'
  return html`<span class="hbadge hbadge--${tone}"><strong>${inches}"</strong><span>${Math.round(inches * 2.54)}cm</span></span>`
}

/** Show a height note's "Source: <address> (checked <date>)." ending as a link instead of a bare address. */
export function heightNoteText (note) {
  const match = /^([\s\S]*?)\s*Source: (https:\/\/[^\s)]+) \(checked ([A-Z][a-z]+ \d{1,2}, \d{4})\)\.$/.exec(note || '')
  if (!match) return note
  return html`${match[1]} <a href="${match[2]}" rel="noopener">Official source</a>, checked ${match[3]}.`
}

/** Keep numerical height screening and independent rider rules visible to people and tools. */
export function heightRequirementCell (attraction, { centimetres = false, disclosure = false, folded = false } = {}) {
  const rules = eligibilityPayload(attraction)
  const details = [
    rules.max != null ? `${rules.max}" maximum` : null,
    rules.accompaniedBelow != null ? `Accompaniment required below ${rules.accompaniedBelow}"` : null,
    ...rules.restrictions,
  ].filter(Boolean)
  const detailText = details.map((detail, i) => html`${i ? '; ' : ''}${heightNoteText(detail)}`)
  const label = rules.h == null
    ? 'Unverified'
    : rules.h === 0 ? 'No minimum' : `${rules.h}"${centimetres ? ` · ${Math.round(rules.h * 2.54)}cm` : ''}`
  const fieldAttrs = {
    'data-value': rules.h ?? 'unverified',
    'data-status': rules.s,
    'data-height-max': rules.max,
    'data-accompanied-below': rules.accompaniedBelow,
    'data-restrictions-known': String(rules.restrictionsKnown),
    'data-height-rule-check': rules.heightRuleCheck ? 'true' : null,
    'data-rider-restrictions': rules.restrictions.length ? JSON.stringify(rules.restrictions) : null,
  }
  if (folded) {
    // The number and any limit that changes the answer stay in view; the sourced wording folds under them.
    const limits = [
      rules.max != null ? `${rules.max}" maximum` : null,
      rules.accompaniedBelow != null ? `Accompaniment required below ${rules.accompaniedBelow}"` : null,
      rules.heightRuleCheck ? 'Check the other height rules' : null,
    ].filter(Boolean)
    return html`<div class="height-cell"${attrs(fieldAttrs)}><span class="height-cell__value">${label}</span>${limits.length ? html` <span class="height-cell__limits">${limits.join(' · ')}</span>` : ''}${rules.restrictions.length ? html` <details class="height-cell__more"><summary>Rules and source</summary><p>${rules.restrictions.map((rule, i) => html`${i ? '; ' : ''}${heightNoteText(rule)}`)}</p></details>` : ''}</div>`
  }
  if (disclosure && details.length) {
    return html`<details class="hrg-height-rule"${attrs(fieldAttrs)}><summary>${label}</summary><div class="small muted">${detailText}</div></details>`
  }
  return html`<span${attrs(fieldAttrs)}>${label}${details.length ? html`<span class="small muted"> · ${detailText}</span>` : ''}</span>`
}

/**
 * On Hollywood Ride Guide and Ride Ready Guide the month says when an entry was last gone over, not
 * that every fact in it was rechecked with the operator. What was checked is stated separately.
 */
export function stampsReviews (site) {
  return site.operator === 'universal' || site.operator === 'disney'
}

export function reviewLabel (site) {
  return stampsReviews(site) ? 'Last reviewed' : 'Last verified'
}

export function lastVerified (date, label = 'Last verified') {
  if (!date) return raw('')
  return html`<p class="verified" data-pagefind-ignore><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 8.5 6 12l8-8"/></svg> ${label} ${f.humanDate(date)}</p>`
}

/** Which official documents a ride's facts were read in, and when. Renders nothing without a record. */
export function factSourceNote (sources) {
  if (!sources) return raw('')
  const facts = [
    ['height', 'height'],
    ['inversions', 'inversions'],
    ['access', 'access'],
    ['express', 'Express'],
    ['singleRider', 'single rider'],
  ]
  const byUrl = new Map()
  for (const [key, label] of facts) {
    if (sources[key]) byUrl.set(sources[key], [...(byUrl.get(sources[key]) || []), label])
  }
  const links = [...byUrl].map(([url, labels], i) => html`${i ? '; ' : ''}<a href="${url}" rel="noopener">${labels.join(', ')}</a>`)
  return html`<p class="small muted" data-fact-sources>Checked against Universal’s own pages on ${f.humanDate(sources.checked)}: ${links}.${sources.singleRider ? '' : ' Universal’s website does not say whether this ride has a single rider line.'}</p>`
}

export function callout ({ type = 'note', title, body, children }) {
  const icons = {
    tip: 'M8 1v3M8 12v3M1 8h3M12 8h3M3.5 3.5 5.6 5.6M10.4 10.4l2.1 2.1M12.5 3.5l-2.1 2.1M5.6 10.4 3.5 12.5',
    warning: 'M8 2 1.5 13.5h13L8 2ZM8 6.5v3M8 11.5v.01',
    note: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1ZM8 4.5v.01M8 7v4.5',
    money: 'M8 1v14M11 4.5H6.5a2 2 0 0 0 0 4h3a2 2 0 0 1 0 4H5',
    legal: 'M8 1.5 2 4v4.5c0 3.5 2.4 5.6 6 6.5 3.6-.9 6-3 6-6.5V4L8 1.5Z',
  }
  return html`
    <aside class="callout callout--${type}"${type === 'legal' ? raw(' data-pagefind-ignore') : ''}>
      <svg class="callout__icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="${icons[type] || icons.note}"/></svg>
      <div class="callout__body">
        ${title ? html`<p class="callout__title">${title}</p>` : ''}
        ${body ? html`<p>${inline(body)}</p>` : ''}
        ${children || ''}
      </div>
    </aside>
  `
}

/**
 * Key/value fact panel. `items` = [{label, value, hint}] — values may be Raw.
 */
export function factPanel (items, { title, columns = 2 } = {}) {
  const rows = (items || []).filter((i) => i && i.value != null && i.value !== '')
  if (!rows.length) return raw('')
  return html`
    <div class="facts facts--cols-${columns}">
      ${title ? html`<h3 class="facts__title">${title}</h3>` : ''}
      <dl>
        ${rows.map((item) => html`
          <div class="facts__row">
            <dt>${item.label}</dt>
            <dd>${item.value}${item.hint ? html`<span class="facts__hint">${item.hint}</span>` : ''}</dd>
          </div>
        `)}
      </dl>
    </div>
  `
}

/**
 * A responsive photograph, or nothing at all.
 *
 * Takes a resolved entry from `data.photo`, which is null when the file is not on disk — so every
 * call site can render this unconditionally and get a graceful absence rather than a broken image.
 *
 * Three formats in preference order and three widths, with `width`/`height` always set so the space
 * is reserved before the bytes arrive. Everything is lazy except the one image flagged `priority`,
 * which is the hero: making the largest-contentful element lazy is a measurable own goal.
 *
 * The LQIP is a ~20px base64 blur held behind the real image. It costs a few hundred bytes and buys
 * the difference between a grey rectangle and something that looks intentional on a slow connection
 * — which is the connection this site claims to work on.
 */
export function photo (img, { className = '', sizes = '100vw', priority = false } = {}) {
  if (!img || !img.file) return raw('')
  const widths = img.widths || [640, 1280, 1920]
  const widest = Math.max(...widths)
  const set = (ext) => widths.map((w) => `/assets/img/photos/${img.file}-${w}.${ext} ${w}w`).join(', ')
  const ratio = img.width && img.height ? `${img.width} / ${img.height}` : '16 / 9'

  return html`
    <picture class="photo ${className}"${img.lqip ? raw(` style="--lqip:url('${escapeHtml(img.lqip)}');--photo-ratio:${ratio}"`) : raw(` style="--photo-ratio:${ratio}"`)}>
      <source type="image/avif" srcset="${raw(escapeHtml(set('avif')))}" sizes="${sizes}">
      <source type="image/webp" srcset="${raw(escapeHtml(set('webp')))}" sizes="${sizes}">
      <img
        src="/assets/img/photos/${img.file}-${widest}.jpg"
        alt="${img.alt || ''}"
        width="${img.width || 1920}"
        height="${img.height || 1080}"
        ${raw(priority ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"')}
        ${raw(img.focal ? `style="object-position:${escapeHtml(img.focal)}"` : '')}>
    </picture>
  `
}

/**
 * The proof strip under the hero.
 *
 * Every claim here is one the site already makes and already keeps, which is the only reason it is
 * allowed to sit this prominently. It is typographic rather than a card grid on purpose: four boxes
 * would read as marketing, and the point of this band is that it is not.
 */
export function trustStrip (items) {
  const list = (items || []).filter(Boolean)
  if (!list.length) return raw('')
  return html`
    <section class="band band--tint band--tight trust-strip">
      <div class="shell">
        <ul class="trust-strip__list">
          ${list.map((i) => html`
            <li class="trust-strip__item">
              <span class="trust-strip__icon" aria-hidden="true">${raw(i.icon)}</span>
              <span class="trust-strip__text"><strong>${i.title}</strong> ${inline(i.body)}</span>
            </li>
          `)}
        </ul>
      </div>
    </section>
  `
}

export function statRow (stats) {
  const items = (stats || []).filter(Boolean)
  if (!items.length) return raw('')
  return html`
    <ul class="stat-row">
      ${items.map((s) => html`
        <li><span class="stat-row__value">${s.value}</span><span class="stat-row__label">${s.label}</span></li>
      `)}
    </ul>
  `
}

/** A labelled 1–5 meter. */
export function meter (label, value, max = 5, tone = '') {
  const pct = Math.max(0, Math.min(100, (Number(value) / max) * 100))
  return html`
    <div class="meter ${tone ? `meter--${tone}` : ''}">
      <div class="meter__head"><span>${label}</span><span class="meter__value">${value}<i>/${max}</i></span></div>
      <div class="meter__track" role="img" aria-label="${label}: ${value} out of ${max}">
        <div class="meter__fill" style="width:${pct}%"></div>
      </div>
    </div>
  `
}

/* ------------------------------------------------------------------ *
 * Tables
 * ------------------------------------------------------------------ */

/**
 * @param columns  array of strings, or {label, align, scope, width, sort}
 * @param rows     array of arrays; cells may be strings or Raw
 */
export function dataTable ({ caption, columns, rows, sortValues, rowAttrs, id, className = '', sortable = false, dense = false, attrs: tableAttrs = {} }) {
  if (!rows || !rows.length) return raw('')
  const cols = columns.map((c) => (typeof c === 'string' ? { label: c } : c))
  const attrStr = Object.entries(tableAttrs).map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${escapeHtml(String(v))}"`)).join('')
  return html`
    <div class="table-wrap" tabindex="0" role="region" aria-label="${caption || 'Data table'}"${sortable ? raw(' data-sortable-wrap') : raw('')}>
      <table class="data-table ${dense ? 'data-table--dense' : ''} ${className}"${id ? raw(` id="${escapeHtml(id)}"`) : raw('')}${sortable ? raw(' data-sortable') : raw('')}${attrStr ? raw(attrStr) : raw('')}>
        ${caption ? html`<caption>${inline(caption)}</caption>` : ''}
        <thead>
          <tr>
            ${cols.map((c, i) => html`<th scope="col"${c.align ? raw(` class="ta-${c.align}"`) : raw('')}${sortable ? raw(` data-sort-index="${i}" data-sort-type="${c.sort || 'text'}"`) : raw('')}>${c.label}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${rows.map((row, rowIndex) => html`
            <tr${attrs(rowAttrs?.[rowIndex])}>
              ${row.map((cell, i) => (i === 0
                ? html`<th scope="row"${cols[i] && cols[i].align ? raw(` class="ta-${cols[i].align}"`) : raw('')}>${cell}</th>`
                : html`<td${cols[i] && cols[i].align ? raw(` class="ta-${cols[i].align}"`) : raw('')}${cols[i] && cols[i].label ? raw(` data-label="${escapeHtml(cols[i].label)}"`) : raw('')}${sortValues?.[rowIndex]?.[i] != null ? raw(` data-value="${escapeHtml(String(sortValues[rowIndex][i]))}"`) : raw('')}>${cell}</td>`))}
            </tr>
          `)}
        </tbody>
      </table>
    </div>
  `
}

/* ------------------------------------------------------------------ *
 * Lists
 * ------------------------------------------------------------------ */

export function bulletList (items, { style = 'bullet', className = '' } = {}) {
  const arr = (items || []).filter(Boolean)
  if (!arr.length) return raw('')
  const Tag = style === 'number' ? 'ol' : 'ul'
  return raw(`<${Tag} class="rich-list rich-list--${style} ${escapeHtml(className)}">` +
    arr.map((i) => `<li>${inline(i)}</li>`).join('') + `</${Tag}>`)
}

export function tipList (tips, { title = 'Tips that actually help', tone = 'tip' } = {}) {
  const arr = (tips || []).filter(Boolean)
  if (!arr.length) return raw('')
  return html`
    <div class="tips tips--${tone}">
      <h3 class="tips__title">${title}</h3>
      <ul>${arr.map((t) => html`<li>${inline(t)}</li>`)}</ul>
    </div>
  `
}

export function keyPoints (points, title = 'The short version') {
  const arr = (points || []).filter(Boolean)
  if (!arr.length) return raw('')
  return html`
    <div class="keypoints">
      <h2 class="keypoints__title">${title}</h2>
      <ul>${arr.map((p) => html`<li>${inline(p)}</li>`)}</ul>
    </div>
  `
}

export function faqSection (faqs, { title = 'Frequently asked questions', id = 'faq' } = {}) {
  const arr = (faqs || []).filter((x) => x && x.q && x.a)
  if (!arr.length) return raw('')
  return html`
    <section class="band band--tint" id="${id}">
      <div class="shell shell--narrow">
        <h2 class="faq__title">${title}</h2>
        <div class="faq">
          ${arr.map((faq, i) => html`
            <details class="faq__item"${i === 0 ? raw(' open') : raw('')}>
              <summary><span>${inline(faq.q)}</span></summary>
              <div class="faq__answer">${paragraphs(String(faq.a).split('\n\n'))}</div>
            </details>
          `)}
        </div>
      </div>
    </section>
  `
}

/* ------------------------------------------------------------------ *
 * Cards
 * ------------------------------------------------------------------ */

export function card ({ id, href, eyebrow, title, summary, meta, badges, tone = '', footer, image, className = '', afterTitle }) {
  const inner = html`
    ${image ? html`<div class="card__media">${photo(image, { className: 'card__photo', sizes: '(min-width: 940px) 33vw, (min-width: 620px) 50vw, 100vw' })}</div>` : ''}
    ${eyebrow ? html`<p class="card__eyebrow">${eyebrow}</p>` : ''}
    <h3 class="card__title">${href ? html`<a href="${href}">${title}</a>` : title}</h3>${afterTitle || ''}
    ${summary ? html`<p class="card__summary">${inline(summary)}</p>` : ''}
    ${badges && badges.length ? html`<p class="card__badges">${badges.filter(Boolean).map((b) => pill(b.label ?? b, b.tone))}</p>` : ''}
    ${meta && meta.length ? html`<ul class="card__meta">${meta.filter(Boolean).map((m) => html`<li><span>${m.label}</span><strong>${m.value}</strong></li>`)}</ul>` : ''}
    ${footer || ''}
  `
  return html`<article class="card ${tone ? `card--${tone}` : ''}${image ? ' card--media' : ''}${className ? ` ${className}` : ''}"${attrs({ id })}>${inner}</article>`
}

export function cardGrid (cards, { columns = 3, className = '' } = {}) {
  const arr = (cards || []).filter(Boolean)
  if (!arr.length) return raw('')
  return html`<div class="card-grid card-grid--${columns} ${className}">${arr}</div>`
}

export function linkGrid (links, { columns = 3 } = {}) {
  /*
   * A link with no href is dropped rather than rendered.
   *
   * Cross-links are resolved per operator — one site's "Rider Switch" guide is another's "Child
   * Swap", and a third may not have one at all — so a template that offers a link cannot know the
   * page exists. Resolving to null and filtering here means an operator without an equivalent page
   * silently omits the link, instead of shipping a tile that 404s.
   */
  const arr = (links || []).filter((l) => l && l.href)
  if (!arr.length) return raw('')
  return html`
    <div class="link-grid link-grid--${columns}">
      ${arr.map((l) => html`
        <a class="link-tile" href="${l.href}">
          <span class="link-tile__title">${l.label}</span>
          ${l.summary ? html`<span class="link-tile__summary">${inline(l.summary)}</span>` : ''}
          <svg class="link-tile__chev" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5"/></svg>
        </a>
      `)}
    </div>
  `
}

/* ------------------------------------------------------------------ *
 * Domain cards
 * ------------------------------------------------------------------ */

export function attractionCard (attraction) {
  const badges = [
    attraction.heightIn === 0 ? { label: 'Any height', tone: '' }
      : isKnownHeight(attraction.heightIn) ? { label: `${attraction.heightIn}" ${isCurrentAttraction(attraction) ? 'min' : attraction.status === 'closed' ? 'former min' : 'recorded min'}`, tone: 'height' } : { label: 'Height unverified', tone: '' },
    isCurrentAttraction(attraction) && attraction.lightningLane !== 'none' ? { label: attraction.queueLabelShort, tone: 'll' } : null,
    !isCurrentAttraction(attraction) ? { label: 'Closed', tone: 'closed' } : null,
    isCurrentAttraction(attraction) && attraction.singleRider ? { label: 'Single rider', tone: '' } : null,
  ].filter(Boolean)
  return card({
    href: attraction.url,
    eyebrow: `${f.attractionType(attraction.type)}${attraction.landInfo ? ` · ${attraction.landInfo.name}` : ''}`,
    title: attraction.name,
    summary: attraction.summary,
    badges,
    meta: [
      attraction.durationMinutes != null ? { label: 'Length', value: f.duration(attraction.durationMinutes) } : null,
      attraction.intensity ? { label: 'Intensity', value: f.intensityLabel(attraction.intensity) } : null,
      attraction.scary && attraction.scary.score ? { label: 'Scare factor', value: `${attraction.scary.score}/5` } : null,
    ].filter(Boolean),
  })
}

export function diningCard (restaurant, { site } = {}) {
  if (isHollywoodEdition(site)) {
    const chips = [
      restaurant.service ? f.service(restaurant.service) : null,
      ...(restaurant.dietary || []).map(f.diet),
    ].filter(Boolean)
    return card({
      id: restaurant.slug,
      href: restaurant.url,
      eyebrow: restaurant.landInfo ? restaurant.landInfo.name : '',
      title: restaurant.name,
      className: 'hrg-dining-card',
      afterTitle: html`<p class="hrg-dining-card__price">${restaurant.priceTierUnverified ? 'Price unverified' : restaurant.priceTier}</p>${chips.length ? html`<ul class="hrg-dining-tags">${chips.map((c) => html`<li>${c}</li>`)}</ul>` : ''}`,
      summary: restaurant.summary,
      badges: [
        restaurant.mobileOrder ? { label: 'Mobile order', tone: 'good' } : null,
        restaurant.characterDining ? { label: 'Character dining', tone: '' } : null,
        restaurant.reservations === 'essential' ? { label: 'Book ahead', tone: 'warn' } : null,
      ].filter(Boolean),
      meta: [
        { label: 'Cuisine', value: restaurant.cuisine },
        { label: 'Reservations', value: f.reservations(restaurant.reservations) },
      ],
    })
  }
  return card({
    id: restaurant.slug,
    href: restaurant.url,
    eyebrow: `${f.service(restaurant.service)}${restaurant.landInfo ? ` · ${restaurant.landInfo.name}` : ''}`,
    title: restaurant.name,
    summary: restaurant.summary,
    badges: [
      { label: restaurant.priceTierUnverified ? 'Price unverified' : restaurant.priceTier, tone: 'price' },
      restaurant.mobileOrder ? { label: 'Mobile order', tone: 'good' } : null,
      restaurant.characterDining ? { label: 'Character dining', tone: '' } : null,
      restaurant.reservations === 'essential' ? { label: 'Book ahead', tone: 'warn' } : null,
    ].filter(Boolean),
    meta: [
      { label: 'Cuisine', value: restaurant.cuisine },
      { label: 'Reservations', value: f.reservations(restaurant.reservations) },
    ],
  })
}

/**
 * A food card. When `tracker` is true it renders the three-state control the Food Tracker binds to.
 * The control is a real button group so it works without JS for reading, and the JS layer only adds
 * persistence.
 */
export function foodCard (item, { tracker = false, showPark = false, site } = {}) {
  const edition = isHollywoodEdition(site)
  return html`
    <article class="food-card${edition ? ' hrg-food-card' : ''}" id="${item.id}" data-food-id="${item.id}" data-park="${item.parkSlug || ''}" data-category="${item.category}" data-price="${item.price ?? ''}" data-musttry="${item.mustTry || 0}" data-diet="${(item.dietaryTags || []).join(' ')}">
      <div class="food-card__head">
        <div>
          <h3 class="food-card__name">${item.name}</h3>
          <p class="food-card__where">
            ${item.restaurantInfo && item.restaurantInfo.hasPage
              ? html`<a href="${item.restaurantInfo.url}">${item.restaurant}</a>`
              : item.restaurant}
            ${item.availabilityStatus === 'unverified' ? html`<span class="food-card__park">Legacy item; current availability unverified</span>` : ''}
            ${showPark && item.parkName ? html`<span class="food-card__park">${item.parkName}</span>` : ''}
          </p>
        </div>
        <span class="food-card__price">${item.price == null ? 'Price unverified' : f.price(item.price)}</span>
      </div>
      <p class="food-card__desc">${inline(item.description)}</p>
      ${item.verdict ? html`<p class="food-card__verdict"><strong>Our take:</strong> ${inline(item.verdict)}</p>` : ''}
      <p class="food-card__tags">
        ${item.mustTry >= 4 ? pill(f.mustTryLabel(item.mustTry), 'must') : ''}
        ${pill(f.foodCategory(item.category))}
        ${(item.dietaryTags || []).map((t) => pill(f.diet(t), 'diet'))}
        ${item.portable ? pill('Walkable') : ''}
      </p>
      ${tracker ? html`
        <div class="tracker" role="group" aria-label="Track ${escapeHtml(item.name)}">
          <button type="button" data-track="want" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14s-6-3.7-6-7.7A3.3 3.3 0 0 1 8 4.4a3.3 3.3 0 0 1 6 1.9C14 10.3 8 14 8 14Z"/></svg>Want</button>
          <button type="button" data-track="tried" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.5 6 12l8-8"/></svg>Tried</button>
          <button type="button" data-track="skip" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>Skip</button>
        </div>` : ''}
    </article>
  `
}

/* ------------------------------------------------------------------ *
 * Attraction detail blocks (reused on the ride list and land pages)
 * ------------------------------------------------------------------ */

export function attractionInline (attraction, { decorativeArrow = true } = {}) {
  return html`
    <article class="inline-attraction" id="${attraction.slug}">
      <div class="inline-attraction__head">
        <h3>${attraction.hasPage ? html`<a href="${attraction.url}">${attraction.name}</a>` : attraction.name}</h3>
        ${heightBadge(attraction.heightIn)}
      </div>
      <p class="inline-attraction__meta">
        ${f.attractionType(attraction.type)}
        ${attraction.durationMinutes != null ? html` · ${f.duration(attraction.durationMinutes)}` : ''}
        ${isCurrentAttraction(attraction) && attraction.lightningLane !== 'none' ? html` · ${attraction.queueLabelShort}` : ''}
        ${!isCurrentAttraction(attraction) ? html` · <strong class="is-closed">Closed</strong>` : ''}
      </p>
      <p class="inline-attraction__summary">${inline(attraction.summary)}</p>
      ${attraction.description && attraction.description.length
        ? html`<div class="inline-attraction__body">${paragraphs(attraction.description.slice(0, 1))}</div>` : ''}
      ${isCurrentAttraction(attraction) && attraction.tips && attraction.tips.length ? html`
        <details class="inline-attraction__tips">
          <summary>Tips for ${attraction.name}</summary>
          ${bulletList(attraction.tips)}
        </details>` : ''}
      ${attraction.hasPage ? html`<p class="inline-attraction__more"><a href="${attraction.url}">Full guide to ${attraction.name}${decorativeArrow ? ' →' : ''}</a></p>` : ''}
    </article>
  `
}

/* ------------------------------------------------------------------ *
 * Guide / comparison section renderer
 * ------------------------------------------------------------------ */

export function renderSections (sections) {
  const arr = (sections || []).filter(Boolean)
  if (!arr.length) return raw('')
  return each(arr, (s) => html`
    <section class="doc-section" id="${s.id}">
      <h2>${inline(s.heading)}</h2>
      ${paragraphs(s.body)}
      ${s.list ? bulletList(s.list.items, { style: s.list.style }) : ''}
      ${s.table ? dataTable({ caption: s.table.caption, columns: s.table.columns, rows: s.table.rows }) : ''}
      ${s.callout ? callout(s.callout) : ''}
    </section>
  `)
}

export function tableOfContents (sections, { title = 'On this page' } = {}) {
  const arr = (sections || []).filter((s) => s && s.id && s.heading)
  if (arr.length < 3) return raw('')
  return html`
    <nav class="toc" aria-label="${title}" data-pagefind-ignore>
      <p class="toc__title">${title}</p>
      <ol>${arr.map((s) => html`<li><a href="#${s.id}">${inline(s.heading)}</a></li>`)}</ol>
    </nav>
  `
}

/* ------------------------------------------------------------------ *
 * Monetization — FTC disclosure always renders ABOVE the link
 * ------------------------------------------------------------------ */

export function affiliateBox (site, { kind = 'tickets', heading, body }) {
  const partner = site.affiliates[kind]
  if (!partner) return raw('')
  // A partner marked `commission: false` is a plain link, so page copy written for a paid
  // relationship ("where we buy", "the one we use") gives way to the partner's own wording.
  const unpaid = partner.commission === false
  return html`
    <aside class="affiliate" data-pagefind-ignore>
      <p class="affiliate__disclosure">${site.legal.affiliateDisclosure}</p>
      <div class="affiliate__body">
        <h3>${unpaid ? partner.heading : heading || 'Where we buy tickets'}</h3>
        <p>${inline(unpaid ? partner.note : body || partner.note)}</p>
        <a class="btn btn--primary" href="${partner.href}" rel="${partner.rel}">${partner.label}</a>
      </div>
    </aside>
  `
}

export function relatedLinks (links, { title = 'Keep reading' } = {}) {
  const arr = (links || []).filter((l) => l && l.href)
  if (!arr.length) return raw('')
  return html`
    <section class="band band--tint" data-pagefind-ignore>
      <div class="shell">
        <h2 class="related__title">${title}</h2>
        ${linkGrid(arr, { columns: arr.length >= 4 ? 4 : 3 })}
      </div>
    </section>
  `
}

/** Site-2 handoff. One canonical owner per topic; we link, never duplicate. */
export function seasonalHandoff (topic) {
  return callout({
    type: 'note',
    title: 'Looking for what is on right now?',
    body: `This page covers the permanent, year-round version of ${topic}. Seasonal overlays, festival menus, party nights, and today's queue-pass prices change constantly, so we keep them off this page on purpose — check the park's official site or app for live details before you go.`,
  })
}

export { f as format, truncate }
