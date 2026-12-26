import { html, raw, paragraphs } from '../lib/html.mjs'
import { renderPage } from '../templates/layout.mjs'
import * as C from '../templates/components.mjs'
import * as S from '../lib/schema.mjs'
import { urls, foodTrackerOrder } from '../lib/data.mjs'
import * as f from '../lib/format.mjs'
import { isHollywoodEdition } from '../lib/palette.mjs'
import { eligibilityPayload, isCurrentAttraction } from '../lib/eligibility.mjs'
import * as AEO from '../lib/aeo.mjs'

/* ------------------------------------------------------------------ *
 * Food Tracker
 * ------------------------------------------------------------------ */

export function foodTrackerPage (data) {
  const { site, parks } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'Food Tracker', href: urls.foodTracker() },
  ]

  const order = foodTrackerOrder(data).ids
  const total = data.allFood.length
  const categories = [...new Set(data.allFood.map((i) => i.category))]
  const diets = [...new Set(data.allFood.flatMap((i) => i.dietaryTags || []))]

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Tool · saves on this device when browser storage is available',
      title: `${site.brand.shortName} Food Tracker`,
      lede: site.operator === 'coasterguide'
        ? `${total} listed food items across ${data.parks.length} parks, with dated prices where checked and unverified prices clearly marked. Source-based descriptions do not imply firsthand tasting. Mark, share or print your list. Load the page online first and confirm it opens offline on this device before relying on it in the park.`
        : `Every snack worth knowing about across all ${data.parks.length} parks — ${total} of them, with checked prices and honest verdicts. Mark what you want, tick off what you have tried, share the list, print it, take it into the park with no signal.`,
      tone: 'compact',
    })}

    ${AEO.genericToolAeoBlock({
      id: `${data.operator}-food-tracker`,
      name: `${site.brand.shortName} Food Tracker`,
      summary: `Tracks ${total} listed food items across ${data.parks.length} parks with URL share links, printable checklists, and local-only browser storage.`,
      data,
    })}

    <div class="tracker-bar" data-print-hide>
      <div class="shell tracker-bar__inner">
        <div class="tracker-progress">
          <svg class="tracker-progress__ring" viewBox="0 0 44 44" aria-hidden="true">
            <circle class="tracker-progress__bg" cx="22" cy="22" r="18"/>
            <circle class="tracker-progress__fg" cx="22" cy="22" r="18"
                    transform="rotate(-90 22 22)" stroke-dasharray="0 113"/>
          </svg>
          <span class="tracker-progress__text">
            <span class="tracker-progress__count" data-progress-count>0 / ${total}</span>
            <span class="tracker-progress__label" data-progress-label>0% tried · 0 on your list</span>
          </span>
        </div>
        <div class="tracker-actions">
          <button class="btn btn--ghost btn--small" type="button" data-action="share">Copy share link</button>
          <button class="btn btn--ghost btn--small" type="button" data-action="print">Print checklist</button>
          <button class="btn btn--ghost btn--small" type="button" data-action="want-visible">Add visible to list</button>
          <button class="btn btn--ghost btn--small" type="button" data-action="reset">Clear</button>
        </div>
      </div>
    </div>
    <p class="shell small muted" role="status" data-tracker-status></p>

    ${C.section({
      tone: 'tight',
      children: html`
        <div class="filter-bar" data-print-hide>
          <label for="food-search">Filter</label>
          <span class="field-inline">
            <input id="food-search" type="search" data-filter="query" placeholder="Search all ${total} items…" autocomplete="off">
          </span>
          <span class="field-inline">
            <label class="visually-hidden" for="food-park">Park</label>
            <select id="food-park" data-filter="park">
              <option value="all">Every park</option>
              ${parks.map((p) => html`<option value="${p.slug}">${p.name}</option>`)}
            </select>
          </span>
          <span class="field-inline">
            <label class="visually-hidden" for="food-status">Status</label>
            <select id="food-status" data-filter="status">
              <option value="all">Any status</option>
              <option value="want">On my list</option>
              <option value="tried">Already tried</option>
              <option value="skip">Skipping</option>
              <option value="unset">Not yet marked</option>
            </select>
          </span>
          ${categories.map((cat) => html`<button class="chip" type="button" data-filter="category" data-value="${cat}" aria-pressed="false">${f.foodCategory(cat)}</button>`)}
          ${diets.map((d) => html`<button class="chip" type="button" data-filter="diet" data-value="${d}" aria-pressed="false">${f.diet(d)}</button>`)}
        </div>
        <p class="small muted" data-print-hide role="status"><span data-shown-count>${total}</span> of ${total} shown</p>
      `,
    })}

    ${parks.map((park) => html`
      <section class="band ${parks.indexOf(park) % 2 ? 'band--tint' : ''} park-group" data-park-group="${park.slug}">
        <div class="shell">
          <header class="band__head">
            <p class="kicker">${park.resortInfo ? park.resortInfo.shortName : ''}</p>
            <h2>${park.name}</h2>
            <p class="band__intro">${park.food.length} tracked items · <a href="${urls.snacks(park)}">the ranked version</a></p>
          </header>
          <div class="food-grid">
            ${park.topFood.map((item) => C.foodCard(item, { tracker: true, showPark: false, site }))}
          </div>
        </div>
      </section>
    `)}

    <div class="shell">
      <div class="empty-state" data-empty-state hidden>
        <h3>Nothing matches those filters</h3>
        <p>Clear a filter or two and the list comes back.</p>
      </div>
    </div>

    ${C.section({
      title: 'How this works, and what it does with your data',
      hide: 'checklist',
      children: html`
        <div class="split split--even">
          <div class="prose">
            ${paragraphs([
              'Your list is saved on this device when browser storage is available. If storage is blocked or full, changes last only for the current page. There is no account or server copy.',
              'The **Copy share link** button packs your whole list into the URL itself — two bits per item, base64-encoded — so a link is self-contained and still costs nothing to host. Send it to whoever you are travelling with and they get your exact list.',
              '**Print checklist** produces a clean, grouped, tickable sheet with no navigation, no ads, and no colour. Skipped items drop off it entirely.',
              'Offline access requires this page and its scripts to finish caching while online. Open it online, then test it offline on your device before relying on it. Private browsing, storage limits or clearing site data may remove the cache and saved list.',
            ])}
          </div>
          <div>
            ${C.callout({
              type: 'tip',
              title: 'Old share links keep working',
              body: 'Item ids never change and the canonical order is only ever appended to, so a link you sent a year ago still decodes correctly. Items added since then simply show up unmarked.',
            })}
            ${C.callout({
              type: 'note',
              title: data.allFood.some((item) => item.price != null) ? 'Prices are dated, not live' : 'Prices are not verified yet',
              body: data.allFood.every((item) => item.price == null) ? 'No price on this list has been checked, so none is shown. Check the menu at the stand before you order.' : 'Every price here carries the month we last checked it. Snack prices move once or twice a year, almost always upward. Treat an older date as a guide.',
            })}
          </div>
        </div>
      `,
    })}

    <div data-checklist-hide>
      ${C.relatedLinks(parks.slice(0, 4).map((p) => ({
        href: urls.snacks(p), label: `Best snacks at ${p.shortLabel}`, summary: `${p.food.length} items, ranked`,
      })), { title: 'Park by park' })}
    </div>

    <script type="application/json" id="food-order">${raw(JSON.stringify(order))}</script>
  `

  return {
    url: urls.foodTracker(),
    html: renderPage({
      site,
      page: {
        url: urls.foodTracker(),
        title: `${site.brand.shortName} Food Tracker`,
        titleTail: ` — ${data.parks.length} parks covered`,
        description: `Track ${total} listed theme park food items across ${data.parks.length} parks. Save when browser storage is available, share a link, or print a checklist. Load online and test offline access on your device first.`,
        trail,
        modified: '2026-07-01',
        bodyClass: isHollywoodEdition(site) ? 'page-tracker hrg-food-tracker' : 'page-tracker',
      },
      body,
      scripts: ['/assets/js/food-tracker.js'],
      schema: [
        S.webApplication(site, {
          url: urls.foodTracker(),
          name: `${site.brand.shortName} Food Tracker`,
          description: `Track ${total} listed theme park food items across ${data.parks.length} parks. Browser storage, share links and printable checklists; offline access requires a previously cached page.`,
        }),
        S.itemList(site, {
        url: urls.foodTracker(),
        name: 'Park snacks worth trying',
        items: data.allFood.filter((i) => i.mustTry >= 4).slice(0, 60),
      })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Height Checker
 * ------------------------------------------------------------------ */

export function heightCheckerPage (data) {
  const { site, parks } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'Height Checker', href: urls.heightChecker() },
  ]

  const payload = {
    // data.parks is already in the order site.json declares, so no second ordering is needed.
    parks: data.parks
      .map((park) => ({
        name: park.name,
        url: park.url,
        rides: park.attractions
          .filter((a) => isCurrentAttraction(a) && ['roller-coaster', 'dark-ride', 'water-ride', 'simulator', 'spinner', 'drop-tower', 'train', 'boat-ride', 'interactive-game'].includes(a.type))
          .map((a) => ({ n: a.name, ...eligibilityPayload(a) })),
      }))
      .filter((p) => p.rides.length),
  }

  const coasterReady = data.operator === 'coasterguide'
  const adultScreen = coasterReady && payload.parks.some(park => park.rides.some(ride => ride.companionType === 'adult'))
  const companionScreen = coasterReady && payload.parks.some(park => park.rides.some(ride => ride.companionMinimum))
  const extendedRange = coasterReady && payload.parks.some(park => park.rides.some(ride => ride.max >= 56))
  const allHeights = data.allHeightAttractions
  const webMcp = AEO.heightCheckerWebMcp(data)

  const interactiveChecker = html`
        <div class="hchecker">
          <form class="hchecker__control hchecker__form" data-height-form toolname="${webMcp.toolname}" tooldescription="${webMcp.tooldescription}">
            <div class="hchecker__readout">
              <span class="hchecker__value" data-height-value>40</span>
              <span class="hchecker__unit" data-height-unit-label>inches</span>
              <span class="hchecker__cm" data-height-cm>102 cm</span>
            </div>
            <label class="visually-hidden" for="height-slider">Child height in inches</label>
            <input id="height-slider" type="range" min="28" max="${extendedRange ? 84 : 56}" step="any" value="40" name="riderHeightInches" data-height-slider toolparamdescription="Rider standing height in inches measured with shoes on (numeric value between 28 and ${extendedRange ? 84 : 56} inches).">
            <div class="hchecker__scale" aria-hidden="true">
              ${(extendedRange ? [28, 42, 56, 70, 84] : [28, 34, 40, 46, 52, 56]).map(value => html`<span>${value}"</span>`)}
            </div>${coasterReady ? '' : html`
            <div class="hchecker__save-rider" data-save-rider-hook></div>`}
            <div class="hchecker__summary">
              <div class="hchecker__stat"><b data-height-can>—</b><span>meet the height rule</span></div>
              <div class="hchecker__stat"><b data-height-cant>—</b><span>outside height limits</span></div>
              <div class="hchecker__stat"><b data-height-unknown>—</b><span>need checking first</span></div>
            </div>${coasterReady ? html`
            <details class="hchecker__options">
              <summary>Riding with an adult or companion?</summary>${adultScreen ? html`
            <label><input type="checkbox" data-height-adult> An adult will ride with this rider</label>` : ''}${companionScreen ? html`
            <fieldset aria-describedby="height-companion-help">
              <legend>Supervising companion (optional)</legend>
              <p id="height-companion-help">Enter both values if the companion will ride with the child.</p>
              <label for="height-companion-age">Age in years</label>
              <input id="height-companion-age" name="companionAgeYears" type="number" min="0" step="1" data-height-companion-age toolparamdescription="Optional supervising companion age in whole years (e.g., 14 or older).">
              <label for="height-companion-inches">Height in inches</label>
              <input id="height-companion-inches" name="companionHeightInches" type="number" min="0" step="any" data-height-companion-inches toolparamdescription="Optional supervising companion standing height in inches (e.g., 42 or 48 inches).">
            </fieldset>` : ''}
            </details>
            <div class="hchecker__save-rider" data-save-rider-hook></div>` : ''}
            <p class="center mt-4" data-print-hide>
              <button class="chip" type="submit" data-height-submit>Check height</button>
              <button class="chip" type="button" data-height-unit aria-pressed="false">Show centimetres</button>
            </p>
          </form>

          <!-- The slider's result is a list of a hundred-odd rides. Announcing that on every tick
               is unusable, and announcing nothing — which is what shipped — leaves the tool's whole
               answer invisible to a screen reader. So the live region carries the count, debounced,
               and the list stays off it for anyone to read at their own pace. -->
          <p class="visually-hidden" role="status" aria-live="polite" data-height-announce></p>

          <div data-height-results></div>

          <noscript>
            <p class="muted">The slider needs JavaScript. The full height table below works without it.</p>
          </noscript>
        </div>
  `

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: `Tool · all ${data.parks.length} parks`,
      title: 'What can my child ride?',
      lede: coasterReady ? 'Move the slider to your child’s height. Height is one rule; attraction staff make the final decision.' : 'Set one slider to your child’s height and see which rides’ height rule they meet, which they nearly reach, and which still need checking with the park. Height is one rule; other rider rules apply, and attraction staff make the final eligibility determination.',
      tone: 'compact',
    })}

    ${coasterReady ? html`
    <section id="interactive-height-checker" class="band band--tight hchecker-first" aria-label="Height checker">
      <div class="shell">${interactiveChecker}</div>
    </section>` : ''}

    ${AEO.heightCheckerAeoArticle(data, coasterReady ? null : interactiveChecker)}

    ${C.section({
      tone: 'tint',
      title: `Verified height requirements at all ${data.parks.length} parks`,
      intro: 'These are the numerical minimums verified in this guide. Rides without a verified figure are not counted as cleared. Maximum height, accompaniment and other rider restrictions apply separately; attraction staff make the final eligibility determination.' + (data.operator === 'coasterguide' ? ' Counts include current catalog records only, not the park’s complete official inventory or an assurance that a ride is open today.' : ''),
      children: html`
        ${C.dataTable({
          sortable: true,
          className: `data-table--stack${coasterReady ? ' height-list' : ''}`,
          columns: [
            'Attraction', 'Park',
            { label: 'Height', align: 'num', sort: 'number' },
            { label: 'cm', align: 'num', sort: 'number' },
            'Type',
          ],
          rows: allHeights
            .slice()
            .sort((a, b) => a.heightIn - b.heightIn || a.park.name.localeCompare(b.park.name))
            .map((a) => [
              a.hasPage ? html`<a href="${a.url}">${a.name}</a>` : a.name,
              html`<a href="${a.park.url}">${a.park.shortLabel}</a>`,
              C.heightRequirementCell(a, { folded: coasterReady }),
              html`<span data-value="${Math.round(a.heightIn * 2.54)}">${Math.round(a.heightIn * 2.54)}</span>`,
              f.attractionType(a.type),
            ]),
        })}
      `,
    })}

    ${C.section({
      title: 'How the parks measure',
      children: html`
        <div class="split split--even">
          <div class="prose">
            ${paragraphs([
              'Ask Guest Relations for current height-measurement and wristband procedures. A wristband does not guarantee that later measurements or checks will be skipped.',
              'Attraction staff make the final eligibility determination. Meeting a minimum alone does not establish permission to ride: any maximum height, accompanied-rider requirement, restraint fit and other posted restrictions apply separately.',
              'Use an honest home measurement for planning, and follow the park’s measurement instructions when you arrive.',
            ])}
          </div>
          <div>
            ${C.callout({
              type: 'tip',
              title: 'Measure honestly at home',
              body: 'Stand straight against a wall with a book flat on the head and record the measurement accurately. Round down rather than promising a borderline ride. Confirm the park’s current measurement procedure with Guest Relations.',
            })}
            ${C.callout({
              type: 'note',
              title: 'Height is not the only limit',
              body: data.link.isItScary
                ? `A child tall enough for a ride is not automatically ready for it. Our [is it scary guide](${data.link.isItScary}) covers darkness, drops, and sudden noise, which stop more small children than the measuring stick does.`
                : 'A child tall enough for a ride is not automatically ready for it. Darkness, drops, and sudden noise stop more small children than the measuring stick does — each ride page on this site carries a scare assessment covering exactly those.',
            })}
          </div>
        </div>
      `,
    })}

    ${C.relatedLinks([
      { href: urls.guide('height-requirements'), label: 'The full height guide', summary: 'Bands, edge cases, and per-park breakdowns' },
      { href: data.link.riderSwitch, label: 'Rider switch', summary: 'How adults ride when a child cannot' },
      { href: data.link.isItScary, label: 'Is it scary?', summary: 'The other limit that matters' },
      { href: data.link.bestForYoungChildren, label: 'Best park for young children', summary: 'Where short riders get the most' },
    ])}

    <script type="application/json" id="height-data">${raw(JSON.stringify(payload))}</script>${coasterReady ? html`
    <template data-height-park-links>${payload.parks.map(park => html`<a href="${park.url}"></a>`)}</template>` : ''}
  `

  return {
    url: urls.heightChecker(),
    html: renderPage({
      site,
      page: {
        url: urls.heightChecker(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: `${site.brand.shortName} height checker`,
        titleTail: ': what can my kid ride?',
        description: `Set one slider to your child’s height and see verified ride minimums, near misses, and rides with unverified rules across all ${data.parks.length} parks.`,
        trail,
        modified: '2026-10-09',
      },
      body,
      scripts: ['/assets/js/height-checker.js', '/assets/js/rider-profiles.js'],
      schema: [
        S.webApplication(site, {
          url: urls.heightChecker(),
          name: `${site.brand.shortName} height checker`,
          description: `Set one slider to your child's height and screen recorded height conditions and rules to check at all ${data.parks.length} parks.`,
        }),
        S.faqPage(site, {
          url: urls.heightChecker(),
          faqs: AEO.heightCheckerFaqs(data),
        }),
      ],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Rider Profiles — the height passport
 *
 * One payload shared by this page and the home page's watch strip: every
 * posted height requirement across the operator's parks, compact. The
 * client engine (assets/js/rider-profiles.js) keeps the riders themselves
 * in localStorage — no account, nothing uploaded, works offline.
 * ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ *
 * Day Blueprint — a generated rope-drop-to-close plan, from the plans
 * our park pages are authored from, with the reasoning printed.
 * ------------------------------------------------------------------ */

export function dayBlueprintPage (data) {
  const { site } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'Day Blueprint', href: urls.dayBlueprint() },
  ]
  const payload = {
    ridersUrl: urls.myRiders(),
    parks: data.parks.map((park) => ({
      name: park.name,
      url: park.url,
      plans: park.firstTimer
        ? {
            morning: park.firstTimer.morningPlan || [],
            midday: park.firstTimer.middayPlan || [],
            evening: park.firstTimer.eveningPlan || [],
          }
        : null,
    })),
  }

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Tool · free, explainable',
      title: 'Day Blueprint',
      lede: `Pick a park and a pace. The plan is generated from the same authored morning-to-evening plans our park pages carry — and every step says why it is where it is, which is the part a generated itinerary usually hides.`,
      tone: 'compact',
      meta: [
        { label: 'Parks', value: `${payload.parks.length} with authored plans` },
        { label: 'Account', value: 'None' },
        { label: 'Offline access', value: 'Load and test on your device first' },
      ],
    })}
    ${AEO.genericToolAeoBlock({
      id: `${data.operator}-day-blueprint`,
      name: `${site.brand.shortName} Day Blueprint`,
      summary: `Generates an explainable morning-to-evening park touring plan across ${payload.parks.length} parks from our authored first-timer plans.`,
      data,
    })}
    ${C.section({
      children: html`
        <div class="tool-sheet" data-blueprint>
          <noscript><p>This tool runs in your browser and needs JavaScript. The same plans exist as writing on every park page.</p></noscript>
        </div>
        <p class="muted field-note">Generated from our authored plans, not live wait times — verify the park's hours and any early-entry rules on the day. Riders are saved on this device only when browser storage is available. Load online and test offline access on your device before relying on it.</p>
      `,
    })}
    <script type="application/json" id="blueprint-data">${raw(JSON.stringify(payload))}</script>
  `
  return {
    url: urls.dayBlueprint(),
    html: renderPage({
      site,
      page: {
        url: urls.dayBlueprint(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: 'Day Blueprint',
        titleTail: ': a generated park plan with its reasoning',
        description: `Generate a park plan for ${data.parks.length} covered parks from authored touring plans. Free, no account; offline access requires a previously cached page.`,
        trail,
        modified: '2026-07-01',
      },
      body,
      scripts: ['/assets/js/rider-profiles.js', '/assets/js/day-blueprint.js'],
      schema: [S.webApplication(site, {
        url: urls.dayBlueprint(),
        name: `${site.brand.shortName} Day Blueprint`,
        description: 'A generated park day plan built from authored touring plans, with the reasoning printed.',
      })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Road-Trip Combiner — CoasterReady's multi-park itinerary tool.
 * ------------------------------------------------------------------ */

export function roadTripPage (data) {
  const { site } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'Road-Trip Combiner', href: urls.roadTrip() },
  ]
  const payload = {
    note: site.roadTrip.note,
    clusters: site.roadTrip.clusters.map((c) => ({ slug: c.slug, name: c.name, blurb: c.blurb, schoolBand: c.schoolBand, parks: c.parks })),
    // Leg keys normalize to sorted pairs at build time so the engine's
    // legKey() lookup finds them regardless of authored key order.
    legs: Object.fromEntries(
      Object.entries({
        ...Object.assign({}, ...site.roadTrip.clusters.map((c) => c.legs)),
        ...site.roadTrip.spareLegs,
      }).map(([k, v]) => [k.split('|').sort().join('|'), v])
    ),
    parks: Object.fromEntries(data.parks.map((p) => [p.slug, { name: p.name, url: p.url }])),
  }

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Tool · ten parks, five regions',
      title: 'Road-Trip Combiner',
      lede: 'Pick two to five parks and get the ordered trip: drive legs with typical times, one park per day, and the school-calendar crowd note that decides regional dates. Drive times are honest ranges, not promises.',
      tone: 'compact',
      meta: [
        { label: 'Clusters', value: `${payload.clusters.length} authored` },
        { label: 'Pairwise drives', value: `${Object.keys(payload.legs).length}` },
        { label: 'Account', value: 'None' },
      ],
    })}
    ${AEO.genericToolAeoBlock({
      id: `${data.operator}-road-trip`,
      name: `${site.brand.shortName} Road-Trip Combiner`,
      summary: `Combines two to five covered regional coaster parks into ordered itineraries with drive-time ranges and school-calendar crowd notes.`,
      data,
    })}
    ${C.section({
      children: html`
        <div class="tool-sheet" data-roadtrip>
          <noscript><p>This tool runs in your browser and needs JavaScript.</p></noscript>
        </div>
        <p class="muted field-note">${payload.note}</p>
      `,
    })}
    <script type="application/json" id="roadtrip-data">${raw(JSON.stringify(payload))}</script>
  `
  return {
    url: urls.roadTrip(),
    html: renderPage({
      site,
      page: {
        url: urls.roadTrip(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: 'Road-Trip Combiner',
        titleTail: ': multi-park itineraries with drive times',
        description: 'Combine two to five regional coaster parks into one ordered trip — drive legs, day assignments, and the school-calendar crowd windows that decide the dates.',
        trail,
        modified: '2026-07-01',
      },
      body,
      scripts: ['/assets/js/road-trip.js'],
      schema: [S.webApplication(site, {
        url: urls.roadTrip(),
        name: `${site.brand.shortName} Road-Trip Combiner`,
        description: 'Multi-park itineraries with typical drive times and school-calendar crowd notes.',
      })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Career Ladder — CoasterReady's height career with a credit counter.
 * The rungs are derived from the dataset's own asserted minimums at
 * build time; the riding history is the reader's, on their device.
 * ------------------------------------------------------------------ */

export function careerLadderPage (data) {
  const { site } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'Career Ladder', href: urls.careerLadder() },
  ]

  const coasters = data.parks.flatMap((park) => park.attractions
    .filter((a) => a.type === 'roller-coaster')
    .map((a) => ({
      id: `${park.slug}/${a.slug}`,
      n: a.name,
      p: park.name,
      u: park.url,
      ...eligibilityPayload(a),
    })))
  const payload = {
    coasters,
    intro: site.careerLadder.intro,
    note: site.careerLadder.note,
    myRidersUrl: urls.myRiders(),
    heightCheckerUrl: urls.heightChecker(),
    creditCorrections: site.operator === 'coasterguide' ? [{
      id: 'seaworld-san-antonio/iron-rattler',
      name: 'Iron Rattler',
      note: 'Earlier versions assigned this credit to SeaWorld San Antonio. The ride belongs to Six Flags Fiesta Texas. A saved credit is retained separately and excluded from this guide’s current catalog and counts.',
      sourceUrl: 'https://www.sixflags.com/fiestatexas/attractions/iron-rattler',
    }] : [],
  }

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Tool · ten parks, one career',
      title: 'Coaster Career Ladder',
      lede: site.careerLadder.intro,
      tone: 'compact',
      meta: [
        { label: 'Coasters documented', value: `${coasters.length}` },
        { label: 'Current minimums', value: `${coasters.filter((c) => isCurrentAttraction(c) && c.h != null).length}` },
        { label: 'Account', value: 'None' },
      ],
    })}
    ${AEO.genericToolAeoBlock({
      id: `${data.operator}-career-ladder`,
      name: `${site.brand.shortName} Career Ladder`,
      summary: `Maps current verified coaster minimums from 36 to 54 inches while preserving unverified heights and historical ride credits separately.`,
      data,
    })}
    ${C.section({
      children: html`
        <div class="tool-sheet" data-career-ladder>
          <noscript><p>This tool runs in your browser and needs JavaScript. The height tables on each park page carry the same facts without it.</p></noscript>
        </div>
        <p class="muted field-note">${payload.note} Minimums are screening rules; maximum heights, accompaniment and other restrictions apply separately. Attraction staff make the final eligibility determination.</p>
      `,
    })}
    <script type="application/json" id="career-data">${raw(JSON.stringify(payload))}</script>${site.operator === 'coasterguide' ? html`
    <template data-career-links>
      <a data-career-manage class="btn btn--ghost" href="${urls.myRiders()}"></a>
      ${payload.creditCorrections.map(correction => html`
        <a data-career-source="${correction.id}" href="${correction.sourceUrl}" target="_blank" rel="noopener">Official ride source</a>`)}
    </template>` : ''}
  `

  return {
    url: urls.careerLadder(),
    html: renderPage({
      site,
      page: {
        url: urls.careerLadder(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: 'Coaster Career Ladder',
        titleTail: ': minimums at every height',
        description: 'Current coaster minimums across ten parks, separate rider restrictions, growth projections, and a credit counter that preserves historical rides.',
        trail,
        modified: '2026-10-09',
      },
      body,
      scripts: ['/assets/js/rider-profiles.js', '/assets/js/career-ladder.js'],
      schema: [S.webApplication(site, {
        url: urls.careerLadder(),
        name: `${site.brand.shortName} Career Ladder`,
        description: 'Verified current minimums and separate rider restrictions across ten coaster parks, with a personal credit counter kept on the device.',
      })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Express Pass ROI — Hollywood Ride Guide's queue-maths calculator.
 * ------------------------------------------------------------------ */

export function expressRoiPage (data) {
  const { site } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'Express Pass ROI', href: urls.expressRoi() },
  ]
  const payload = {
    asOf: site.expressRoi.asOf,
    tiers: site.expressRoi.tiers,
    parks: site.expressRoi.parks.map((slug) => {
      const park = data.parks.find((p) => p.slug === slug)
      return { slug, name: park ? park.name : slug, url: park ? park.url : '/' }
    }),
    parkNote: site.expressRoi.parkNote,
    guideUrl: urls.guide(site.queue.guideSlug),
  }

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Tool · the arithmetic, printed',
      title: 'Express Pass ROI',
      lede: 'Party size, the rides you actually re-ride, and a standby estimate in — cost per hour saved out. The verdict prints its arithmetic and its assumptions, because a queue-maths tool that hides either is marketing.',
      tone: 'compact',
      meta: [
        { label: 'Pricing', value: 'Banded ranges' },
        { label: 'Framing', value: site.expressRoi.asOf.split('—')[0].trim() },
        { label: 'Account', value: 'None' },
      ],
    })}
    ${AEO.genericToolAeoBlock({
      id: `${data.operator}-express-roi`,
      name: `${site.brand.shortName} Express Pass ROI`,
      summary: 'Calculates transparent cost-per-hour-saved verdicts using banded Express Pass ranges rather than fabricated live daily prices.',
      data,
    })}
    ${C.section({
      children: html`
        <div class="tool-sheet" data-express-roi>
          <noscript><p>This tool runs in your browser and needs JavaScript.</p></noscript>
        </div>
        <p class="muted field-note">${payload.parkNote}</p>
      `,
    })}
    <script type="application/json" id="roi-data">${raw(JSON.stringify(payload))}</script>
  `
  return {
    url: urls.expressRoi(),
    html: renderPage({
      site,
      page: {
        url: urls.expressRoi(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: 'Express Pass ROI',
        titleTail: ': is it worth it, in hours',
        description: 'The Express Pass buy-or-skip arithmetic: party size and re-rides against banded prices, printed with every assumption. Ranges as of December 2026.',
        trail,
        modified: '2026-12-25',
      },
      body,
      scripts: ['/assets/js/express-roi.js'],
      schema: [S.webApplication(site, {
        url: urls.expressRoi(),
        name: `${site.brand.shortName} Express Pass ROI`,
        description: 'The buy-or-skip arithmetic for Express Pass, printed with its assumptions.',
      })],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Haunt Planner — sourced house rosters and visitor-entered ticket comparison.
 * ------------------------------------------------------------------ */

export function hauntPlannerPage (data, seasonal) {
  const { site } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'Haunt Planner', href: urls.hauntPlanner() },
  ]
  const bySlug = new Map(seasonal.events.map((e) => [e.slug, e]))
  const payload = {
    note: site.hauntPlanner.note,
    events: site.hauntPlanner.events.flatMap((slug) => {
      const ev = bySlug.get(slug)
      if (!ev) return []
      const edition = ev.editions?.find((entry) => entry.year === 2026 && entry.status === 'announced')
      if (!edition || !ev.planner || ev.planner.year !== 2026) return []
      return [{
        slug: ev.slug,
        name: ev.name,
        url: urls.event(ev.slug),
        year: 2026,
        dateLabel: edition.dates,
        startDate: edition.startDate,
        endDate: edition.endDate,
        houseLineup: ev.planner.houseLineup,
        sourceUrl: ev.planner.sourceUrl,
        verified: ev.planner.verified,
        ticketUrl: ev.resort === 'universal-orlando'
          ? 'https://www.universalorlando.com/hhn/en/us'
          : 'https://res.vacations.universalstudioshollywood.com/FeatureInformation/FeatureInformation.aspx?RemoteSrc=UniMPCHollywood&Uniquer=HAODHTDUPRV1NONE0B01_0&Vendor=UNH',
        options: ev.resort === 'universal-orlando'
          ? ['Event admission plus Scream Early', 'Event admission plus event Express', 'R.I.P. Tour']
          : ['Event admission plus Early Event Access', 'Event admission plus event Express', 'After 2 P.M. Day/Night ticket', 'R.I.P. Tour'],
      }]
    }),
  }

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Tool · official 2026 house lineups',
      title: 'Haunt Planner',
      lede: 'Choose three must-do houses from the confirmed 2026 lineups, compare your own date-specific ticket quotes, and save or print a checklist. The plan does not predict queues or assume every date in the season is an event night.',
      tone: 'compact',
      meta: [
        { label: 'Events', value: `${payload.events.length} covered` },
        { label: 'Roster', value: 'Official 2026' },
        { label: 'Account', value: 'None' },
      ],
    })}
    ${AEO.genericToolAeoBlock({
      id: `${data.operator}-haunt-planner`,
      name: `${site.brand.shortName} Haunt Planner`,
      summary: 'Shortlists confirmed 2026 Halloween Horror Nights houses and compares visitor-entered official ticket quotes offline.',
      data,
    })}
    ${C.section({
      children: html`
        <div class="tool-sheet" data-haunt-planner>
          <noscript><p>This tool runs in your browser and needs JavaScript.</p></noscript>
        </div>
        <p class="muted field-note">${payload.note}</p>
      `,
    })}
    <script type="application/json" id="haunt-data">${raw(JSON.stringify(payload))}</script>
  `
  return {
    url: urls.hauntPlanner(),
    html: renderPage({
      site,
      page: {
        url: urls.hauntPlanner(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: 'Haunt Planner',
        titleTail: ': 2026 house shortlist and ticket comparison',
        description: 'Choose must-do houses from the official 2026 lineups, compare your own ticket quotes, and save or print a checklist for Halloween Horror Nights.',
        trail,
        modified: '2026-09-26',
      },
      body,
      scripts: ['/assets/js/haunt-planner.js'],
      schema: [S.webApplication(site, {
        url: urls.hauntPlanner(),
        name: `${site.brand.shortName} Haunt Planner`,
        description: 'A sourced 2026 Halloween Horror Nights house shortlist and visitor-entered ticket comparison.',
      })],
    }),
  }
}

export function riderDataPayload (data) {
  return {
    myRidersUrl: urls.myRiders(),
    attractions: data.parks.flatMap((park) =>
      park.heightAttractions
        .filter(isCurrentAttraction)
        .map((a) => ({ n: a.name, ...eligibilityPayload(a), p: park.shortLabel || park.name, u: urls.heights(park) }))
    ),
  }
}

export function myRidersPage (data) {
  const { site } = data
  const trail = [
    { label: 'Home', href: '/' },
    { label: 'Tools', href: urls.toolsIndex() },
    { label: 'My Riders', href: urls.myRiders() },
  ]
  const payload = riderDataPayload(data)

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Tool · the height passport',
      title: 'My Riders',
      lede: site.operator === 'disney'
        ? 'Save a nickname and height in this browser to compare ride requirements. A birthday is optional and helps estimate growth.'
        : `Save each child once — name, birthday, height, measured with shoes on. From then on this site knows your family: every height table labels the recorded conditions for your riders, and growth bands estimate when they may reach each minimum.`,
      tone: 'compact',
      meta: [
        { label: 'Riders', value: 'On this device' },
        { label: 'Coverage', value: `${payload.attractions.length} posted heights` },
        { label: 'Account needed', value: 'None' },
      ],
      actions: [{ href: urls.heightChecker(), label: 'Open the height checker' }],
    })}

    ${AEO.genericToolAeoBlock({
      id: `${data.operator}-my-riders`,
      name: `${site.brand.shortName} My Riders`,
      summary: `Saves rider heights strictly in local browser storage to label ${payload.attractions.length} posted height rules and project growth milestones.`,
      data,
    })}

    ${C.section({
      children: html`
        <div class="rider-layout">
          <form class="rider-form" data-rider-form>
            <h2 class="rider-form__title">${'Add or update a rider'}</h2>
            ${site.operator === 'disney' ? html`<p class="field-note muted">Use a nickname on a shared device. Anyone using this browser profile can see saved riders. <a href="${urls.privacy()}#local">How to remove saved details</a></p>
            <noscript><p>Turn on JavaScript to save a rider on this device.</p></noscript>
            ` : ''}<div class="field-inline">
              <label for="rider-name">${site.operator === 'disney' ? 'Name or nickname' : 'Name'}</label>
              <input id="rider-name" name="name" type="text" maxlength="40" autocomplete="off" required placeholder="Maya">
            </div>
            <div class="field-inline">
              <label for="rider-birthday">Birthday <span class="muted">(optional — sharpens the growth estimate)</span></label>
              <input id="rider-birthday" name="birthday" type="date">
            </div>
            <div class="field-inline">
              <label for="rider-height">Height in inches <span class="muted">(shoes on, measured today)</span></label>
              <input id="rider-height" name="heightIn" type="number" min="24" max="84" step="any" inputmode="decimal" required placeholder="46">
            </div>
            <div class="field-inline">
              <label for="rider-measured">Measured on</label>
              <input id="rider-measured" name="measuredOn" type="date">
            </div>
            <p class="field-note muted" data-form-note></p>
            <button class="btn btn--primary" type="submit">Save rider</button>
            <p class="field-note muted">Saved on this device when browser storage is available — no account or sync. Confirm older saved measurements through Edit and Save before screening; their original precision cannot be recovered. Enter measured inches without rounding upward. Rounded centimetre labels never establish eligibility. Growth projections are estimates. Maximum height, accompaniment and other restrictions apply separately; attraction staff make the final eligibility determination. Ask Guest Relations about measurement and wristband procedures.</p>
          </form>
          <div class="rider-list" data-my-riders></div>
        </div>
        <p class="rider-print-row"><button class="btn btn--ghost" type="button" data-rider-print>Print the passport</button></p>
      `,
    })}

    <script type="application/json" id="rider-data">${raw(JSON.stringify(payload))}</script>
  `

  return {
    url: urls.myRiders(),
    html: renderPage({
      site,
      page: {
        url: urls.myRiders(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: 'My Riders',
        titleTail: ': the height passport',
        description: `Save your children's heights once and every height requirement across all ${data.parks.length} parks labels itself for your family — with growth projections for every ride they have not yet reached.`,
        trail,
        modified: '2026-10-09',
      },
      body,
      scripts: ['/assets/js/rider-profiles.js'],
      schema: [
        S.webApplication(site, {
          url: urls.myRiders(),
          name: `${site.brand.shortName} My Riders`,
          description: 'Save each child once; every height table on this site labels itself for your family, with growth-projected unlock dates.',
        }),
      ],
    }),
  }
}

/* ------------------------------------------------------------------ *
 * Tools index
 * ------------------------------------------------------------------ */

export function toolsIndex (data) {
  const { site, parks } = data
  const trail = [{ label: 'Home', href: '/' }, { label: 'Tools', href: urls.toolsIndex() }]

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({
      eyebrow: 'Free, no account',
      title: 'Tools',
      lede: 'These tools run in your browser without an account. Saved lists and riders require available browser storage. Load the tools online and test offline access on your device before relying on them in the park.',
      tone: 'compact',
    })}

    ${AEO.toolsIndexAeoBlock(data)}

    ${C.section({
      children: C.cardGrid([
        C.card({
          href: urls.myRiders(),
          tone: 'feature',
          eyebrow: 'Saves on this device',
          title: 'My Riders',
          summary: `The height passport: save each child once and every height requirement across all ${data.parks.length} parks labels itself for your family — plus growth-projected dates for every ride they have not reached.`,
        }),
        ...(site.careerLadder ? [C.card({
          href: urls.careerLadder(),
          tone: 'feature',
          eyebrow: 'Saves on this device',
          title: 'Career Ladder',
          summary: `Verified current coaster minimums across all ${data.parks.length} parks, separate rider restrictions, growth projections, and historical ride credits. Prints as a career card.`,
        })] : []),
        C.card({
          href: urls.heightChecker(),
          tone: 'feature',
          eyebrow: 'Interactive',
          title: 'Height Checker',
          summary: `One slider against ${data.allHeightAttractions.length} height requirements across all ${data.parks.length} parks. Shows recorded height conditions, unknown rules and near misses.`,
        }),
        C.card({
          href: urls.foodTracker(),
          tone: 'feature',
          eyebrow: 'Saves & shares',
          title: 'Food Tracker',
          summary: site.operator === 'coasterguide'
            ? `${data.allFood.length} listed food items, with checked prices dated and unknown prices marked unverified. Mark want, tried, or skip; share or print. Load online and test offline access first.`
            : `${data.allFood.length} snacks with checked prices. Mark want, tried, or skip; share the list as a link; print it as a checklist; use it offline.`,
        }),
        C.card({
          href: urls.tripTiming(),
          tone: 'feature',
          eyebrow: 'Interactive',
          title: 'Trip Timing',
          summary: 'All twelve months re-ranked against what you actually care about — thin crowds, low cost, good weather, or plenty running. Most crowd calendars decide that for you.',
        }),
        C.card({
          href: urls.calendar(),
          tone: 'feature',
          eyebrow: 'Reference',
          title: 'Seasonal calendar',
          summary: 'Every event on one twelve-month timeline, colour-coded by how much has actually been confirmed.',
        }),
        C.card({
          href: urls.parksIndex(),
          tone: 'feature',
          eyebrow: 'Printable',
          title: 'Park maps',
          summary: data.operator === 'coasterguide'
            ? `Printable guide diagrams for ${data.parks.length} covered parks. Consult the official park maps for actual layout and navigation.`
            : `Schematic maps for all ${data.parks.length} parks, drawn by us from open geographic data. One page, black and white, no signal required.`,
        }),
      ], { columns: 3 }),
    })}

    ${C.section({
      tone: 'tint',
      title: 'Park maps',
      children: C.linkGrid(parks.map((p) => ({
        href: urls.map(p), label: `${p.name} ${data.operator === 'coasterguide' && !p.map ? 'guide diagram' : 'map'}`, summary: `${p.lands.length} ${data.operator === 'coasterguide' ? 'areas covered' : 'lands'} · printable`,
      })), { columns: 3 }),
    })}
  `

  return {
    url: urls.toolsIndex(),
    html: renderPage({
      site,
      page: {
        url: urls.toolsIndex(),
        ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-tools' } : {}),
        title: `Free ${site.brand.shortName} planning tools`,
        description: `A height checker, food tracker, trip-timing ranker and printable coverage maps for ${data.parks.length} parks. No account; saving and offline access depend on your browser.`,
        trail,
        modified: '2026-07-01',
      },
      body,
      schema: [
        S.webApplication(site, {
          url: urls.heightChecker(),
          name: `${site.brand.shortName} height checker`,
          description: `Set one slider to your child's height and screen recorded height conditions and rules to check at all ${data.parks.length} parks.`,
        }),
      ],
    }),
  }
}
