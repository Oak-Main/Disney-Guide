/**
 * Event pages.
 *
 * The pattern page is canonical and the year editions are subordinate — the reverse of how every
 * competing site does it. "Not-So-Scary 2026 dates" is the query, but a page built around this
 * year's dates is worthless in fourteen months and gets rewritten from scratch every year. A page
 * built around the pattern accrues links, and the dated block is a component inside it.
 */

import { scopeOf } from '../lib/data.mjs'
import { html, raw, inline, paragraphs } from '../lib/html.mjs'
import { renderPage } from '../templates/layout.mjs'
import { isHollywoodEdition } from '../lib/palette.mjs'
import * as C from '../templates/components.mjs'
import * as SC from '../templates/seasonal-components.mjs'
import * as S from '../lib/schema.mjs'
import * as SS from '../lib/seasonal-schema.mjs'
import { urls } from '../lib/seasonal-data.mjs'
import * as f from '../lib/format.mjs'
import { isSoldOut, soldOutEdition } from '../lib/availability.mjs'

/** Resort slug → label, built per operator. `both` is a scope rather than a resort name. */
function resortLabels (site) {
  const map = Object.fromEntries((site.resorts || []).map((r) => [r.slug, r.name]))
  map.both = (site.resorts || []).length === 2 ? 'Both resorts' : 'All resorts'
  return map
}

/** Shaped for src/lib/seasonal-schema.mjs, which must not reach into loader internals itself. */
function schemaShape (event, edition, labels = {}) {
  return {
    ...event,
    parkName: event.parkInfo ? event.parkInfo.name : null,
    parkUrl: event.parkInfo ? event.parkInfo.url : null,
    resortName: labels[event.resort] || event.resort,
    locality: event.parkInfo ? event.parkInfo.location : null,
    editionUrl: edition ? urls.edition(event.slug, edition.year) : null,
  }
}

function crossLinkTiles (event) {
  return (event.crossLinks || []).filter((l) => l.resolved !== false)
}

/* ------------------------------------------------------------------ *
 * Event pattern page
 * ------------------------------------------------------------------ */

export function eventPage (event, data) {
  const { site } = data
  const labels = resortLabels(site)
  const url = event.url
  const state = event.staleness
  const stale = state.state === 'stale'

  const latest = event.editions.find((e) => e.status === 'announced') || event.editions[0] || null
  // An edition the operator has sold out keeps its dates and published prices and loses the ticket
  // box: "where we buy tickets" under a price that cannot be paid is the one misleading thing here.
  const soldOut = soldOutEdition(event)

  const heroMeta = [
    { label: 'Where', value: event.parkInfo ? event.parkInfo.name : labels[event.resort] || event.resort },
    { label: 'Type', value: SC.categoryLabel(event.category) },
    event.typicalWindow
      ? { label: 'Usually runs', value: `${event.typicalWindow.startsAround} – ${event.typicalWindow.endsAround}` }
      : null,
    SC.pricingMeta(event.pricing),
  ].filter(Boolean)

  const body = html`
    ${C.breadcrumbs(event.breadcrumbTrail)}
    ${C.hero({
      eyebrow: labels[event.resort] || event.resort,
      title: event.h1 || event.name,
      lede: event.summary,
      image: event.heroImage ? data.photo[event.heroImage] : undefined,
      meta: heroMeta,
      aside: SC.freshnessRibbon(event.freshness, state, event.freshness.showVerifiedDay ? event.factCheck?.verified : null),
    })}

    ${C.section({
      children: html`
        ${SC.stalenessBanner(state)}
        ${SC.soldOutBanner(soldOut)}
        ${SC.windowStrip(event.typicalWindow)}
      `,
    })}

    ${C.section({
      title: 'What you get, and what you do not',
      children: SC.getVersusDont(event.whatYouGet, event.whatYouDont),
    })}

    ${event.pricing ? C.section({
      title: 'What it costs',
      tone: 'tint',
      children: html`
        <div class="stack">
          ${event.pricing.model === 'included'
            ? html`
              ${C.callout({
                type: 'money',
                title: 'No separate ticket',
                body: 'This one runs inside normal park hours on regular admission. The cost is the crowding it brings, not a line on your card.',
              })}
              ${Array.isArray(event.pricing.rangeUsd) ? html`
                <p class="price-lead mt-5">${SC.priceRange(event.pricing.rangeUsd, event.pricing.asOf, {
                  label: 'What people actually spend',
                  per: 'per festival item',
                })}</p>` : ''}
              ${event.pricing.notes && event.pricing.notes.length ? C.bulletList(event.pricing.notes) : ''}
            `
            : html`
              <p class="price-lead">${SC.priceRange(event.pricing.rangeUsd, event.pricing.asOf, {
                per: event.pricing.model === 'per-night' ? 'per person, per night' : event.pricing.model === 'per-day' ? 'per person, per day' : '',
              })}</p>
              ${C.factPanel([
                event.pricing.cheapestNights ? { label: 'Cheapest nights', value: event.pricing.cheapestNights } : null,
                event.pricing.priciestNights ? { label: 'Most expensive', value: event.pricing.priciestNights } : null,
              ].filter(Boolean), { columns: 2 })}
              ${event.pricing.notes && event.pricing.notes.length ? C.bulletList(event.pricing.notes) : ''}
            `}
          ${soldOut ? '' : C.affiliateBox(site, { kind: 'tickets' })}
        </div>
      `,
    }) : ''}

    ${C.section({
      title: `How to actually do ${event.shortName || event.name}`,
      children: SC.sectionBlocks(event.strategy),
    })}

    ${event.food && event.food.items && event.food.items.length ? C.section({
      title: 'What to eat',
      intro: event.food.note,
      tone: 'tint',
      children: C.dataTable({
        caption: `Prices checked ${SC.monthLabel(event.freshness.verified)}. Booth menus change between cycles.`,
        columns: [{ label: 'Item' }, { label: 'Where' }, { label: 'Price', align: 'right' }, { label: 'Our take' }],
        rows: event.food.items.map((i) => [i.name, i.where || '—', f.price(i.priceUsd), i.verdict ? inline(i.verdict) : '']),
      }),
    }) : ''}

    ${C.section({ children: SC.verdictPanel(event.verdict) })}

    ${event.editions.length ? C.section({
      title: 'Year by year',
      intro: 'Past editions may lack an exact date list in our archive. For upcoming editions, check the operator calendar when dates are not yet recorded here.',
      children: SC.editionList(event.editions.map((e) => ({ ...e, url: urls.edition(event.slug, e.year) })), { eventUrl: url }),
    }) : ''}

    ${C.faqSection(event.faqs)}

    ${SC.evergreenLinks(crossLinkTiles(event))}

    ${event.relatedEvents.length ? C.relatedLinks(
      event.relatedEvents.map((e) => ({ href: e.url, label: e.name, summary: e.summary })),
      { title: 'Other seasonal events' }
    ) : ''}
  `

  // An Event node needs a real start date. Without confirmed dates this page is honestly an article
  // about a recurring event, so that is what it says it is.
  const eventNode = latest ? SS.event(site, schemaShape(event, latest, labels), latest, { stale }) : null
  const modified = event.factCheck?.verified ?? `${event.freshness.verified}-01`

  return {
    url,
    html: renderPage({
      site,
      page: {
        url,
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-seasonal' } : {}),
        title: event.title || event.name,
        titleTail: event.titleTail,
        description: event.description,
        trail: event.breadcrumbTrail,
        modified,
        ogType: 'article',
      },
      body,
      schema: [
        eventNode || SS.seasonalArticle(site, {
          url,
          title: event.h1 || event.name,
          description: event.summary,
          modified,
          section: 'Events',
        }),
        S.faqPage(site, { url, faqs: event.faqs }),
      ].filter(Boolean),
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Edition page
 * ------------------------------------------------------------------ */

export function editionPage (event, edition, data) {
  const { site } = data
  const labels = resortLabels(site)
  const url = urls.edition(event.slug, edition.year)
  const state = edition.staleness
  const stale = state.state === 'stale'
  const soldOut = isSoldOut(edition)

  const body = html`
    ${C.breadcrumbs(edition.breadcrumbTrail)}
    ${C.hero({
      eyebrow: event.name,
      title: `${event.shortName || event.name} ${edition.year}`,
      lede: soldOut
        ? `Every ${edition.year} date is sold out. What follows is the confirmed record of the run — dates, nights and the prices the operator published — not an offer. The permanent guide to how this event works lives on the [main ${event.shortName || event.name} page](${event.url}).`
        : edition.status === 'announced'
          ? `Confirmed detail for the ${edition.year} run. The permanent guide to how this event works lives on the [main ${event.shortName || event.name} page](${event.url}).`
          : `${edition.year} is not announced. Everything below is either the pattern or the last confirmed cycle, labeled as such — see the [main ${event.shortName || event.name} page](${event.url}) for how the event works.`,
      meta: [
        { label: 'Status', value: soldOut ? 'Sold out' : f.titleize(edition.status || 'expected') },
        edition.nights ? { label: 'Nights', value: String(edition.nights) } : null,
        Array.isArray(edition.priceRangeUsd)
          ? { label: soldOut ? 'Published price' : 'Price', value: `${f.price(edition.priceRangeUsd[0])}–${f.price(edition.priceRangeUsd[1])}` }
          : null,
      ].filter(Boolean),
      aside: SC.freshnessRibbon(edition.freshness, state),
    })}

    ${C.section({
      children: html`
        ${SC.stalenessBanner(state)}
        ${SC.soldOutBanner(edition)}
        ${edition.dates
          ? C.factPanel([{ label: 'Dates', value: edition.dates }], { columns: 1 })
          : C.callout({
            type: 'note',
            title: `${edition.year} dates are not announced`,
            body: `We will not print dates nobody has published. The pattern is on the [main event page](${event.url}); when the operator announces, this page gets the real dates and a confirmed ribbon.`,
          })}
        ${edition.changes && edition.changes.length
          ? html`<div class="mt-5">${C.tipList(edition.changes, { title: `What is different in ${edition.year}`, tone: 'tip' })}</div>`
          : ''}
      `,
    })}

    ${edition.lineup ? C.section({
      title: edition.lineup.heading,
      children: html`
        ${(edition.lineup.intro || []).map((p) => html`<p>${inline(p)}</p>`)}
        ${C.dataTable({ caption: edition.lineup.table.caption, columns: edition.lineup.table.columns, rows: edition.lineup.table.rows })}
        ${(edition.lineup.after || []).map((p) => html`<p>${inline(p)}</p>`)}
      `,
    }) : ''}

    ${C.section({
      title: 'How the event works',
      intro: 'This part does not change year to year, so it is kept in one place.',
      tone: 'tint',
      children: html`
        ${SC.windowStrip(event.typicalWindow)}
        <p class="mt-5"><a class="btn btn--primary" href="${event.url}">Full guide to ${event.shortName || event.name}</a></p>
      `,
    })}

    ${SC.evergreenLinks(crossLinkTiles(event))}
  `

  const eventNode = SS.event(site, schemaShape(event, edition, labels), edition, { stale })

  return {
    url,
    html: renderPage({
      site,
      page: {
        url,
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-seasonal' } : {}),
        // Park-scoped on purpose: several parks on one operator share a shortName (four Fright
        // Fests, three Howl-O-Screams), and "Fright Fest 2026" x4 is four pages splitting one
        // search result. event.title carries the venue; the hero below stays short and human.
        title: `${event.title || event.name} ${edition.year}`,
        titleTail: edition.titleTail ?? (soldOut ? ': All Dates Sold Out' : edition.status === 'announced' ? ': Dates & Prices' : ': What We Know'),
        description: edition.description ?? (soldOut
          ? `Every ${event.name} ${edition.year} date is sold out. The confirmed dates, nights and published pricing of the ${edition.year} run, kept as the record of the season.`
          : `${edition.status === 'announced' ? 'Confirmed' : 'Expected'} detail for ${event.name} ${edition.year} — dates, nights, and pricing, with the confidence level stated on the page.`),
        trail: edition.breadcrumbTrail,
        modified: `${edition.freshness.verified}-01`,
        ogType: 'article',
        // An unannounced edition adds nothing a search engine wants and splits signal from the
        // pattern page, which is the page that should rank.
        noindex: edition.status !== 'announced',
      },
      body,
      schema: [
        eventNode || SS.seasonalArticle(site, {
          url,
          title: `${event.name} ${edition.year}`,
          description: event.summary,
          modified: `${edition.freshness.verified}-01`,
          section: 'Events',
        }),
      ].filter(Boolean),
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Index
 * ------------------------------------------------------------------ */

export function eventsIndex (data) {
  const { site, events } = data
  const url = urls.eventsIndex()
  const trail = [{ label: 'Home', href: urls.home() }, { label: 'Events', href: url }]

  const byResort = (site.resorts || []).map((r) => ({ key: r.slug, label: r.name }))

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: site.brand.name,
      title: `Every seasonal event at the ${site.brand.shortName} parks`,
      lede: 'Parties, festivals, overlays and after-hours events — what each one is, what it costs, and whether it is worth the money. Every page states whether this year is confirmed or still expected.',
      image: data.photo['scene-drop'],
      meta: [
        { label: 'Events tracked', value: String(events.length) },
        { label: 'Resorts', value: String((site.resorts || []).length) },
      ],
    })}

    ${byResort.map((group) => {
      const list = data.eventsByResort.get(group.key) || []
      if (!list.length) return raw('')
      return C.section({
        title: group.label,
        children: C.cardGrid(list.map((e) => SC.eventCard(e, e.staleness)), { columns: 3 }),
      })
    })}

    ${C.section({
      title: 'How to read the confidence labels',
      tone: 'tint',
      children: html`
        ${C.dataTable({
          columns: [{ label: 'Label' }, { label: 'What it means' }, { label: 'What we will state' }],
          rows: [
            [SC.confidencePill({ confidence: 'confirmed', confidenceLabel: 'Confirmed' }), 'Officially announced, with the announcement named on the page.', 'Exact dates and prices.'],
            [SC.confidencePill({ confidence: 'expected', confidenceLabel: 'Expected' }), 'Not announced, but the pattern has held for at least three years.', 'Windows and ranges. Never an exact date.'],
            [SC.confidencePill({ confidence: 'historical', confidenceLabel: 'Last confirmed cycle' }), 'This cycle is unannounced or unclear.', 'Last cycle\'s figures, labeled with their year.'],
          ],
        })}
        <p class="mt-4 muted small">Most competing pages state this year's dates whether or not anyone announced them. That is the practice this labelling exists to avoid.</p>
      `,
    })}
  `

  return {
    url,
    html: renderPage({
      site,
      page: {
        url,
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-seasonal' } : {}),
        title: `Seasonal events at the ${scopeOf(site).parksLabel}`,
        titleTail: ': Dates, Prices, Verdicts',
        description: `Seasonal parties, festivals and after-hours events ${scopeOf(site).venuePhrase} — confirmed date ranges, admission rules and honest verdicts.`,
        trail,
      },
      body,
      schema: [
        S.itemList(site, { url, name: `Seasonal events at the ${scopeOf(site).parksLabel}`, items: events }),
      ].filter(Boolean),
    }),
  }
}
