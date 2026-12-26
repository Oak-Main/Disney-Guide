import { html, raw, paragraphs, inline } from '../lib/html.mjs'
import { renderPage } from '../templates/layout.mjs'
import * as C from '../templates/components.mjs'
import * as S from '../lib/schema.mjs'
import { urls, attractionCoverage } from '../lib/data.mjs'
import * as f from '../lib/format.mjs'
import * as SC from '../templates/seasonal-components.mjs'
import { bandCovers, ganttBands } from '../seasonal/core.mjs'
import { riderDataPayload } from './tools.mjs'
import { BUILD_MONTH, buildMonthForPage } from '../lib/staleness.mjs'
import { MONTHS } from '../lib/seasonal-data.mjs'
import { latestParkTimeZone } from '../lib/park-time-zone.mjs'
import { isCurrentAttraction } from '../lib/eligibility.mjs'
import { homeCopy } from '../lib/home-copy.mjs'
import { isHollywoodEdition } from '../lib/palette.mjs'
import * as AEO from '../lib/aeo.mjs'

const coverageMode = (data) => data.operator === 'coasterguide' || data.site.operator === 'coasterguide'

function parkCard (park, image) {
  return C.card({
    href: park.url,
    image,
    eyebrow: park.resortInfo ? park.resortInfo.shortName : '',
    title: park.name,
    summary: park.tagline || park.summary,
    badges: [
      { label: `${attractionCoverage(park).currentCount} ${park.operator === 'coasterguide' ? 'attractions covered' : 'attractions'}`, tone: '' },
      { label: `${park.heightAttractions.length} height limits`, tone: 'height' },
      { label: `${park.food.length} tracked snacks`, tone: 'good' },
    ],
    meta: [
      { label: 'Opened', value: String(park.opened || '').slice(0, 4) },
      { label: 'Plan for', value: park.stats && park.stats.typicalFullDayHours ? park.stats.typicalFullDayHours : '—' },
    ],
  })
}
/** Resolve the smallest accurate location label available for a spotlight event. */
function spotlightVenue (event, site) {
  if (event.parkInfo) return event.parkInfo.name
  const resort = (site.resorts || []).find((item) => item.slug === event.resort)
  return resort ? (resort.shortName || resort.name) : 'Seasonal event'
}

/** Date and park zone for the last ending event in a mixed-resort homepage band. */
function latestSeasonEnd (events) {
  const endings = events.flatMap((event) => (event.editions || [])
    .filter((edition) => edition.status === 'announced' && edition.endDate)
    .map((edition) => ({ date: edition.endDate, event })))
  const date = endings.map((item) => item.date).sort().at(-1)
  return { date, timeZone: latestParkTimeZone(endings.filter((item) => item.date === date).map((item) => item.event)) }
}

/**
 * The Halloween event band. Renders while any Halloween edition is announced and not yet over,
 * measured against the supplied build month. Runtime expiry covers cached pages. The
 * events it claims are removed from the plain "on right now" grid below — one event, one card.
 */
function hauntBand (runningNow, buildMonth) {
  const current = runningNow.filter((e) => {
    if (e.season !== 'halloween') return false
    const ed = (e.editions || []).find((x) => x.status === 'announced' && x.startDate && x.endDate)
    return ed && ed.endDate >= `${buildMonth}-01`
  })
  if (current.length < 2) return { band: raw(''), claimed: [] }
  const year = (current[0].editions || []).find((x) => x.status === 'announced').year
  const band = C.section({
    kicker: `Halloween ${year}`,
    title: `Halloween ${year}: events and family days`,
    intro: 'Some programs run only on select dates. Open each event page for its schedule, ticket rules and age guidance. The state line updates in your browser as the season progresses.',
    children: html`
      ${SC.hauntCountdown(current)}
      <p class="mt-5">
        <a class="btn btn--primary" href="${urls.holidaysIndex()}">The Halloween guide</a>
        <a class="btn btn--ghost" href="${urls.calendar()}">Every event, the whole year</a>
      </p>
    `,
  })
  const expiry = latestSeasonEnd(current)
  return { band: html`<div data-season-until="${expiry.date}" data-season-time-zone="${expiry.timeZone}">${band}</div>`, claimed: current }
}

/** The dedicated card stays compact so the season reads as an editorial plate, not a product grid. */
function spotlightEventCard (event, site) {
  const status = event.staleness && event.staleness.confidence === 'confirmed'
    ? 'Confirmed'
    : (event.staleness ? event.staleness.confidenceLabel : 'Not verified')
  const statusClass = event.staleness && event.staleness.confidence === 'confirmed' ? ' spotlight__status--confirmed' : ''
  return html`
    <article class="spotlight__event">
      <p class="spotlight__status${statusClass}">${status}</p>
      <h3 class="spotlight__event-title"><a href="${event.url}">${event.shortName || event.name}</a></h3>
      <p class="spotlight__event-venue">${spotlightVenue(event, site)}</p>
    </article>
  `
}

/**
 * The season spotlight is a themed homepage plate. Its copy, dates, CTA links,
 * and prioritized cards are authored in site.json; this renderer only supplies the shared scene.
 */
function seasonSpotlight (site, running, buildMonth) {
  const spot = site.seasonSpotlight
  if (!spot || !spot.season || !spot.until) return raw('')
  if (buildMonth > spot.until.slice(0, 7)) return raw('')

  const inSeason = (spot.events || [])
    .map((slug) => (running || []).find((event) => event.slug === slug))
    .filter(Boolean)
  const fallbackEvents = (running || []).filter((event) => event.season === spot.season).slice(0, 3)
  const events = inSeason.length ? inSeason : fallbackEvents
  const pumpkins = [0, 1, 2, 3].map((i) => {
    const x = 1125 + i * 176 + (i % 2) * 20
    const y = [322, 298, 326, 302][i]
    const r = [48, 62, 44, 56][i]
    return `<g class="spotlight-pumpkin"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.82}" fill="#b55318"/>
      <ellipse cx="${x - r * 0.42}" cy="${y}" rx="${r * 0.3}" ry="${r * 0.74}" fill="#813014" opacity="0.56"/>
      <ellipse cx="${x + r * 0.42}" cy="${y}" rx="${r * 0.3}" ry="${r * 0.74}" fill="#813014" opacity="0.56"/>
      <path d="M ${x} ${y - r * 0.79} q 6 -17 20 -19 q -4 11 -8 19 z" fill="#53632f"/>
      <path class="spotlight-pumpkin__face" d="M ${x - r * 0.34} ${y - 8} l 12 8 l -14 1 z M ${x + r * 0.12} ${y - 8} l 12 8 l -14 1 z M ${x - 10} ${y + 14} q 10 7 20 0" fill="#ffd979" filter="url(#spotlight-glow)"/></g>`
  }).join('')
  const bats = [[1260, 122, 1], [1450, 82, 0.72], [1690, 138, 0.84]].map(([x, y, k]) =>
    `<path class="spotlight-bat" d="M ${x} ${y} q ${-14 * k} ${-10 * k} ${-26 * k} ${-4 * k} q ${-2 * k} ${8 * k} ${-16 * k} ${10 * k} q ${12 * k} ${2 * k} ${14 * k} ${10 * k} q ${10 * k} ${-8 * k} ${28 * k} ${-8 * k} q ${18 * k} ${0} ${28 * k} ${8 * k} q ${2 * k} ${-8 * k} ${14 * k} ${-10 * k} q ${-14 * k} ${-2 * k} ${-16 * k} ${-10 * k} q ${-12 * k} ${-6 * k} ${-26 * k} ${4 * k} z" fill="#110918"/>`
  ).join('')
  const lights = Array.from({ length: 13 }, (_, i) =>
    `<circle cx="${60 + i * 156}" cy="${52 + (i % 2) * 13}" r="${i % 3 === 0 ? 5 : 4}" fill="${i % 2 ? '#c68dd5' : '#e8a13c'}" opacity="0.9" filter="url(#spotlight-light)"/>`
  ).join('')

  return html`
    <section class="band spotlight spotlight--${spot.season}" data-season-until="${spot.until}" data-season-time-zone="${latestParkTimeZone(events)}" aria-labelledby="season-spotlight-title">
      <div class="spotlight__scene" aria-hidden="true">
        <svg viewBox="0 0 1920 500" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="spotlight-sky" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#170d24"/><stop offset="0.58" stop-color="#241238"/><stop offset="1" stop-color="#31173a"/></linearGradient>
            <radialGradient id="spotlight-haze" cx="0.73" cy="0.18" r="0.52"><stop stop-color="#8e68a5" stop-opacity="0.28"/><stop offset="1" stop-color="#8e68a5" stop-opacity="0"/></radialGradient>
            <filter id="spotlight-light"><feGaussianBlur stdDeviation="2.4"/></filter>
            <filter id="spotlight-glow"><feGaussianBlur stdDeviation="3.6"/></filter>
          </defs>
          <rect width="1920" height="500" fill="url(#spotlight-sky)"/><rect width="1920" height="500" fill="url(#spotlight-haze)"/>
          <circle cx="1610" cy="96" r="124" fill="#f5e5bd" opacity="0.1"/><path d="M 1608 41 a 52 52 0 1 0 32 92 a 43 43 0 1 1 -32 -92 z" fill="#f4dfaa"/>
          ${bats}
          <path d="M 0 54 Q 410 86 875 52 T 1920 58" fill="none" stroke="#120a1c" stroke-width="1.4" opacity="0.9"/>
          ${lights}
          <path d="M 0 386 Q 240 330 470 370 T 930 356 T 1370 382 T 1920 344 V 500 H 0 Z" fill="#120b17" opacity="0.96"/>
          <path d="M 1012 366 H 1915 M 1012 406 H 1915 M 1040 344 V 430 M 1195 344 V 430 M 1350 344 V 430 M 1505 344 V 430 M 1660 344 V 430 M 1815 344 V 430" stroke="#20101d" stroke-width="9" opacity="0.94"/>
          ${pumpkins}
        </svg>
      </div>
      <div class="shell spotlight__inner">
        <div class="spotlight__content">
          <p class="spotlight__label">${spot.label}</p>
          <h2 id="season-spotlight-title" class="spotlight__title">${spot.title}</h2>
          <p class="spotlight__lede">${spot.lede}</p>
          ${events.length ? html`<div class="spotlight__events" aria-label="Seasonal events">${events.map((event) => spotlightEventCard(event, site))}</div>` : ''}
          <p class="spotlight__actions">
            <a class="btn spotlight__cta spotlight__cta--primary" href="${spot.primaryHref || urls.holidaysIndex()}">${spot.primaryLabel || 'Seasonal guide'}</a>
            <a class="btn spotlight__cta spotlight__cta--quiet" href="${spot.secondaryHref || urls.whenToGoIndex()}">${spot.secondaryLabel || 'When to go'}</a>
          </p>
        </div>
      </div>
    </section>
  `
}

/** A brief, decor-only welcome moment; it never captures input and removes itself after playing. */
function landingBats (until, timeZone, buildMonth) {
  if (!until || buildMonth > until.slice(0, 7)) return raw('')
  const bat = (name) => html`<svg class="landing-bats__bat landing-bats__bat--${name}" viewBox="0 0 80 28" aria-hidden="true"><path d="M0 12c9-10 19-10 29 0 4-9 9-12 11-12s7 3 11 12c10-10 20-10 29 0-9 1-15 5-19 12-5-2-10-5-21-5s-16 3-21 5C15 17 9 13 0 12Z" fill="currentColor" stroke="none"/></svg>`
  return html`
    <div class="landing-bats" data-landing-bats data-season-until="${until}" aria-hidden="true" data-season-time-zone="${timeZone}">
      ${bat('one')}${bat('two')}${bat('three')}${bat('four')}${bat('five')}
      <svg class="landing-bats__bolt" viewBox="0 0 1440 900" preserveAspectRatio="none"><path d="M100 0 480 315 366 396 765 900"/><path d="M1440 80 1012 388 1136 468 748 900"/></svg>
      <span class="landing-bats__flash"></span>
    </div>
  `
}

export function homePage (data, seasonal, buildMonth = buildMonthForPage(data.operator, 'home')) {
  const { site, parks } = data
  const monthNumber = Number(buildMonth.slice(5, 7))
  const copy = homeCopy(site, {
    parkCount: parks.length, foodCount: data.allFood.length, guideCount: data.guides.length,
    month: MONTHS[monthNumber - 1].name, shortDisclaimer: site.legal.shortDisclaimer,
  })
  const totalAttractions = parks.reduce((count, park) => count + attractionCoverage(park).currentCount, 0)
  const totalFood = data.allFood.length
  const totalHeights = data.allHeightAttractions.length
  const totalDining = data.allDining.length

  /*
   * The home page's featured lists, picked by role and then topped up.
   *
   * These were six Disney slugs and four more, which meant a second operator's home page featured
   * whichever of them it happened to share — three guides and no comparisons at all. Roles pick the
   * intended pages on any operator; the top-up keeps the grid full when a role has no equivalent,
   * so the section is never half-empty for a reason no reader can see.
   */
  const pick = (roleNames, roleSlug, bySlug, count) => {
    const chosen = []
    const seen = new Set()
    for (const role of roleNames) {
      const slug = roleSlug[role]
      if (slug && bySlug.has(slug) && !seen.has(slug)) { seen.add(slug); chosen.push(bySlug.get(slug)) }
    }
    for (const [slug, doc] of bySlug) {
      if (chosen.length >= count) break
      if (!seen.has(slug)) { seen.add(slug); chosen.push(doc) }
    }
    return chosen.slice(0, count)
  }

  const featuredGuides = pick(
    ['heights', 'queue', 'isItScary', 'riderSwitch', 'ropeDrop', 'whatToPack'],
    { ...data.roleSlug, queue: data.guideBySlug.has(data.queue.guideSlug) ? data.queue.guideSlug : null },
    data.guideBySlug, 6)

  const featuredCompare = pick(
    ['resortVsResort', 'bestForYoungChildren', 'parkRankings', 'whichPark'],
    data.roleSlug, data.compareBySlug, 4)

  // A monthly rebuild rotates the featured content. Runtime expiry removes the Halloween plate
  // from cached pages after the final published date.
  const bands = ganttBands(seasonal)
  const runningNow = bands.filter((b) => bandCovers(b, monthNumber)).map((b) => b.event)
  const haunt = hauntBand(runningNow, buildMonth)
  const halloweenEnd = latestSeasonEnd(runningNow.filter((e) => e.season === 'halloween'))
  const otherRunning = runningNow.filter((e) => !haunt.claimed.includes(e)).slice(0, 6)
  const thisMonth = seasonal.monthByNumber.get(monthNumber)
  const nextMonth = seasonal.monthByNumber.get(monthNumber === 12 ? 1 : monthNumber + 1)
  const buildMonthEnd = `${buildMonth}-${new Date(Date.UTC(Number(buildMonth.slice(0, 4)), monthNumber, 0)).getUTCDate()}`

  const hollywood = isHollywoodEdition(site)
  const confirmedEnd = hollywood ? latestSeasonEnd(otherRunning).date : undefined
  const seasonalBandEnd = confirmedEnd && confirmedEnd > buildMonthEnd ? confirmedEnd : buildMonthEnd
  // Hollywood opens with the headline and the height tool, then the parks. The resort links and the
  // catalogue counts follow the park cards, so they never push the button off a phone's first screen.
  const belowParks = hollywood ? html`
        <div class="hrg-destinations">
          ${(site.resorts || []).map((resort) => html`
            <a class="hrg-destination" href="${urls.resort(resort.slug)}">
              <h3>${resort.name}</h3>
              <p>${resort.tagline}</p>
            </a>
          `)}
        </div>
        ${C.statRow([
          { value: totalAttractions, label: copy('hero.stats.attractions') },
          { value: totalHeights, label: copy('hero.stats.heights') },
          { value: totalFood, label: copy('hero.stats.food') },
          { value: totalDining, label: copy('hero.stats.dining') },
        ])}
        ${C.lastVerified(buildMonth, copy('hero.reviewLabel'))}
      ` : ''
  const parkSection = C.section({
    title: copy('parks.title'),
    kicker: copy('parks.kicker'),
    intro: coverageMode(data)
      ? 'Each park hub links to the attractions currently covered, recorded height rules, dining, a printable diagram, accessibility notes and a first-timer plan. Check official park information for the complete inventory and same-day availability.'
      : copy('parks.intro'),
    children: html`${C.cardGrid(parks.map((park) => parkCard(park, data.photo[park.heroImage])), { columns: hollywood ? 4 : 3 })}${belowParks}`,
  })
  const toolSection = C.section({
    tone: 'tint',
    title: copy('tools.title'),
    kicker: copy('tools.kicker'),
    children: html`
        ${C.cardGrid([
          C.card({
            href: urls.heightChecker(),
            tone: 'feature',
            eyebrow: copy('tools.height.eyebrow'),
            title: copy('tools.height.title'),
            summary: copy('tools.height.summary'),
          }),
          C.card({
            href: urls.foodTracker(),
            tone: 'feature',
            eyebrow: site.operator === 'coasterguide' ? 'Save, share or print' : copy('tools.food.eyebrow'),
            title: copy('tools.food.title'),
            summary: site.operator === 'coasterguide'
              ? `Mark ${totalFood} listed food items as want, tried or skip. Save when browser storage is available, share or print. Load online and test offline access on your device first.`
              : copy('tools.food.summary'),
          }),
          C.card({
            href: urls.parksIndex(),
            tone: 'feature',
            eyebrow: copy('tools.maps.eyebrow'),
            title: copy('tools.maps.title'),
            summary: coverageMode(data)
              ? 'Printable guide diagrams showing areas currently covered. Use the current official park maps for actual layout and navigation.'
              : copy('tools.maps.summary'),
          }),
        ], { columns: 3 })}
      `,
  })

  const trustStrip = C.trustStrip([
    { title: copy('trust[0].title'),
      body: copy('trust[0].body'),
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.2 8.3 8 9 4.8-.7 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>' },
    { title: copy('trust[1].title'),
      body: copy('trust[1].body'),
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' },
    { title: copy('trust[2].title'),
      body: copy('trust[2].body'),
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M7 7v11a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V7"/><path d="M10 4h4"/><path d="M10 11v5M14 11v5"/></svg>' },
    { title: copy('trust[3].title'),
      body: copy('trust[3].body'),
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/><path d="m3 3 18 18"/></svg>' },
  ])

  const body = html`
    ${hollywood ? '' : landingBats(halloweenEnd.date, halloweenEnd.timeZone, buildMonth)}
    ${C.hero({
      eyebrow: copy('hero.kicker'),
      title: copy('hero.title'),
      lede: coverageMode(data)
        ? 'Recorded height requirements, attraction guides and curated snacks across the parks we cover — checked, dated, and built to work on park WiFi. Our catalog is guide coverage, not a complete official inventory or a report of what is open today.'
        : copy('hero.lede'),
      actions: [
        { href: urls.heightChecker(), label: copy('hero.actions.height'), primary: true },
        { href: urls.foodTracker(), label: copy('hero.actions.food') },
      ],
      tone: hollywood ? 'hrg-home' : undefined,
      // This file holds the lagoon at night; `universal-resort-lagoon` holds the daytime queue.
      aside: hollywood ? C.photo(data.photo['universal-express-lane'], { className: 'hrg-home-photo', sizes: '(min-width: 960px) 45vw, 100vw' }) : html`
        ${C.statRow([
          { value: totalAttractions, label: coverageMode(data) ? 'Current attractions covered' : copy('hero.stats.attractions') },
          { value: totalHeights, label: copy('hero.stats.heights') },
          { value: totalFood, label: copy('hero.stats.food') },
          { value: totalDining, label: copy('hero.stats.dining') },
        ])}
        ${C.lastVerified(buildMonth, copy('hero.reviewLabel'))}
      `,
      image: hollywood ? undefined : data.photo.hero,
      video: hollywood ? undefined : site.heroVideo,
    })}

    ${hollywood ? '' : trustStrip}

    ${hollywood || coverageMode(data) ? '' : AEO.homeAeoBlock(data)}

    <div class="rider-watch rider-watch--home" data-rider-watch hidden></div>

    ${hollywood ? html`${parkSection}${toolSection}${trustStrip}` : parkSection}

    ${seasonSpotlight(site, runningNow, buildMonth)}

    ${haunt.band}

    ${hollywood ? '' : toolSection}

    ${C.photoBand({
      image: hollywood ? data.photo['universal-studio-backlot'] : data.photo.hero,
      kicker: copy('photoBand.kicker'),
      title: copy('photoBand.title'),
      lede: copy('photoBand.lede'),
      href: urls.tripTiming(),
      label: copy('photoBand.label'),
    })}

    ${otherRunning.length ? html`<div data-season-until="${seasonalBandEnd}" data-season-time-zone="${latestParkTimeZone(otherRunning)}">${C.section({
      title: copy('seasonal.title'),
      kicker: copy('seasonal.kicker'),
      intro: copy('seasonal.intro'),
      children: C.cardGrid(otherRunning.map((e) => SC.eventCard(e, e.staleness)), { columns: 3 }),
    })}</div>` : ''}

    ${thisMonth || nextMonth ? C.section({
      tone: 'tint',
      title: copy('timing.title'),
      kicker: copy('timing.kicker'),
      intro: copy('timing.intro'),
      children: html`
        <div class="month-grid">${[thisMonth, nextMonth].filter(Boolean).map((m) => SC.monthCard(m))}</div>
        <p class="mt-5">
          <a class="btn btn--primary" href="${urls.tripTiming()}">${copy('timing.rankLabel')}</a>
          <a class="btn btn--ghost" href="${urls.whenToGoIndex()}">${copy('timing.allLabel')}</a>
        </p>
      `,
    }) : ''}

    ${C.section({
      title: copy('guides.title'),
      kicker: copy('guides.kicker'),
      children: html`
        ${C.linkGrid(featuredGuides.map((g) => ({ href: urls.guide(g.slug), label: g.h1 || g.title, summary: g.summary })), { columns: 3 })}
        <p class="mt-5"><a class="btn btn--ghost" href="${urls.guidesIndex()}">${copy('guides.allLabel')}</a></p>
      `,
    })}

    ${bands.length ? C.section({
      title: copy('calendar.title'),
      kicker: copy('calendar.kicker'),
      intro: copy('calendar.intro'),
      wide: true,
      children: html`
        ${SC.calendarGantt(bands, { resorts: site.resorts })}
        <p class="mt-5"><a class="btn btn--ghost" href="${urls.calendar()}">${copy('calendar.label')}</a></p>
      `,
    }) : ''}

    ${C.section({
      tone: 'tint',
      title: copy('compare.title'),
      kicker: copy('compare.kicker'),
      intro: copy('compare.intro'),
      children: html`
        ${C.linkGrid(featuredCompare.map((c) => ({ href: urls.compare(c.slug), label: c.h1 || c.title, summary: c.summary })), { columns: 2 })}
        <p class="mt-5"><a class="btn btn--ghost" href="${urls.compareIndex()}">${copy('compare.allLabel')}</a></p>
      `,
    })}

    ${C.section({
      title: copy('funding.title'),
      children: html`
        <div class="split">
          <div class="prose">
            ${paragraphs([
              copy('funding.body[0]'),
              copy('funding.body[1]'),
              copy('funding.body[2]'),
            ])}
            <p class="mt-5"><a class="btn btn--ghost" href="${urls.editorial()}">${copy('funding.policyLabel')}</a></p>
          </div>
          <div>
            ${C.callout({
              type: 'legal',
              title: copy('funding.independenceTitle'),
              body: site.legal.disclaimer,
            })}
            ${C.callout({
              type: 'note',
              title: copy('funding.knowledgeTitle'),
              body: copy('funding.knowledgeBody'),
            })}
          </div>
        </div>
      `,
    })}

    ${hollywood || coverageMode(data) ? AEO.homeAeoBlock(data) : ''}<script type="application/json" id="rider-data">${raw(JSON.stringify(riderDataPayload(data)))}</script>
  `

  return {
    url: '/',
    html: renderPage({
      site,
      page: {
        url: '/',
        title: site.meta.homeTitle || `Honest guides to the ${site.brand.shortName} parks`,
        titleTail: '',
        description: site.meta.defaultDescription,
        modified: '2026-07-01',
      },
      body,
      scripts: ['/assets/js/rider-profiles.js'],
      schema: [
        S.itemList(site, {
          url: '/',
          name: `${site.brand.shortName} theme parks`,
          items: parks.map((p) => ({ name: p.name, url: p.url })),
        }),
        S.webApplication(site, {
          url: urls.heightChecker(),
          name: `${site.brand.shortName} height checker`,
          description: `Set one slider to your child's height and screen recorded height conditions and rules to check at all ${data.parks.length} parks.`,
        }),
        S.faqPage(site, { url: '/', faqs: AEO.homeFaqs(data) }),
      ],
    }),
  }
}

export function parksIndexPage (data) {
  const { site, parks } = data
  const trail = [{ label: 'Home', href: '/' }, { label: 'Parks', href: urls.parksIndex() }]

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: `All ${data.parks.length} parks`,
      title: 'Every park, side by side',
      lede: coverageMode(data)
        ? `Compare the ${parks.length} parks covered by this guide. Attraction counts below describe current catalog records, not the parks’ complete official inventories or what is open today.`
        : 'Two resorts, six theme parks, and one honest answer to “which one should we actually do?” Pick a park for the deep dive, or jump straight to the comparison pages.',
      tone: 'compact',
      image: data.photo['scene-coaster'],
    })}

    ${C.section({
      children: html`
        ${C.dataTable({
          columns: [
            'Park', 'Resort', { label: coverageMode(data) ? 'Current attractions covered' : 'Attractions', align: 'num', sort: 'number' },
            { label: 'Height limits', align: 'num', sort: 'number' },
            { label: 'Tallest', align: 'num', sort: 'number' }, 'Plan for',
          ],
          sortable: true,
          className: 'data-table--stack',
          rows: parks.map((park) => [
            html`<a href="${park.url}">${park.name}</a>`,
            park.resortInfo ? park.resortInfo.shortName : park.resort,
            html`<span data-value="${attractionCoverage(park).currentCount}">${attractionCoverage(park).currentCount}</span>`,
            html`<span data-value="${park.heightAttractions.length}">${park.heightAttractions.length}</span>`,
            html`<span data-value="${park.stats && park.stats.tallestRequirement ? park.stats.tallestRequirement : 0}">${park.stats && park.stats.tallestRequirement ? `${park.stats.tallestRequirement}"` : '—'}</span>`,
            park.stats && park.stats.typicalFullDayHours ? park.stats.typicalFullDayHours : '—',
          ]),
        })}
      `,
    })}

    ${site.resorts.map((resort) => C.section({
      tone: 'tint',
      title: resort.name,
      kicker: resort.location,
      intro: resort.tagline,
      children: html`
        ${C.cardGrid(resort.parkList.map((park) => parkCard(park, data.photo[park.heroImage])), { columns: resort.parkList.length >= 3 ? 3 : 2 })}
        <p class="mt-5"><a class="btn btn--ghost" href="${urls.resort(resort.slug)}">${resort.name} planning overview</a></p>
      `,
    }))}
  `

  return {
    url: urls.parksIndex(),
    html: renderPage({
      site,
      page: {
        url: urls.parksIndex(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
        title: `All ${data.parks.length} parks compared`,
        description: coverageMode(data)
          ? `Compare ${data.parks.length} covered parks, current attraction catalog counts and recorded height requirements. Guide coverage is separate from same-day park availability.`
          : `Every park\u0027s sections and lands compared: attraction counts, height requirements, and how long each of the ${data.parks.length} parks actually takes — with the full guide for every one.`,
        trail,
        modified: '2026-07-01',
      },
      body,
      schema: [S.itemList(site, { url: urls.parksIndex(), name: `${site.brand.shortName} theme parks`, items: parks.map((p) => ({ name: p.name, url: p.url })) })],
    }),
  }
}


/*
 * Company hubs cut across the regional layout. The query they answer ("six flags") is bigger
 * than any one park or region, and the regional sections bury the brand's parks in four
 * different places. Same shape as a resort page — hero, park cards, cross-park height table —
 * plus the chain-wide seasonal anchor (Fright Fest) resolved from the seasonal dataset.
 */
export function companyPages (data, seasonal) {
  const { site } = data
  return (site.companies || []).map((company) => {
    const parkList = company.parkList
    if (!parkList.length) return null

    const trail = [{ label: 'Home', href: '/' }, { label: company.shortName, href: urls.company(company.slug) }]
    const allHeights = parkList.flatMap((p) => p.heightAttractions)
    const coasters = parkList.flatMap((p) => p.attractions.filter((a) => isCurrentAttraction(a) && a.type === 'roller-coaster'))
    const frightEvents = (company.events || [])
      .map((slug) => seasonal && seasonal.eventBySlug ? seasonal.eventBySlug.get(slug) : null)
      .filter(Boolean)

    const body = html`
      ${C.breadcrumbs(trail)}
      ${C.hero({
        eyebrow: company.location,
        title: `${company.name} parks`,
        lede: company.tagline,
        meta: [
          { label: 'Parks', value: String(parkList.length) },
          { label: coverageMode(data) ? 'Current coasters covered' : 'Roller coasters', value: String(coasters.length) },
          { label: 'Height minimums', value: String(allHeights.length) },
          { label: 'Fright Fest', value: frightEvents.length ? `${frightEvents.length} parks` : '—' },
        ],
        actions: [
          { href: parkList[0].url, label: `Start with ${parkList[0].name}`, primary: true },
          data.link.parkRankings ? { href: data.link.parkRankings, label: 'All ten parks, ranked' } : null,
        ],
      })}

      ${C.section({
        children: html`
          <div class="split">
            <div class="prose prose--lede">${paragraphs(company.intro)}</div>
            <div>
              ${C.factPanel(company.practical.map((p) => ({ label: p.title, value: p.body })), { title: 'The short version', columns: 1 })}
            </div>
          </div>
        `,
      })}

      ${C.section({
        tone: 'tint',
        title: `The ${parkList.length} ${company.name} parks`,
        children: C.cardGrid(parkList.map(parkCard), { columns: 2 }),
      })}

      ${C.section({
        title: `Height requirements across ${company.shortName}`,
        kicker: 'The question everyone asks first',
        intro: `${coverageMode(data) ? 'Current attraction records covered by this guide at' : 'Every roller coaster at'} the ${company.shortName} parks with a minimum height, shortest first. Maximum height, accompaniment and other restrictions apply separately; attraction staff decide final eligibility. Sort any column.`,
        children: html`
          ${C.dataTable({
            sortable: true,
            className: `data-table--stack${coverageMode(data) ? ' height-list' : ''}`,
            columns: [
              'Attraction', 'Park', { label: 'Height', align: 'num', sort: 'number' }, 'Type',
            ],
            rows: allHeights
              .slice()
              .sort((a, b) => a.heightIn - b.heightIn || a.name.localeCompare(b.name))
              .map((a) => [
                a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : a.name,
                html`<a href="${a.park.url}">${a.park.shortLabel}</a>`,
                C.heightRequirementCell(a, { centimetres: true, folded: coverageMode(data) }),
                f.attractionType(a.type),
              ]),
          })}
          <p><a class="btn btn--ghost" href="${urls.heightChecker()}">Try the interactive height checker</a></p>
        `,
      })}

      ${frightEvents.length ? C.section({
        tone: 'tint',
        title: 'Fright Fest at the covered parks',
        kicker: 'Admission and haunted-attraction access vary',
        intro: `Check event admission and haunted-attraction access separately at each ${company.shortName} park. Terms depend on the park, event date and ticket or pass product; follow each event’s current official information before buying.`,
        children: C.cardGrid(frightEvents.map((event) => {
          const park = data.parkBySlug.get(event.parkSlug)
          return C.card({
            href: urls.event(event.slug),
            eyebrow: 'Halloween',
            title: `${company.shortName} ${park ? park.shortLabel : ''}`.trim(),
            summary: event.summary,
          })
        }), { columns: 2 }),
      }) : ''}

      ${C.section({
        title: `${data.queue.name} at ${company.shortName}`,
        children: html`
          ${C.callout({
            type: 'money',
            title: 'Prices move constantly — we publish ranges, not today’s number',
            body: `Line-skip products are dynamically priced by date and park, and a ${company.shortName} pass bought for one park is worthless at another. Our [full ${data.queue.name} guide](${urls.guide(data.queue.guideSlug)}) explains the mechanics, the booking windows, and when it is genuinely worth buying.`,
          })}
        `,
      })}

      ${C.relatedLinks([
        { href: data.link.parkRankings, label: 'All ten parks, ranked', summary: 'Where the four Six Flags parks land against Knott’s, SeaWorld and Legoland' },
        data.link.firstTrip ? { href: data.link.firstTrip, label: 'Your first coaster trip', summary: 'The decisions that matter most, in order' } : null,
        data.link.heights ? { href: data.link.heights, label: coverageMode(data) ? 'Recorded height requirements' : 'Every height requirement', summary: `All ${data.parks.length} parks in one table` } : null,
        { href: urls.eventsIndex(), label: 'Halloween events everywhere', summary: 'Fright Fest and every other haunt we cover' },
      ])}
    `

    return {
      url: urls.company(company.slug),
      html: renderPage({
        site,
        page: {
          url: urls.company(company.slug),
          ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
          // The tail leads with the coaster count — numbers lift CTR on
          // "six flags parks" queries — and names the live Fright Fest year.
          // Both assume the events section exists, true for every company
          // in site.json today.
          title: `${company.name} parks compared`,
          titleTail: `: ${coasters.length} ${coverageMode(data) ? 'covered coasters' : 'coasters'} & Fright Fest 2026`,
          description: frightEvents.length
            ? `${parkList.length} ${company.name} parks compared — ${coasters.length} ${coverageMode(data) ? 'current coaster records covered, recorded height rules' : 'roller coasters, every height requirement'}, and Fright Fest 2026 dates and maze-pass costs at each park.`
            : C.truncate(company.tagline, 155),
          trail,
          modified: '2026-09-30',
        },
        body,
        schema: [
          S.itemList(site, { url: urls.company(company.slug), name: `${company.name} theme parks`, items: parkList.map((p) => ({ name: p.name, url: p.url })) }),
        ],
      }),
    }
  }).filter(Boolean)
}

export function resortPages (data) {
  const { site } = data
  return site.resorts.map((resort) => {
    const trail = [{ label: 'Home', href: '/' }, { label: resort.shortName, href: urls.resort(resort.slug) }]
    const parkList = resort.parkList

    const allHeights = parkList.flatMap((p) => p.heightAttractions)
    const body = html`
      ${C.breadcrumbs(trail)}
      ${C.hero({
        eyebrow: resort.location,
        title: resort.name,
        lede: resort.tagline,
        image: data.photo['scene-carousel'],
        meta: [
          { label: 'Theme parks', value: String(parkList.length) },
          { label: coverageMode(data) ? 'Current attractions covered' : 'Attractions', value: String(parkList.reduce((n, p) => n + attractionCoverage(p).currentCount, 0)) },
          { label: 'Height requirements', value: String(allHeights.length) },
          { label: 'Places to eat', value: String(parkList.reduce((n, p) => n + p.dining.length, 0)) },
        ],
        actions: [
          { href: parkList[0] ? parkList[0].url : urls.parksIndex(), label: `Start with ${parkList[0] ? parkList[0].name : 'a park'}`, primary: true },
          { href: data.link.resortVsResort, label: 'Which resort should we pick?' },
        ],
      })}

      ${AEO.resortAeoBlock(resort, data)}

      ${C.section({
        children: html`
          <div class="split">
            <div class="prose prose--lede">${paragraphs(resort.intro)}</div>
            <div>
              ${C.factPanel(resort.practical.map((p) => ({ label: p.title, value: inline(p.body) })), { title: 'The practical bits', columns: 1 })}
            </div>
          </div>
        `,
      })}

      ${C.section({
        tone: 'tint',
        title: `The ${parkList.length} parks`,
        children: C.cardGrid(parkList.map(parkCard), { columns: parkList.length >= 3 ? 2 : 2 }),
      })}

      ${C.section({
        title: 'Height requirements across the resort',
        kicker: 'The question everyone asks first',
        intro: `${coverageMode(data) ? 'Current attraction records covered by this guide at' : 'Every ride at'} ${resort.shortName} with a minimum height, shortest first. Maximum height, accompaniment and other restrictions apply separately; attraction staff decide final eligibility. Sort any column.`,
        children: html`
          ${C.dataTable({
            sortable: true,
            className: `data-table--stack${coverageMode(data) ? ' height-list' : ''}`,
            columns: [
              'Attraction', 'Park', { label: 'Height', align: 'num', sort: 'number' }, 'Type',
            ],
            rows: allHeights
              .slice()
              .sort((a, b) => a.heightIn - b.heightIn || a.name.localeCompare(b.name))
              .map((a) => [
                a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : a.name,
                html`<a href="${a.park.url}">${a.park.shortLabel}</a>`,
                C.heightRequirementCell(a, { centimetres: true, folded: coverageMode(data) }),
                f.attractionType(a.type),
              ]),
          })}
          <p><a class="btn btn--ghost" href="${urls.heightChecker()}">Try the interactive height checker</a></p>
        `,
      })}

      ${C.section({
        title: `${data.queue.name} here`,
        children: html`
          <div class="prose">
            <p>${inline(resort.lightningLaneNote)}</p>
          </div>
          ${C.callout({
            type: 'money',
            title: 'Prices move constantly — we publish ranges, not today’s number',
            body: `${data.queue.name} is dynamically priced by date and park. Any single figure you read anywhere is a snapshot. Our [full ${data.queue.name} guide](${urls.guide(data.queue.guideSlug)}) explains the mechanics, the booking windows, and when it is genuinely worth buying.`,
          })}
          ${C.affiliateBox(site, {
            kind: resort.ticketAffiliate && site.affiliates[resort.ticketAffiliate] ? resort.ticketAffiliate : 'tickets',
            heading: `Where we buy ${resort.shortName} tickets`,
          })}
        `,
      })}

      ${C.relatedLinks([
        data.guideBySlug.has(data.queue.guideSlug) ? { href: urls.guide(data.queue.guideSlug), label: `${data.queue.name}, explained`, summary: 'What each tier buys and when it is worth it' } : null,
        { href: data.link.firstTrip, label: 'Your first trip', summary: 'The five decisions that matter most' },
        { href: data.link.resortVsResort, label: data.compareBySlug.get(data.roleSlug.resortVsResort)?.title || 'Compare the resorts', summary: 'An actual verdict, not a shrug' },
        { href: data.link.heights, label: coverageMode(data) ? 'Recorded height requirements' : 'Every height requirement', summary: `All ${data.parks.length} parks in one table` },
      ])}
    `

    return {
      url: urls.resort(resort.slug),
      html: renderPage({
        site,
        page: {
          url: urls.resort(resort.slug),
          ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
          title: `${resort.name} planning guide`,
          titleTail: ': honest and unofficial',
          description: C.truncate(resort.summary, 155),
          trail,
          modified: '2026-07-01',
        },
        body,
        schema: [
          S.itemList(site, { url: urls.resort(resort.slug), name: `${resort.name} theme parks`, items: parkList.map((p) => ({ name: p.name, url: p.url })) }),
        ],
      }),
    }
  })
}
