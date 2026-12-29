import { html, raw, paragraphs, inline } from '../lib/html.mjs'
import { renderPage } from '../templates/layout.mjs'
import * as C from '../templates/components.mjs'
import * as S from '../lib/schema.mjs'
import { urls, attractionCoverage } from '../lib/data.mjs'
import { areaLinks } from '../lib/area-links.mjs'
import { renderParkMap } from '../lib/map.mjs'
import { riderDataPayload } from './tools.mjs'
import * as f from '../lib/format.mjs'
import { isCurrentAttraction, isKnownHeight, eligibilityPayload, heightBandMinimum } from '../lib/eligibility.mjs'
import { isHollywoodEdition } from '../lib/palette.mjs'
import { rideSpecItems } from '../lib/ride-specs.mjs'
import * as AEO from '../lib/aeo.mjs'

const crumbs = (park, ...rest) => [...park.breadcrumbTrail, ...rest]
const coverageMode = (data) => data.operator === 'coasterguide' || data.site.operator === 'coasterguide'
const attractionCountLabel = (data) => coverageMode(data) ? 'Current attractions covered' : 'Attractions'
const directoryLink = (park, data) => coverageMode(data)
  ? `${attractionCoverage(park).currentCount} current attractions covered`
  : `All ${park.attractions.filter(isCurrentAttraction).length} attractions`

function coverageNotice (park, data) {
  if (!coverageMode(data)) return ''
  const counts = attractionCoverage(park)
  return C.callout({
    type: 'note',
    title: 'What this guide covers',
    body: `${data.site.brand.shortName} covers ${counts.currentCount} current attractions at ${park.name} and keeps ${counts.nonCurrentCount} non-current records (${counts.catalogCount} catalog records in total). These counts describe this guide’s coverage, not the park’s complete official inventory. A current catalog record does not confirm availability today: temporary closures and day-of operations are separate. Check the park’s current attraction list and same-day operations before your visit.`,
  })
}

/* ------------------------------------------------------------------ *
 * Park hub
 * ------------------------------------------------------------------ */

export function parkHub (park, data) {
  const { site } = data
  const open = park.attractions.filter(isCurrentAttraction)

  const quickLinks = [
    { href: urls.rides(park), label: directoryLink(park, data), summary: coverageMode(data) ? 'The attractions covered by this guide, sortable and filterable' : 'The complete list, sortable and filterable' },
    park.bestRides ? { href: urls.bestRides(park), label: 'Best rides, ranked', summary: 'An actual ranking, defended one by one' } : null,
    { href: urls.heights(park), label: 'Height requirements', summary: `${park.heightAttractions.length} rides with a minimum height` },
    { href: urls.dining(park), label: 'Where to eat', summary: `${park.dining.length} ${coverageMode(data) ? 'dining records covered' : 'restaurants, carts, and lounges'}` },
    { href: urls.snacks(park), label: 'Best snacks', summary: `${park.food.length} tracked items${park.food.every((item) => item.price != null) ? ' with prices' : '; unknown prices marked unverified'}` },
    { href: urls.map(park), label: coverageMode(data) && !park.map ? 'Guide coverage diagram' : 'Park map', summary: coverageMode(data) ? 'Printable; load and test offline access first' : 'Printable, works offline' },
    { href: urls.accessibility(park), label: 'Accessibility', summary: 'Transfers, rentals, quiet spaces' },
    { href: urls.firstTimer(park), label: 'First-timer guide', summary: 'A plan you can actually follow' },
  ].filter(Boolean)

  const edition = isHollywoodEdition(site)
  const fullDay = park.stats && park.stats.typicalFullDayHours
  const slate = edition ? html`<dl class="hrg-park-slate"><div><dt>Opened</dt><dd>${f.humanDate(park.opened)}</dd></div>${fullDay ? html`<div><dt>A full day is</dt><dd>${park.stats.typicalFullDayHours}</dd></div>` : ''}</dl>` : undefined

  const body = html`${edition ? raw('<div class="hrg-park-page hrg-park-hub">') : ''}
    ${C.breadcrumbs(park.breadcrumbTrail)}
    ${C.hero({
      afterTitle: slate,
      eyebrow: park.resortInfo ? `${park.resortInfo.name} · ${park.location}` : park.location,
      title: park.name,
      lede: park.tagline || park.summary,
      image: edition ? data.photo[park.heroImage] : data.photo[park.heroImage || (park.slug.charCodeAt(0) % 2 ? 'scene-coaster' : 'scene-carousel')],
      meta: [
        edition ? null : { label: 'Opened', value: f.humanDate(park.opened) },
        { label: attractionCountLabel(data), value: String(open.length) },
        { label: 'Height requirements', value: String(park.heightAttractions.length) },
        !edition && park.stats && park.stats.typicalFullDayHours ? { label: 'A full day is', value: park.stats.typicalFullDayHours } : null,
        park.sizeAcres ? { label: 'Size', value: `${park.sizeAcres} acres` } : null,
      ].filter(Boolean),
      actions: [
        { href: urls.firstTimer(park), label: 'Start here: first-timer plan', primary: true },
        { href: urls.heights(park), label: 'Height requirements' },
      ],
    })}

    ${AEO.parkHubAeoBlock(park, data)}

    ${C.section({
      children: html`
        <div class="split">
          <div class="prose prose--lede">
            ${paragraphs(park.intro)}
            ${coverageNotice(park, data)}
            ${C.lastVerified(park.lastVerified, C.reviewLabel(site))}${C.visitNotes(park.visitNotes)}
          </div>
          <div class="split__aside">
            <div data-live-wait="${park.slug}" data-live-weather="${park.slug}" aria-live="polite">
              <p class="live-wait-placeholder">Loading current wait times…</p>
            </div>
            ${C.factPanel([
              { label: 'Best for', value: (park.bestFor || []).join(' · ') },
              { label: 'Less ideal for', value: (park.notIdealFor || []).join(' · ') },
              park.stats && park.stats.minimumDaysRecommended
                ? { label: 'Days needed', value: `${park.stats.minimumDaysRecommended} day${park.stats.minimumDaysRecommended === 1 ? '' : 's'} minimum` }
                : null,
              park.stats && park.stats.tallestRequirement
                ? { label: 'Tallest requirement', value: f.height(park.stats.tallestRequirement) }
                : null,
            ].filter(Boolean), { title: 'At a glance', columns: 1 })}
          </div>
        </div>
      `,
    })}

    ${C.section({
      tone: 'tint',
      title: 'Everything about this park',
      children: C.linkGrid(quickLinks, { columns: 3 }),
    })}

    ${park.headliners.length ? C.section({
      title: 'The rides you plan the day around',
      kicker: 'Headliners',
      intro: 'If you only get a handful of long queues in you, spend them here.',
      children: html`
        ${C.cardGrid(park.headliners.map(C.attractionCard), { columns: 3 })}
        ${park.bestRides ? html`<p class="mt-5"><a class="btn btn--primary" href="${urls.bestRides(park)}">${coverageMode(data) ? 'Our covered rides, ranked' : `All ${park.name} rides, ranked`}</a></p>` : ''}
      `,
    }) : ''}

    ${park.lands.length ? C.section({
      tone: 'tint',
      title: coverageMode(data) ? 'Areas covered by this guide' : 'The lands',
      kicker: `${park.lands.length} ${coverageMode(data) ? 'area records covered' : 'distinct areas'}`,
      intro: coverageMode(data) ? 'These are the area records covered here, with the attraction and dining records currently in our catalog. This is not a count of all official park lands.' : 'Walking order from the entrance. Each land page carries its full attraction and dining list.',
      children: C.cardGrid(park.lands.map((land) => C.card({
        href: land.url,
        eyebrow: land.opened ? `Opened ${land.opened}` : '',
        title: land.name,
        summary: land.summary,
        badges: [
          { label: `${land.attractions.filter(isCurrentAttraction).length} ${coverageMode(data) ? 'attractions covered' : 'attractions'}` },
          land.dining.length ? { label: `${land.dining.length} ${coverageMode(data) ? 'dining records covered' : 'places to eat'}`, tone: coverageMode(data) ? '' : 'good' } : null,
        ].filter(Boolean),
        meta: land.anchorInfo ? [{ label: 'Headliner', value: land.anchorInfo.name }] : [],
      })), { columns: 3 }),
    }) : ''}

    ${park.topFood.length ? C.section({
      title: coverageMode(data) && park.slug === 'magic-mountain' ? 'Food records covered here' : 'What to eat here',
      kicker: 'Food',
      intro: coverageMode(data) && park.slug === 'magic-mountain' ? 'Source-listed items and a clearly marked unverified legacy record. Current prices and firsthand taste reviews are unverified. Mark items on the tracker and they save to your device.' : `Our highest-priority items in ${park.name}. Mark them on the tracker and they save to your device.`,
      children: html`
        <div class="food-grid">${park.topFood.slice(0, 6).map((item) => C.foodCard(item, { tracker: true, site }))}</div>
        <p class="mt-5">
          <a class="btn btn--primary" href="${urls.snacks(park)}">All ${park.food.length} tracked snacks</a>
          <a class="btn btn--ghost" href="${urls.dining(park)}">${coverageMode(data) ? 'Dining coverage guide' : 'Full dining guide'}</a>
        </p>
      `,
    }) : ''}

    ${park.tips && park.tips.length ? C.section({
      tone: 'tint',
      title: 'Things worth knowing before you go',
      children: html`
        <div class="card-grid card-grid--2">
          ${park.tips.map((tip) => C.card({ title: tip.title, summary: tip.body }))}
        </div>
      `,
    }) : ''}

    ${park.gettingThere ? C.section({
      title: 'Getting there',
      children: html`
        <div class="split">
          <div class="prose">
            ${park.gettingThere.parking ? html`<h3>Parking</h3><p>${inline(park.gettingThere.parking)}</p>` : ''}
            ${park.gettingThere.entranceNote ? html`<h3>At the entrance</h3><p>${inline(park.gettingThere.entranceNote)}</p>` : ''}
          </div>
          <div>${C.tipList(park.gettingThere.transportation, { title: 'How to get here', tone: 'plain' })}</div>
        </div>
      `,
    }) : ''}

    ${C.faqSection(park.faqs, { title: `${park.name} questions, answered` })}

    ${C.relatedLinks([
      data.guideBySlug.has(data.queue.guideSlug) ? { href: urls.guide(data.queue.guideSlug), label: `${data.queue.name}, explained`, summary: 'Mechanics, booking windows, and whether to bother' } : null,
      { href: data.link.isItScary, label: 'Is it scary?', summary: 'What actually frightens small children' },
      { href: urls.heightChecker(), label: 'Height checker', summary: 'Recorded height conditions and rules to check' },
      { href: data.link.parkRankings, label: 'Every park, ranked', summary: 'We commit to an order' },
    ])}
  ${edition ? raw('</div>') : ''}`

  return {
    url: park.url,
    html: renderPage({
      site,
      page: {
        url: park.url,
        title: `${park.name} guide`,
        titleTail: ': rides, heights & food',
        titleMax: 60,
        description: C.truncate(park.summary, 155),
        trail: park.breadcrumbTrail,
        modified: `${park.lastVerified || '2026-07'}-01`,
      },
      body,
      schema: [
        S.place(site, park),
        S.itemList(site, { url: park.url, name: `${park.name} headliner attractions`, items: park.headliners }),
        S.faqPage(site, { url: park.url, faqs: park.faqs }),
      ],
      scripts: ['/assets/js/live-park-data.js'],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Ride list
 * ------------------------------------------------------------------ */

export function ridesPage (park, data) {
  const { site } = data
  const trail = crumbs(park, { label: 'Attractions', href: urls.rides(park) })
  const open = park.attractions.filter(isCurrentAttraction)
  const counts = attractionCoverage(park)

  const edition = isHollywoodEdition(site)
  const retirementSourceLabel = coverageMode(data) ? 'Closure source'
    : edition ? 'Universal Orlando’s retirement notice' : 'Disney’s closure announcement'
  const rows = open.map((a) => {
    const name = a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : html`<a href="#${a.slug}">${a.name}</a>`
    const land = a.landInfo ? html`<a href="${a.landInfo.url}">${a.landInfo.name}</a>` : a.landLabel || 'Location unverified'
    const type = f.attractionType(a.type)
    const height = C.heightRequirementCell(a, { disclosure: edition, folded: coverageMode(data) })
    const rest = [
      html`<span data-value="${a.intensity || 0}">${f.intensityLabel(a.intensity)}</span>`,
      html`<span data-value="${a.scary && a.scary.score ? a.scary.score : 0}">${a.scary && a.scary.score ? `${a.scary.score}/5` : '—'}</span>`,
      a.queueLabelShort,
    ]
    return edition ? [name, height, land, type, ...rest] : [name, land, type, height, ...rest]
  })

  const body = html`${edition ? raw('<div class="hrg-park-page hrg-rides-page">') : ''}
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: park.name,
      title: coverageMode(data) ? `Attractions currently covered by ${site.brand.shortName}` : `Every attraction at ${park.name}`,
      lede: coverageMode(data)
        ? `${counts.currentCount} current attraction records at ${park.name}, with height, intensity, scare factor and ${data.queue.name} information. ${counts.nonCurrentCount} non-current records are kept separately below. This directory describes our coverage, not the park’s complete official operating inventory.`
        : `All ${open.length} operating attractions, shows, and experiences — with height, intensity, scare factor, and ${data.queue.name} status for each. Sort any column.`,
      tone: 'compact',
      meta: [
        { label: attractionCountLabel(data), value: String(counts.currentCount) },
        ...(coverageMode(data) ? [
          { label: 'Catalog records', value: String(counts.catalogCount) },
          { label: 'Non-current records', value: String(counts.nonCurrentCount) },
        ] : []),
        { label: 'Height unverified', value: String(park.noHeightAttractions.length) },
        { label: 'Verified minimums', value: String(park.heightAttractions.length) },
        park.anyHeightAttractions.length ? { label: 'Any height', value: String(park.anyHeightAttractions.length) } : null,
        { label: coverageMode(data) ? 'Areas covered' : 'Lands', value: String(counts.areasCovered) },
      ].filter(Boolean),
    })}

    ${C.section({
      children: html`
        ${coverageNotice(park, data)}
        ${C.dataTable({
          sortable: true,
          className: edition ? 'data-table--stack hrg-running-order' : `data-table--stack${coverageMode(data) ? ' height-list height-list--labels' : ''}`,
          attrs: edition ? { role: 'table' } : {},
          sortValues: edition ? open.map(a => ({
            1: eligibilityPayload(a).h ?? 'unverified',
            4: a.intensity || 0,
            5: a.scary && a.scary.score ? a.scary.score : 0,
          })) : undefined,
          caption: 'Tap any column heading to sort. Height is a recorded minimum; maximum height, accompaniment and other rider rules also apply. Attraction staff decide final eligibility.',
          columns: edition ? [
            'Attraction',
            { label: 'Height', align: 'num', sort: 'number' },
            'Land', 'Type',
            { label: 'Intensity', align: 'center', sort: 'number' },
            { label: 'Scare', align: 'center', sort: 'number' },
            data.queue.name,
          ] : [
            'Attraction', 'Land', 'Type',
            { label: 'Height', align: 'num', sort: 'number' },
            { label: 'Intensity', align: 'center', sort: 'number' },
            { label: 'Scare', align: 'center', sort: 'number' },
            data.queue.name,
          ],
          rows,
        })}
        ${C.lastVerified(park.lastVerified, C.reviewLabel(site))}
      `,
    })}

    ${park.closedAttractions.length ? C.section({
      tone: 'tint',
      title: coverageMode(data) ? 'Closed and non-current catalog records' : 'Closed, and what replaced it',
      kicker: 'No longer operating',
      intro: coverageMode(data) ? 'These reference records are excluded from current attraction and height totals. Their recorded status and source notes explain why; a retirement or permanent closure is distinct from a temporary day-of interruption.' : 'These come up constantly in searches and in old guidebooks, so we keep them listed rather than quietly deleting them.',
      children: html`
        ${C.dataTable({
          className: 'data-table--stack',
          columns: ['Attraction', 'Land', 'What happened'],
          rows: park.closedAttractions.map((a) => [
            // Every closed record without its own page is anchored by its slug. Links to these
            // attractions are built as `<rides index>#<slug>`, and the anchor used to exist only
            // when a retirement source was on file, so the rest resolved to the page with no target.
            a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : html`<span id="${a.slug}">${a.name}</span>`,
            a.landInfo ? a.landInfo.name : 'Historical location unverified',
            a.retirementSource ? html`${a.closedNote} <a href="${a.retirementSource}">${retirementSourceLabel}</a>` : inline(a.closedNote || 'Not listed as current in this catalog; check the park for details.'),
          ]),
        })}
      `,
    }) : ''}

    ${park.lands.map((land) => {
      const list = land.attractions.filter(isCurrentAttraction)
      if (!list.length) return ''
      return C.section({
        id: `land-${land.slug}`,
        title: land.name,
        kicker: `${list.length} attraction${list.length === 1 ? '' : 's'}${coverageMode(data) ? ' covered' : ''}`,
        intro: land.summary,
        children: html`
          ${list.map(a => C.attractionInline(a, { decorativeArrow: !edition }))}
          <p class="mt-5"><a class="btn btn--ghost" href="${land.url}">${coverageMode(data) ? 'Our guide to' : 'Everything in'} ${land.name}</a></p>
        `,
      })
    })}

    ${open.filter(a => !a.landInfo && !a.hasPage).map(a => C.section({
      // Every page-less attraction needs its anchored block here: the table above links to
      // `#<slug>`, and a landless record with no landLabel used to render no block at all, so its
      // own row pointed at an anchor the page never created.
      children: C.attractionInline(a),
    }))}${C.relatedLinks([
      park.bestRides
        ? { href: urls.bestRides(park), label: 'Best rides, ranked', summary: 'Which of these are actually worth it' }
        : { href: urls.heights(park), label: `${park.name} height requirements`, summary: 'The full chart' },
      { href: urls.map(park), label: 'Park map', summary: 'See where these actually are' },
      { href: urls.snacks(park), label: 'Best snacks', summary: 'What to eat between rides' },
      { href: urls.firstTimer(park), label: 'First-timer plan', summary: 'The order to do them in' },
    ])}
  ${edition ? raw('</div>') : ''}`

  return {
    url: urls.rides(park),
    html: renderPage({
      site,
      page: {
        url: urls.rides(park),
        title: `${park.shortLabel} rides & attractions`,
        titleTail: coverageMode(data) ? `: ${counts.currentCount} current records covered` : `: all ${open.length}`,
        description: C.truncate(coverageMode(data)
          ? `${site.brand.shortName} covers ${counts.currentCount} current attractions at ${park.name}, with ${counts.nonCurrentCount} non-current records kept separately. Check same-day park availability.`
          : `All ${open.length} ${park.name} attractions with height requirements, intensity, scare factor, and ${data.queue.name} status for every ride, show, and experience.`, 158),
        trail,
        modified: `${park.lastVerified || '2026-07'}-01`,
      },
      body,
      schema: [S.itemList(site, { url: urls.rides(park), name: `${park.name} ${coverageMode(data) ? 'attractions covered by this guide' : 'attractions'}`, items: open })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Attraction detail
 * ------------------------------------------------------------------ */

export function attractionPage (attraction, data) {
  const { site } = data
  const park = attraction.park
  const trail = crumbs(park,
    { label: 'Attractions', href: urls.rides(park) },
    { label: attraction.name, href: attraction.url })

  const current = isCurrentAttraction(attraction)
  const faqs = current ? attraction.faqs : []
  const historical = attraction.status === 'closed'
  const scary = attraction.scary || {}
  const acc = attraction.accessibility || {}
  const related = (attraction.relatedSlugs || [])
    .map((slug) => park.attractionBySlug.get(slug))
    .filter((ride) => ride && isCurrentAttraction(ride))
  const attractionSchema = S.touristAttraction(site, attraction)
  const area = areaLinks({ park, land: attraction.landInfo, self: attraction })
  if (!current) {
    attractionSchema.publicAccess = false
    attractionSchema.description = C.truncate(`Not currently operating. ${attraction.summary}`, 300)
    attractionSchema.additionalProperty = (attractionSchema.additionalProperty || []).map((property) => (
      property.name === 'Minimum height requirement'
        ? { ...property, name: 'Recorded minimum height (not operating)' }
        : property
    ))
    attractionSchema.additionalProperty.push({ '@type': 'PropertyValue', name: 'Operating status', value: 'Not currently operating' })
  }

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: `${park.name}${attraction.landInfo ? ` · ${attraction.landInfo.name}` : ''}`,
      title: attraction.name,
      lede: attraction.summary,
      meta: [
        { label: current ? 'Minimum height' : historical ? 'Former minimum height' : 'Recorded minimum height', value: f.height(attraction.heightIn) },
        !attraction.landInfo ? { label: 'Location', value: historical ? 'Historical location unverified' : 'Location unverified' } : null,
        attraction.durationMinutes != null ? { label: 'Ride length', value: f.duration(attraction.durationMinutes) } : null,
        current ? { label: data.queue.name, value: attraction.queueLabelShort } : null,
        attraction.opened ? { label: 'Opened', value: String(attraction.opened) } : null,
      ].filter(Boolean),
      aside: isHollywoodEdition(site) ? html`
        <div class="hrg-specs">
          ${C.factPanel(rideSpecItems(attraction, site), { title: current ? 'Ride facts' : historical ? 'Historical ride facts' : 'Recorded ride facts', columns: 1 })}
        </div>
        ${C.factSourceNote(attraction.factSources)}
        ${C.lastVerified(attraction.lastVerified, C.reviewLabel(site))}
      ` : html`
        ${C.factPanel([
          { label: 'Type', value: f.attractionType(attraction.type) },
          { label: current ? 'Height' : historical ? 'Former height rule' : 'Recorded height rule', value: f.height(attraction.heightIn), hint: C.heightNoteText(attraction.heightNote) },
          { label: 'Intensity', value: f.intensityLabel(attraction.intensity) },
          { label: 'Motion sickness', value: f.motion(attraction.motionSickness) },
          { label: 'Getting wet', value: f.getsWet(attraction.getsWet) },
          { label: 'Indoor / outdoor', value: f.unslug(attraction.indoorOutdoor || 'mixed') },
          { label: 'Air conditioned', value: attraction.airConditioned ? 'Yes' : 'No' },
          current && attraction.singleRider ? { label: 'Single rider', value: 'Available' } : null,
          current ? { label: 'Rider Switch', value: attraction.riderSwitch ? 'Available' : 'Not offered' } : null,
          attraction.goesUpsideDown ? { label: 'Inversions', value: 'Yes' } : null,
          attraction.goesBackwards ? { label: 'Travels backwards', value: 'Yes' } : null,
        ].filter(Boolean), { title: current ? 'Ride facts' : historical ? 'Historical ride facts' : 'Recorded ride facts', columns: 1 })}
        ${C.lastVerified(attraction.lastVerified, C.reviewLabel(site))}
      `,
    })}

    ${!current ? C.section({
      tone: 'tight',
      children: C.callout({ type: 'warning', title: attraction.status === 'closed' ? 'Closed · preserved reference page' : 'Not currently operating', body: attraction.closedNote || 'This attraction is closed.' }),
    }) : ''}

    ${C.section({
      children: html`
        <div class="split">
          <div>
            <div class="doc-section" id="what-it-is">
              <h2>What it is</h2>
              ${paragraphs(attraction.description)}
            </div>

            ${attraction.experience && attraction.experience.length ? html`
              <div class="doc-section" id="what-riding-is-like">
                <h2>${current ? 'What riding it is actually like' : 'What riding it was like'}</h2>
                ${paragraphs(attraction.experience)}
              </div>` : ''}

            ${scary.score ? html`
              <div class="doc-section" id="is-it-scary">
                <h2>Is ${attraction.name} scary?</h2>
                <p>${inline(scary.notes || '')}</p>
                <div class="meter-grid mt-5">
                  ${C.meter('Overall scare factor', scary.score, 5, 'hot')}
                  ${scary.darkness != null ? C.meter('Darkness', scary.darkness) : ''}
                  ${scary.drops != null ? C.meter('Drops', scary.drops) : ''}
                  ${scary.speed != null ? C.meter('Speed', scary.speed) : ''}
                  ${scary.loudness != null ? C.meter('Loudness', scary.loudness) : ''}
                  ${scary.startles != null ? C.meter('Sudden effects', scary.startles) : ''}
                </div>
                <p class="small muted mt-4">Scores are editorial, on a 1–5 scale, judged against what frightens a typical four- to seven-year-old rather than an adult.</p>
              </div>` : ''}

            <div class="doc-section" id="accessibility">
              <h2>Accessibility</h2>
              ${C.factPanel([
                { label: 'Wheelchair', value: f.transfer(acc.transfer) },
                { label: 'Audio description', value: acc.audioDescription == null ? 'Check with Guest Relations' : acc.audioDescription ? 'Available' : 'Not offered' },
                { label: 'Handheld captioning', value: acc.handheldCaptioning == null ? 'Check with Guest Relations' : acc.handheldCaptioning ? 'Available' : 'Not offered' },
                { label: 'Assistive listening', value: acc.assistiveListening == null ? 'Check with Guest Relations' : acc.assistiveListening ? 'Available' : 'Not offered' },
                { label: 'Sign language', value: acc.signLanguage == null ? 'Check with Guest Relations' : acc.signLanguage ? 'At scheduled performances' : 'Not offered' },
                { label: 'Service animals', value: acc.serviceAnimals ? 'Permitted on board' : 'Must use a kennel or wait with a companion' },
              ], { columns: 1 })}
              ${acc.notes ? html`<p class="mt-4">${inline(acc.notes)}</p>` : ''}
              <p class="small muted"><a href="${urls.accessibility(park)}">Full ${park.name} accessibility guide →</a></p>
            </div>

            ${current ? C.tipList(attraction.tips) : ''}
          </div>

          <div class="split__aside">
            ${current ? C.factPanel([
              attraction.bestTime ? { label: 'Best time to ride', value: attraction.bestTime } : null,
              attraction.typicalWait ? { label: 'Typical wait', value: attraction.typicalWait } : null,
              { label: data.queue.name, value: attraction.queueLabel },
            ].filter(Boolean), { title: 'Timing', columns: 1 }) : ''}
            ${current && attraction.heightIn > 0 ? C.callout({
              type: 'tip',
              title: `Check the ${attraction.heightIn}-inch minimum and other rules`,
              body: `Our [height checker](${urls.heightChecker()}) screens recorded minimums and other verified conditions. Meeting a minimum does not grant permission to ride: maximum height, accompaniment, restraint fit and other restrictions apply separately. Attraction staff make the final eligibility determination.`,
            }) : ''}
            ${current && attraction.hasSeasonalOverlay ? C.seasonalHandoff(attraction.name) : ''}
          </div>
        </div>
      `,
    })}

    ${C.faqSection(faqs, { title: `${attraction.name}: common questions` })}

    ${related.length ? C.relatedLinks(related.map((r) => ({
      href: r.url, label: r.name, summary: r.summary,
    })), { title: `More in ${park.name}` }) : ''}

    ${C.relatedLinks(area.links, { title: area.title })}
  `

  // Question-intent queries ("does X go upside down", "how long is X") land on
  // attraction pages at positions 6-15 without clicking: the summary prose
  // buries the two facts searchers ask about. Front-load the structured
  // answers, and let an optional per-attraction titleTail override carry the
  // answer into the title (same pattern as seasonal event titles).
  const answers = []
  if (attraction.goesUpsideDown === true) answers.push('goes upside down')
  else if (attraction.goesUpsideDown === false) answers.push('never goes upside down')
  if (attraction.durationMinutes != null) answers.push(`runs about ${attraction.durationMinutes} minutes`)
  const answerLead = answers.length ? `${attraction.name} ${answers.join(', ')}. ` : ''

  return {
    url: attraction.url,
    html: renderPage({
      site,
      page: {
        url: attraction.url,
        // The park must appear in the title: Space Mountain, Haunted Mansion, Pirates and a dozen
        // others exist at both resorts, and undifferentiated titles cannibalise each other.
        title: `${attraction.name} (${park.shortLabel})`,
        titleTail: current ? attraction.titleTail ?? (attraction.heightIn ? ': height & scares' : ': is it scary?') : ': not currently operating',
        titleMax: 60,
        description: C.truncate(`${!current ? 'Not currently operating; preserved for reference. ' : answerLead}${attraction.summary} ${current ? attraction.heightIn === 0 ? `No minimum height at ${park.name}.` : isKnownHeight(attraction.heightIn) ? `Minimum height ${attraction.heightIn} inches at ${park.name}.` : `Height requirement unverified at ${park.name}.` : ''}`, 155),
        trail,
        modified: `${attraction.lastVerified || '2026-07'}-01`,
        ogType: 'article',
      },
      body,
      schema: [
        attractionSchema,
        S.faqPage(site, { url: attraction.url, faqs }),
      ],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Land page
 * ------------------------------------------------------------------ */

export function landPage (land, data) {
  const { site } = data
  const park = land.park
  const trail = crumbs(park, { label: land.name, href: land.url })
  const open = land.attractions.filter(isCurrentAttraction)

  const edition = isHollywoodEdition(site)

  const body = html`${edition ? raw('<div class="hrg-park-page hrg-land-page">') : ''}
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: park.name,
      title: land.name,
      lede: land.summary,
      tone: 'compact',
      meta: [
        land.opened ? { label: 'Opened', value: String(land.opened) } : null,
        { label: attractionCountLabel(data), value: String(open.length) },
        { label: coverageMode(data) ? 'Dining records covered' : 'Places to eat', value: String(land.dining.length) },
        land.anchorInfo ? { label: 'Headliner', value: land.anchorInfo.name } : null,
      ].filter(Boolean),
    })}

    ${C.section({
      children: html`
        <div class="split">
          <div class="prose prose--lede">
            ${paragraphs(land.description)}${land.attractions.filter(a => !a.isOpen && a.retirementSource).map(a => html`
              <p id="${a.slug}"><a href="${a.url}">${a.name}</a> · ${a.closedNote}</p>`)}
            ${coverageNotice(park, data)}
            ${land.vibe ? C.callout({ type: 'note', title: 'What it feels like standing here', body: land.vibe }) : ''}
          </div>
          <div class="split__aside">
            ${land.highlights && land.highlights.length ? C.tipList(land.highlights, { title: 'Do not miss' }) : ''}
            ${land.tips && land.tips.length ? C.tipList(land.tips, { title: `${land.name} tips` }) : ''}
          </div>
        </div>
      `,
    })}

    ${open.length ? C.section({
      tone: 'tint',
      title: `${coverageMode(data) ? 'Attractions covered in' : 'Attractions in'} ${land.name}`,
      intro: coverageMode(data) ? 'This list covers current catalog records in this area. It is not a complete official inventory or a same-day availability report.' : '',
      children: edition ? html`<div class="hrg-running-list">${open.map(a => C.attractionInline(a, { decorativeArrow: false }))}</div>` : html`${open.map(C.attractionInline)}`,
    }) : ''}

    ${land.dining.length ? C.section({
      title: `${coverageMode(data) ? 'Dining records covered in' : 'Eating in'} ${land.name}`,
      intro: coverageMode(data) ? 'These are catalog records, including any clearly marked unverified legacy venues. This is not a complete dining inventory or confirmation of current operation.' : '',
      children: C.cardGrid(land.dining.map((d) => C.diningCard(d, { site })), { columns: 3 }),
    }) : ''}

    ${land.food.length ? C.section({
      tone: 'tint',
      title: coverageMode(data) && park.slug === 'magic-mountain' ? 'Snack and meal records covered' : 'Snacks worth stopping for',
      children: html`<div class="food-grid">${land.food.slice(0, 6).map((item) => C.foodCard(item, { tracker: true, site }))}</div>`,
    }) : ''}

    ${C.relatedLinks([
      { href: urls.map(park), label: `${park.name} map`, summary: 'See where this land sits' },
      { href: urls.rides(park), label: coverageMode(data) ? 'Covered attractions' : 'All attractions', summary: coverageMode(data) ? `Our current catalog for ${park.name}` : `Every ride in ${park.name}` },
      ...park.lands.filter((l) => l.slug !== land.slug).slice(0, 2).map((l) => ({ href: l.url, label: l.name, summary: l.summary })),
    ], { title: 'Nearby' })}
  ${edition ? raw('</div>') : ''}`

  return {
    url: land.url,
    html: renderPage({
      site,
      page: {
        url: land.url,
        // "at <park>" reads better, but fitTitle trims at the first separator when a title runs
        // long, and on a long land name that cut the park off the end. The parenthetical form is
        // the part fitTitle preserves, so over-length land titles fall back to it and keep the park.
        title: `${land.name} at ${park.shortLabel}`.length <= 60
          ? `${land.name} at ${park.shortLabel}`
          : `${land.name} (${park.shortLabel})`,
        titleMax: 60,
        description: C.truncate(`${land.summary} ${open.length} attractions${coverageMode(data) ? ' covered by this guide' : ''} and ${land.dining.length} ${coverageMode(data) ? 'dining records covered' : 'places to eat'}.`, 155),
        trail,
        modified: `${park.lastVerified || '2026-07'}-01`,
      },
      body,
      schema: [S.itemList(site, { url: land.url, name: `${land.name} attractions`, items: open })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Height requirements
 * ------------------------------------------------------------------ */

export function heightsPage (park, data) {
  const { site } = data
  const riderPayload = riderDataPayload(data)
  const trail = crumbs(park, { label: 'Height requirements', href: urls.heights(park) })
  const thresholds = [...new Set(park.heightAttractions.map(heightBandMinimum))].sort((a, b) => a - b)

  const anyHeight = park.anyHeightAttractions
  const anyHeightLede = anyHeight.length ? `${anyHeight.length} ${anyHeight.length === 1 ? 'is' : 'are'} listed by the park as open to any height. ` : ''

  // CoasterReady states every current ride's height rule, so a park can have no unverified rides left.
  const unverified = park.noHeightAttractions.length
  const attractionsWord = (count) => (count === 1 ? 'attraction' : 'attractions')
  const bandName = (a, threshold) => (data.operator === 'coasterguide' && a.accompaniedBelowIn > threshold
    ? `${a.name} (with a supervising companion below ${a.accompaniedBelowIn}")`
    : a.name)
  const hasMeasuredCompanion = park.heightAttractions.some((a) => a.companionMinimum)
  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: park.name,
      title: `${park.name} height requirements`,
      lede: `${park.heightAttractions.length} attractions have a verified numerical minimum here. ${anyHeightLede}${unverified ? `${unverified} ${unverified === 1 ? 'has' : 'have'} no verified figure recorded; check ${unverified === 1 ? 'it' : 'those'} with the park before promising a rider.` : 'Confirm the posted rule at the park before promising a rider.'}`,
      tone: 'compact',
      meta: [
        { label: 'Shortest requirement', value: thresholds.length ? f.height(thresholds[0]) : '—' },
        { label: 'Tallest requirement', value: thresholds.length ? f.height(thresholds[thresholds.length - 1]) : '—' },
        anyHeight.length ? { label: 'Any height', value: `${anyHeight.length} ${attractionsWord(anyHeight.length)}` } : null,
        { label: 'Height unverified', value: `${unverified} ${attractionsWord(unverified)}` },
      ].filter(Boolean),
      actions: [{ href: urls.heightChecker(), label: 'Open the height checker', primary: true }],
    })}

    ${C.section({
      children: html`
        <div class="rider-watch" data-rider-watch hidden></div>
        ${C.dataTable({
          sortable: true,
          className: `data-table--stack${coverageMode(data) ? ' height-list height-list--labels' : ''}`,
          attrs: { 'data-heights-table': '' },
          caption: `Current ${park.name} attractions with verified minimums, shortest first. Maximum height, accompaniment and other rider restrictions apply separately; attraction staff decide final eligibility.`,
          columns: [
            'Attraction',
            { label: 'Height', align: 'num', sort: 'number' },
            'Land', 'Type',
            { label: 'Intensity', align: 'center', sort: 'number' },
            data.queue.name,
          ],
          rows: park.heightAttractions.map((a) => [
            a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : a.name,
            C.heightRequirementCell(a, { centimetres: true, folded: coverageMode(data) }),
            a.landInfo ? html`<a href="${a.landInfo.url}">${a.landInfo.name}</a>` : a.landLabel || '—',
            f.attractionType(a.type),
            html`<span data-value="${a.intensity || 0}">${f.intensityLabel(a.intensity)}</span>`,
            a.queueLabelShort,
          ]),
        })}
        ${C.lastVerified(park.lastVerified, C.reviewLabel(site))}
      `,
    })}

    ${C.section({
      tone: 'tint',
      title: 'What can my child ride?',
      kicker: 'By height',
      intro: 'Each band counts verified numerical minimums met at that height. ' +
        (hasMeasuredCompanion ? 'Rides with recorded companion measurements use the solo threshold here. See the table for accompanied minimums. ' : '') +
        'A minimum alone does not establish permission: maximum height, accompanied-rider and other restrictions apply separately.',
      children: html`
        ${thresholds.map((threshold) => {
          const unlocked = park.heightAttractions.filter((a) => heightBandMinimum(a) <= threshold)
          const blocked = park.heightAttractions.filter((a) => heightBandMinimum(a) > threshold)
          const justUnlocked = park.heightAttractions.filter((a) => heightBandMinimum(a) === threshold)
          return html`
            <div class="doc-section" id="height-${threshold}">
              <h2>At ${threshold} inches (${Math.round(threshold * 2.54)}cm)</h2>
              <p>A child who measures ${threshold} inches meets <strong>${unlocked.length}</strong> of the ${park.heightAttractions.length} verified numerical minimums at ${park.name}.${anyHeight.length ? ` The ${anyHeight.length} any-height ${attractionsWord(anyHeight.length)} listed below ${anyHeight.length === 1 ? 'is' : 'are'} open at this height too${anyHeight.some((a) => a.accompaniedBelowIn > threshold) ? ', some only with a supervising companion' : ''}.` : ''}${unverified ? ` Another ${unverified} ${attractionsWord(unverified)} ${unverified === 1 ? 'has' : 'have'} no verified height figure here; check ${unverified === 1 ? 'it' : 'them'} with the park.` : ''}</p>
              <p><strong>Minimum first met at this height:</strong> ${f.list(justUnlocked.map((a) => bandName(a, threshold)))}.</p>
              ${blocked.length
                ? html`<p><strong>Still too short for:</strong> ${f.list(blocked.map((a) => `${a.name} (${heightBandMinimum(a)}")`))}.</p>`
                : html`<p>At ${threshold} inches your child meets every <strong>verified numerical minimum</strong> listed here. Check any unverified restrictions and other rider rules with the park.</p>`}
            </div>
          `
        })}
      `,
    })}

    ${anyHeight.length ? C.section({
      title: 'Attractions open to any height',
      kicker: `${anyHeight.length} of them`,
      intro: 'The park’s own pages list these as any height. Age, accompaniment, transfer and restraint rules can still apply; attraction staff decide.',
      children: C.dataTable({
        sortable: true,
        className: 'data-table--stack',
        columns: ['Attraction', 'Land', 'Type', { label: 'Scare factor', align: 'center', sort: 'number' }],
        rows: anyHeight.map((a) => [
          html`${a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : a.name}${a.accompaniedBelowIn ? html` <span class="small muted">(companion required below ${a.accompaniedBelowIn}")</span>` : ''}`,
          a.landInfo ? a.landInfo.name : '—',
          f.attractionType(a.type),
          html`<span data-value="${a.scary && a.scary.score ? a.scary.score : 0}">${a.scary && a.scary.score ? `${a.scary.score}/5` : '—'}</span>`,
        ]),
      }),
    }) : ''}

    ${unverified ? C.section({
      title: `Attractions with no verified height figure`,
      kicker: `${park.noHeightAttractions.length} of them`,
      intro: 'These attractions have no numerical minimum verified in this guide. Some may have no height rule, while others have an unverified restriction. Check the park’s current rules before planning a ride.',
      children: html`
        ${C.dataTable({
          sortable: true,
          className: 'data-table--stack',
          columns: ['Attraction', 'Land', 'Type', { label: 'Scare factor', align: 'center', sort: 'number' }],
          rows: park.noHeightAttractions.map((a) => [
            a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : a.name,
            a.landInfo ? a.landInfo.name : '—',
            f.attractionType(a.type),
            html`<span data-value="${a.scary && a.scary.score ? a.scary.score : 0}">${a.scary && a.scary.score ? `${a.scary.score}/5` : '—'}</span>`,
          ]),
        })}
      `,
    }) : ''}

    ${C.section({
      tone: 'tint',
      title: 'How measuring actually works',
      children: html`
        <div class="prose">
          <p>Ask Guest Relations for current height-measurement and wristband procedures. A wristband does not guarantee that later measurements or checks will be skipped.</p>
          <p>Attraction staff make the final eligibility determination. Meeting a minimum alone does not establish permission to ride: any maximum height, accompanied-rider requirement, restraint fit and other posted restrictions apply separately.</p>
          <p>Use an honest home measurement for planning, and follow the park’s measurement instructions when you arrive.</p>
        </div>
        ${C.callout({
          type: 'tip',
          title: 'Measure at home first, honestly',
          body: 'Stand straight against a wall with a book flat on the head and record the measurement accurately. Round down rather than promising a borderline ride. Confirm the park’s current measurement procedure with Guest Relations.',
        })}
      `,
    })}

    ${C.relatedLinks([
      { href: urls.heightChecker(), label: 'Interactive height checker', summary: `All ${data.parks.length} parks, one slider` },
      { href: urls.myRiders(), label: 'My Riders', summary: 'Save your children once; every height table labels itself' },
      { href: data.link.heights, label: 'Every height requirement', summary: 'The master table' },
      { href: data.link.riderSwitch, label: 'Rider switch explained', summary: 'How adults still ride when a child cannot' },
      { href: data.link.isItScary, label: 'Is it scary?', summary: 'Height is not the only limit' },
    ])}

    <script type="application/json" id="rider-data">${raw(JSON.stringify(riderPayload))}</script>
  `

  return {
    url: urls.heights(park),
    html: renderPage({
      site,
      page: {
        url: urls.heights(park),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
        title: `${park.shortLabel} height requirements`,
        titleTail: ' (2026)',
        description: `${park.heightAttractions.length} verified numerical height minimums at ${park.name}, with rider-height bands and unverified attractions clearly separated. Check current rules with the park.`,
        trail,
        modified: `${park.lastVerified || '2026-07'}-01`,
      },
      body,
      scripts: ['/assets/js/rider-profiles.js'],
      schema: [S.itemList(site, { url: urls.heights(park), name: `${park.name} height requirements`, items: park.heightAttractions })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Accessibility
 * ------------------------------------------------------------------ */

export function accessibilityPage (park, data) {
  const { site } = data
  const a = park.accessibility || {}
  const accessNotes = park.map?.accessNotes
  const mobilityNotes = [...(a.mobilityNotes || [])]
  const reliefAreas = [...(a.serviceAnimalRelief || [])]
  if (accessNotes) {
    mobilityNotes.push(accessNotes.walkway)
    reliefAreas.push(accessNotes.relief)
  }
  const trail = crumbs(park, { label: 'Accessibility', href: urls.accessibility(park) })

  // Grouped by what the attraction requires. Built from the data rather than a fixed key list, so
  // an unexpected transfer value shows up on the page instead of quietly vanishing from it.
  const transferGroups = { 'wheelchair-accessible': [], 'ecv-transfer': [], 'must-transfer': [], 'must-walk': [] }
  for (const attraction of park.attractions.filter(isCurrentAttraction)) {
    if (coverageMode(data) && !attraction.accessibility?.transfer) continue
    const key = attraction.accessibility?.transfer || 'must-transfer'
    ;(transferGroups[key] = transferGroups[key] || []).push(attraction)
  }

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: park.name,
      title: `${park.name} accessibility`,
      lede: 'Transfers, rentals, quiet spaces, and the sensory details nobody puts on an official page — laid out so you can plan the day rather than discover problems at the queue.',
      tone: 'compact',
    })}

    ${C.section({
      children: html`
        <div class="split">
          <div class="prose prose--lede">${paragraphs(a.intro)}</div>
          <div class="split__aside">
            ${C.factPanel([
              a.wheelchairRental ? { label: 'Wheelchair rental', value: a.wheelchairRental.available ? a.wheelchairRental.location : 'Not available', hint: a.wheelchairRental.priceNote } : null,
              a.ecvRental ? { label: 'ECV rental', value: a.ecvRental.available ? a.ecvRental.location : 'Not available', hint: a.ecvRental.priceNote } : null,
              a.strollerRental ? { label: 'Stroller rental', value: a.strollerRental.available ? a.strollerRental.location : 'Not available', hint: a.strollerRental.priceNote } : null,
            ].filter(Boolean), { title: 'Rentals in this park', columns: 1 })}
            ${a.sourceReview ? C.lastVerified(a.sourceReview.date, a.sourceReview.label) : ''}
            ${C.lastVerified(park.lastVerified, a.sourceReview ? `Park-wide ${C.reviewLabel(site).toLowerCase()}` : C.reviewLabel(site))}
          </div>
        </div>
      `,
    })}

    ${C.section({
      tone: 'tint',
      title: 'Which rides you can stay seated for',
      intro: 'Grouped by what the attraction requires. Where a transfer is needed, plan for who does the lifting before you join the queue.',
      children: html`
        ${Object.entries(transferGroups).filter(([, list]) => list.length).map(([key, list]) => html`
          <div class="doc-section" id="transfer-${key}">
            <h2>${f.transfer(key)} <span class="muted small">(${list.length})</span></h2>
            <ul class="ride-chiplist">
              ${list.map((x) => html`<li>${x.name}</li>`)}
            </ul>
          </div>
        `)}
      `,
    })}

    ${C.section({
      children: html`
        <div class="split split--even">
          <div>
            ${a.sensoryNotes && a.sensoryNotes.length ? C.tipList(a.sensoryNotes, { title: 'Sensory notes' }) : ''}
            ${C.tipList(mobilityNotes, { title: 'Mobility notes' })}
          </div>
          <div>
            ${a.visionHearingNotes && a.visionHearingNotes.length ? C.tipList(a.visionHearingNotes, { title: 'Vision and hearing' }) : ''}
            ${a.companionRestrooms && a.companionRestrooms.length ? C.tipList(a.companionRestrooms, { title: 'Companion restrooms' }) : ''}
            ${C.tipList(reliefAreas, { title: 'Service animal relief areas' })}
          </div>
        </div>
      `,
    })}

    ${a.quietSpaces && a.quietSpaces.length ? C.section({
      tone: 'tint',
      title: a.quietSpacesTitle || 'Where to go when it is too much',
      intro: a.quietSpacesIntro || 'Real places in this park to sit down, cool off, and lower the volume.',
      children: C.cardGrid(a.quietSpaces.map((q) => C.card({
        title: q.name, eyebrow: q.where, summary: q.note,
      })), { columns: 3 }),
    }) : ''}

    ${site.notes && site.notes.accessibility ? C.section({
      children: C.callout({
        type: 'warning',
        title: site.notes.accessibility.title,
        body: site.notes.accessibility.body,
      }),
    }) : ''}

    ${C.relatedLinks([
      { href: data.link.accessibility, label: 'Accessibility, explained', summary: 'Every park, in depth' },
      { href: data.link.riderSwitch, label: 'Rider switch', summary: 'Everyone rides, nobody queues twice' },
      { href: data.link.motionSickness, label: 'Motion sickness guide', summary: 'Which rides trigger which kind' },
      { href: urls.map(park), label: `${park.name} map`, summary: 'Plan the walking distances' },
    ])}
  `

  return {
    url: urls.accessibility(park),
    html: renderPage({
      site,
      page: {
        url: urls.accessibility(park),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
        title: `${park.shortLabel} accessibility guide`,
        titleTail: '',
        description: `Wheelchair and ECV rentals, ride transfer requirements, quiet spaces, and sensory notes for ${park.name}. Written for planning, not for reassurance.`,
        trail,
        modified: `${park.lastVerified || '2026-07'}-01`,
      },
      body,
    }),
  }
}

/* ------------------------------------------------------------------ *
 * First-timer guide
 * ------------------------------------------------------------------ */

export function firstTimerPage (park, data) {
  const { site } = data
  const ft = park.firstTimer || {}
  const trail = crumbs(park, { label: 'First-timer guide', href: urls.firstTimer(park) })

  const timeline = (items, title) => (items && items.length ? html`
    <div class="doc-section">
      <h2>${title}</h2>
      <div class="timeline">
        ${items.map((item) => html`
          <div class="timeline__item">
            <p class="timeline__time">${item.time}</p>
            <p class="timeline__body">${inline(item.body)}</p>
          </div>
        `)}
      </div>
    </div>
  ` : '')

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: park.name,
      title: `${park.name} for first-timers`,
      lede: 'A plan, not a list of adjectives. What to sort before you go, what order to do things in, and the mistakes that cost first-timers two hours a day.',
      tone: 'compact',
      actions: [
        { href: urls.rides(park), label: coverageMode(data) ? 'See covered attractions' : 'See every attraction', primary: true },
        { href: urls.map(park), label: 'Printable map' },
      ],
    })}

    ${C.section({
      children: html`
        <div class="doc-layout">
          <div>
            <div class="prose prose--lede">${C.visitNotes(park.visitNotes?.filter(note => note.showInFirstTimer), { boxed: true })}
              ${ft.planHeading ? html`<h2>${ft.planHeading}</h2>` : ''}
              ${paragraphs(ft.intro)}</div>

            ${ft.ifYouOnlyHaveOneDay && ft.ifYouOnlyHaveOneDay.length ? html`
              ${C.keyPoints(ft.ifYouOnlyHaveOneDay, ft.planHeading ? 'One day during the regular season' : 'If you only have one day, do exactly this')}
            ` : ''}

            ${ft.beforeYouGo && ft.beforeYouGo.length ? html`
              <div class="doc-section">
                <h2>Before you go</h2>
                <div class="card-grid card-grid--2">
                  ${ft.beforeYouGo.map((item) => C.card({ title: item.title, summary: item.body }))}
                </div>
              </div>` : ''}

            ${timeline(ft.morningPlan, 'The morning')}
            ${timeline(ft.middayPlan, 'The middle of the day')}
            ${timeline(ft.eveningPlan, 'The evening')}

            ${ft.rookieMistakes && ft.rookieMistakes.length ? html`
              <div class="doc-section">
                <h2>Mistakes first-timers make</h2>
                ${C.bulletList(ft.rookieMistakes)}
              </div>` : ''}

            ${C.affiliateBox(site, {
              kind: park.resortInfo && park.resortInfo.ticketAffiliate && site.affiliates[park.resortInfo.ticketAffiliate] ? park.resortInfo.ticketAffiliate : 'tickets',
              heading: 'Tickets, honestly',
              body: 'Parks do not discount their own tickets. Authorized resellers do, by a little, and the savings are real on multi-day tickets. We use this one; it is where our own money goes.',
            })}
          </div>
          <aside class="doc-layout__aside">
            ${C.factPanel([
              park.stats && park.stats.typicalFullDayHours ? { label: 'Plan for', value: park.stats.typicalFullDayHours } : null,
              park.stats && park.stats.minimumDaysRecommended ? { label: 'Days needed', value: `${park.stats.minimumDaysRecommended}` } : null,
              { label: attractionCountLabel(data), value: String(attractionCoverage(park).currentCount) },
              { label: coverageMode(data) ? 'Headliners covered' : 'Headliners', value: String(park.headliners.length) },
            ].filter(Boolean), { title: park.name, columns: 1 })}
            ${C.linkGrid([
              { href: urls.heights(park), label: 'Height requirements' },
              { href: urls.snacks(park), label: 'Best snacks' },
              { href: urls.dining(park), label: 'Where to eat' },
              { href: urls.accessibility(park), label: 'Accessibility' },
            ], { columns: 1 })}
          </aside>
        </div>
      `,
    })}

    ${C.relatedLinks([
      { href: data.link.firstTrip, label: 'Your first trip', summary: 'The resort-level decisions' },
      { href: data.link.ropeDrop, label: 'Rope drop strategy', summary: 'What being early actually buys' },
      data.guideBySlug.has(data.queue.guideSlug) ? { href: urls.guide(data.queue.guideSlug), label: data.queue.name, summary: 'Worth it here, or not' } : null,
      { href: data.link.whatToPack, label: 'What to pack', summary: 'The bag that survives a full day' },
    ])}
  `

  return {
    url: urls.firstTimer(park),
    html: renderPage({
      site,
      page: {
        url: urls.firstTimer(park),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
        title: `${park.shortLabel} first-timer guide`,
        titleTail: ': a plan that works',
        description: `A hour-by-hour first-visit plan for ${park.name}: what to book, what order to ride, where to eat, and the rookie mistakes that cost you two hours.`,
        trail,
        modified: `${park.lastVerified || '2026-07'}-01`,
        ogType: 'article',
      },
      body,
      schema: [S.article(site, {
        url: urls.firstTimer(park),
        title: `${park.name} first-timer guide`,
        description: park.summary,
        modified: `${park.lastVerified || '2026-07'}-01`,
        section: 'Planning',
      })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Map
 * ------------------------------------------------------------------ */

export function mapPage (park, data) {
  const { site } = data
  const trail = crumbs(park, { label: 'Map', href: urls.map(park) })
  const rendered = renderParkMap(park)
  const coverageDiagram = coverageMode(data) && rendered && rendered.synthetic

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: park.name,
      title: coverageDiagram ? `${park.name} guide coverage diagram` : `${park.name} map`,
      lede: coverageDiagram
        ? 'An illustrative diagram of the areas currently covered by this guide. It does not establish their physical positions, walking directions or the park’s complete official layout. Use the current official park map for navigation.'
        : rendered && rendered.synthetic
        ? 'A schematic showing how the lands sit relative to one another and the entrance. Drawn by us, prints on one page, and works with the network off.'
        : 'Drawn by us in the style of a mid-century illustrated park plate — no clutter, no ads baked into the image, every marker clickable. Download it, print it, and it still works with the network off.',
      tone: 'compact',
      actions: [
        { href: urls.rides(park), label: coverageMode(data) ? 'Covered attractions' : 'Every attraction', primary: true },
        { href: urls.snacks(park), label: 'Snacks by land' },
      ],
    })}

    ${C.section({
      wide: true,
      children: html`
        <div class="split">
          <div>
            <div class="parkmap-wrap">
              ${rendered ? rendered.svg : html`<p class="muted">Map coming soon for this park.</p>`}
            </div>
            <div class="map-legend" aria-hidden="true">
              ${[
                ['var(--accent)', 'var(--accent)', 'Headliner attraction'],
                ['var(--surface)', 'var(--ink)', 'Other attraction'],
                ['var(--brand-2)', 'var(--brand-2)', 'Notable food'],
                ['var(--brand)', 'var(--brand)', 'Entrance'],
              ].map(([fill, stroke, label]) => html`
                <span>
                  <svg viewBox="0 0 12 12" width="12" height="12" focusable="false"><circle cx="6" cy="6" r="5" fill="${fill}" stroke="${stroke}" stroke-width="2"/></svg>
                  ${label}
                </span>
              `)}
            </div>
            <div class="mt-4" data-print-hide>
              <button class="btn btn--ghost btn--small" type="button" data-map-zoom="in">Zoom in</button>
              <button class="btn btn--ghost btn--small" type="button" data-map-zoom="out">Zoom out</button>
              <button class="btn btn--ghost btn--small" type="button" data-map-reset hidden>Reset</button>
              <button class="btn btn--ghost btn--small" type="button" data-map-print>Print this map</button>
              <a class="btn btn--ghost btn--small" href="${urls.mapSvg(park)}" download>Download SVG</a>
              ${park.hasMapPng ? html`<a class="btn btn--ghost btn--small" href="${urls.mapPng(park)}" download>Download PNG</a>` : ''}
            </div>
            ${park.map?.accessNotes ? html`<p>${park.map.accessNotes.walkway} ${park.map.accessNotes.relief} <a href="${park.map.accessNotes.source}">Disney’s construction updates</a></p>` : ''}<p class="map-attribution">
              ${coverageDiagram
                ? html`Original illustrative diagram by ${site.brand.name}, arranged from this guide’s area records rather than surveyed geographic positions.`
                : html`Original artwork by ${site.brand.name}, drawn from open geographic data including data © OpenStreetMap contributors, available under the Open Database Licence.`}
              The styling uses generic cartographic devices${coverageDiagram ? ' — ribbon title and ruled frame —' : ' — compass rose, ribbon title and ruled frame —'}
              and is not traced from, measured against, or styled after any official park map.
              Positions are schematic and not to scale. This is not an official park map.
              ${site.legal.shortDisclaimer}
            </p>
          </div>
          <div class="split__aside">
            ${coverageMode(data) && park.officialMapUrl ? C.callout({
              type: 'note',
              title: 'Navigate with the current official park map',
              body: `Use the [official ${park.name} Park Map & Directions page](${park.officialMapUrl}) for the current park guide and navigation. Our diagram shows guide coverage and does not confirm today’s availability.`,
            }) : ''}
            ${C.factPanel(park.lands.map((land) => ({
              label: land.name,
              value: html`<a href="${land.url}" data-land-link="${land.slug}">${land.attractions.filter(isCurrentAttraction).length} ${coverageMode(data) ? 'attractions covered' : 'attractions'}</a>`,
              hint: land.anchorInfo ? `Headliner: ${land.anchorInfo.name}` : null,
            })), { title: coverageMode(data) ? 'Areas covered' : 'The lands', columns: 1 })}
            ${C.callout({
              type: 'tip',
              title: 'Save it before you go',
              body: coverageMode(data)
                ? 'Open this page online and let caching finish, then test the diagram and your [food list](/tools/food-tracker/) offline on your device. Browser storage limits, private browsing or clearing site data can remove saved copies. Download the SVG or print a copy as another option.'
                : 'Open this page once on the hotel WiFi and it stays available on your phone with no signal at all — as does your saved [food list](/tools/food-tracker/).',
            })}
          </div>
        </div>
      `,
    })}

    ${C.relatedLinks([
      { href: urls.rides(park), label: coverageMode(data) ? 'Covered attractions' : 'All attractions', summary: coverageMode(data) ? 'Our current attraction catalog' : 'The full list' },
      { href: urls.dining(park), label: 'Where to eat', summary: 'By land' },
      { href: urls.accessibility(park), label: 'Accessibility', summary: 'Distances and transfers' },
      { href: urls.firstTimer(park), label: 'First-timer plan', summary: 'A route through the park' },
    ])}
  `

  return {
    url: urls.map(park),
    html: renderPage({
      site,
      page: {
        url: urls.map(park),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
        title: coverageDiagram ? `${park.shortLabel} guide coverage diagram` : `${park.shortLabel} map`,
        titleTail: coverageMode(data) ? ' (printable; cache for offline access)' : ' (printable & offline)',
        description: coverageMode(data)
          ? `A printable diagram of areas covered by this ${park.name} guide. Consult the official park map for actual layout and navigation.`
          : `A clean, printable schematic map of ${park.name} showing every land and its headliner attractions. Works offline once you have opened it.`,
        trail,
        modified: `${park.lastVerified || '2026-07'}-01`,
      },
      body,
      scripts: ['/assets/js/map.js'],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Best rides — a ranked editorial page, not a re-sorted list
 * ------------------------------------------------------------------ */

export function bestRidesPage (park, data) {
  const { site } = data
  const doc = park.bestRides
  const trail = crumbs(park, { label: 'Best rides', href: urls.bestRides(park) })
  const resolve = (slug) => park.attractionBySlug.get(slug) || null

  const ranked = (doc.ranking || [])
    .map((entry) => ({ ...entry, attraction: resolve(entry.slug) }))
    .filter((entry) => entry.attraction && isCurrentAttraction(entry.attraction))
    .sort((a, b) => a.rank - b.rank)

  const named = (list) => (list || [])
    .map((entry) => ({ ...entry, attraction: resolve(entry.slug) }))
    .filter((entry) => entry.attraction && isCurrentAttraction(entry.attraction))

  const overrated = named(doc.overrated)
  const underrated = named(doc.underrated)

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: park.name,
      title: `The best rides at ${park.name}`,
      lede: doc.criteria,
      tone: 'compact',
      meta: [
        { label: 'Ranked', value: `${ranked.length} attractions` },
        { label: 'Best in park', value: ranked.length ? ranked[0].attraction.name : '—' },
        { label: C.reviewLabel(site), value: f.humanDate(doc.lastVerified) },
      ],
      actions: [
        { href: urls.rides(park), label: directoryLink(park, data), primary: true },
        { href: urls.heights(park), label: 'Height requirements' },
      ],
    })}

    ${C.section({
      children: html`
        <div class="prose prose--lede">${paragraphs(doc.intro)}</div>
        ${C.callout({
          type: 'note',
          title: 'How we ranked these',
          body: `${doc.criteria} Queue length and ${data.queue.name} status are noted on each entry but do not move anything up or down — a great ride with a bad queue is still a great ride.`,
        })}
      `,
    })}

    ${C.section({
      tone: 'tint',
      title: 'The ranking',
      children: html`
        <div class="rank-list">
          ${ranked.map((entry) => {
            const a = entry.attraction
            return html`
              <article class="rank-item" id="rank-${entry.rank}">
                <div class="rank-item__head">
                  <span class="rank-item__num">${entry.rank}</span>
                  <h3 class="rank-item__name">${a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : a.name}</h3>
                  ${C.heightBadge(a.heightIn)}
                </div>
                <p class="rank-item__headline">${inline(entry.headline)}</p>
                <p class="inline-attraction__meta">
                  ${a.landInfo ? html`<a href="${a.landInfo.url}">${a.landInfo.name}</a> · ` : ''}
                  ${f.attractionType(a.type)}
                  ${a.durationMinutes != null ? html` · ${f.duration(a.durationMinutes)}` : ''}
                  · ${a.queueLabelShort}
                  ${a.scary && a.scary.score ? html` · Scare factor ${a.scary.score}/5` : ''}
                </p>
                ${paragraphs(entry.why)}
                ${entry.skipIf ? html`<p class="small muted"><strong>Skip it if:</strong> ${inline(entry.skipIf)}</p>` : ''}
              </article>
            `
          })}
        </div>
      `,
    })}

    ${overrated.length || underrated.length ? C.section({
      title: 'The honest bit',
      intro: 'Every ranking is also a set of arguments. Here are the two we expect to get mail about.',
      children: html`
        <div class="split split--even">
          ${overrated.length ? html`
            <div>
              <h3 class="mb-4">Overrated relative to the queue</h3>
              <div class="stack">
                ${overrated.map((entry) => C.card({
                  href: entry.attraction.hasPage ? entry.attraction.url : null,
                  title: entry.attraction.name,
                  summary: entry.why,
                  eyebrow: entry.attraction.landInfo ? entry.attraction.landInfo.name : '',
                }))}
              </div>
            </div>` : ''}
          ${underrated.length ? html`
            <div>
              <h3 class="mb-4">Underrated and routinely walked past</h3>
              <div class="stack">
                ${underrated.map((entry) => C.card({
                  href: entry.attraction.hasPage ? entry.attraction.url : null,
                  title: entry.attraction.name,
                  summary: entry.why,
                  eyebrow: entry.attraction.landInfo ? entry.attraction.landInfo.name : '',
                }))}
              </div>
            </div>` : ''}
        </div>
        ${C.lastVerified(doc.lastVerified, C.reviewLabel(site))}
      `,
    }) : ''}

    ${C.faqSection(doc.faqs, { title: `Best rides at ${park.name}: common questions` })}

    ${C.relatedLinks([
      { href: urls.rides(park), label: coverageMode(data) ? 'Covered attractions' : 'Every attraction', summary: coverageMode(data) ? 'Our current catalog, sortable' : 'The full list, sortable' },
      { href: urls.heights(park), label: 'Height requirements', summary: 'What your child clears' },
      { href: urls.firstTimer(park), label: 'First-timer plan', summary: 'The order to do them in' },
      { href: data.link.parkRankings, label: 'Every park, ranked', summary: 'Zoom out' },
    ])}
  `

  return {
    url: urls.bestRides(park),
    html: renderPage({
      site,
      page: {
        url: urls.bestRides(park),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-park-reference' } : {}),
        title: `Best rides at ${park.shortLabel}`,
        titleTail: ', ranked',
        description: C.truncate(`Our ranking of the ${ranked.length} best rides at ${park.name}, defended one by one — plus the ones we think are overrated and the ones everyone walks past.`, 155),
        trail,
        modified: `${doc.lastVerified || '2026-07'}-01`,
        ogType: 'article',
      },
      body,
      schema: [
        S.itemList(site, {
          url: urls.bestRides(park),
          name: `Best rides at ${park.name}`,
          items: ranked.map((entry) => entry.attraction),
        }),
        S.faqPage(site, { url: urls.bestRides(park), faqs: doc.faqs }),
        S.article(site, {
          url: urls.bestRides(park),
          title: `The best rides at ${park.name}`,
          description: doc.criteria,
          modified: `${doc.lastVerified || '2026-07'}-01`,
          section: 'Rides',
        }),
      ],
    }),
  }
}
