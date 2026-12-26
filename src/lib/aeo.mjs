/**
 * CITABLE AEO semantic DOM builders and WebMCP metadata for the 3-site park-guide network:
 *   - hollywoodrideguide.com (universal)
 *   - ridereadyguide.com (disney)
 *   - coasterready.com (coasterguide)
 *
 * All numeric counts are computed from live data/ at build time — never hardcoded or fabricated.
 * Unverified ride heights, overdue-review banners, unofficial disclaimers, and source-check vs.
 * firsthand-visit distinctions remain strictly intact.
 */

import { html, raw, inline, plain } from './html.mjs'
import { urls, attractionCoverage } from './data.mjs'
import { isCurrentAttraction, heightBandMinimum } from './eligibility.mjs'

export const AEO_LAST_UPDATED = '2026-12-14'

const OFFICIAL_SOURCES = {
  universal: {
    orlandoSafety: {
      label: 'Universal Orlando Rider Safety Guide',
      url: 'https://www.universalorlando.com/web/en/us/plan-your-visit/hours-information/rider-safety',
    },
    epicUniverse: {
      label: 'Universal Epic Universe official park page',
      url: 'https://www.universalorlando.com/web/en/us/theme-parks/epic-universe',
    },
    orlandoCalendar: {
      label: 'Universal Orlando park hours',
      url: 'https://www.universalorlando.com/web/en/us/plan-your-visit/hours-information/park-hours',
    },
    orlandoDining: {
      label: 'Universal Orlando dining',
      url: 'https://www.universalorlando.com/web/en/us/things-to-do/dining',
    },
    hollywoodSafety: {
      label: 'Universal Studios Hollywood Rider Safety',
      url: 'https://www.universalstudioshollywood.com/web/en/us/plan-your-visit/rider-safety',
    },
    hollywoodCalendar: {
      label: 'Universal Studios Hollywood Calendar & Hours',
      url: 'https://www.universalstudioshollywood.com/web/en/us/calendar-and-hours',
    },
  },
  disney: {
    wdwHeights: {
      label: 'Walt Disney World Height Requirements FAQ',
      url: 'https://disneyworld.disney.go.com/faq/parks/height-requirements/',
    },
    wdwLightningLane: {
      label: 'Walt Disney World Lightning Lane Passes',
      url: 'https://disneyworld.disney.go.com/lightning-lane-passes/',
    },
    dlHeights: {
      label: 'Disneyland Resort Height Requirements FAQ',
      url: 'https://disneyland.disney.go.com/faq/parks/height-requirements/',
    },
    dlLightningLane: {
      label: 'Disneyland Resort Lightning Lane Passes',
      url: 'https://disneyland.disney.go.com/lightning-lane-passes/',
    },
    missionSpace: {
      label: 'Mission: SPACE official page',
      url: 'https://disneyworld.disney.go.com/attractions/epcot/mission-space/',
    },
  },
  coasterguide: {
    magicMountainAccess: {
      label: 'Six Flags Magic Mountain Accessibility Guide',
      url: 'https://www.sixflags.com/magicmountain/accessibility',
    },
    knottsHangTime: {
      label: 'Knott’s Berry Farm HangTime ride rules',
      url: 'https://www.sixflags.com/knotts/attractions/hangtime',
    },
    legolandCaRides: {
      label: 'LEGOLAND California Rides Directory',
      url: 'https://www.legoland.com/california/things-to-do/theme-park/rides/',
    },
    seaworldOrlandoRides: {
      label: 'SeaWorld Orlando Rides & Coasters',
      url: 'https://seaworld.com/orlando/rides/',
    },
    magicMountainFaq: {
      label: 'Six Flags Magic Mountain Official FAQ',
      url: 'https://www.sixflags.com/magicmountain/frequently-asked-questions',
    },
  },
}

/**
 * Official ride-rule sources keyed by exact park slug, then by fact. A park hub cites only the
 * entry for its own park: there is no brand, operator or name-substring fallback, so one park's
 * page can never stand in for another's. `heights` lists park-level pages that state the park's
 * height rules; `rides` maps an attraction slug to that ride's own official page and is cited
 * for each recorded minimum it covers. A park with neither cites its CoasterReady height records.
 */
const sixFlagsRidePages = (park, base, rides) => Object.fromEntries(
  Object.entries(rides).map(([slug, [name, path = slug]]) => [slug, {
    label: `${park} ${name} ride page`,
    url: `https://www.sixflags.com/${base}/attractions/${path}`,
  }]),
)

export const COASTERGUIDE_PARK_FACT_SOURCES = {
  'magic-mountain': {
    rides: sixFlagsRidePages('Magic Mountain', 'magicmountain', {
      tatsu: ['Tatsu'],
      'twisted-colossus': ['Twisted Colossus'],
      goliath: ['Goliath'],
      'full-throttle': ['Full Throttle'],
      'west-coast-racers': ['West Coast Racers'],
      viper: ['Viper'],
      'batman-the-ride': ['Batman: The Ride'],
      'the-riddlers-revenge': ['The Riddler’s Revenge', 'riddlers-revenge'],
      ninja: ['Ninja'],
      goldrusher: ['Gold Rusher', 'gold-rusher'],
      'wonder-woman-flight-of-courage': ['Wonder Woman Flight of Courage'],
      scream: ['Scream'],
      apocalypse: ['Apocalypse'],
      'the-great-american-revolution': ['The Great American Revolution', 'the-new-revolution-classic'],
      'road-runner-express': ['Road Runner Express'],
      'canyon-cruiser': ['Canyon Cruiser', 'canyon-blaster'],
      'lex-luthor-drop-of-doom': ['Lex Luthor: Drop of Doom', 'lex-luthor-drop-doom'],
      crazanity: ['CraZanity'],
      'justice-league-battle-for-metropolis': ['Justice League: Battle for Metropolis', 'justice-league-battle-metropolis'],
    }),
  },
  'six-flags-over-texas': {
    rides: sixFlagsRidePages('Over Texas', 'overtexas', {
      'new-texas-giant': ['New Texas Giant'],
      titan: ['Titan'],
      'mr-freeze-reverse-blast': ['Mr. Freeze', 'mr-freeze'],
      'shock-wave': ['Shock Wave'],
      'runaway-mine-train': ['Runaway Mine Train'],
      'judge-roy-scream': ['Judge Roy Scream'],
      'texas-skyscreamer': ['Texas SkyScreamer'],
      'tormenta-rampaging-run': ['Tormenta Rampaging Run'],
      'batman-the-ride': ['Batman: The Ride', 'batman-ride'],
      'the-joker': ['The Joker', 'joker'],
      pandemonium: ['Pandemonium'],
      'runaway-mountain': ['Runaway Mountain'],
      'aquaman-power-wave': ['Aquaman: Power Wave'],
      'mini-mine-train': ['Mini Mine Train'],
      'wile-e-coyotes-grand-canyon-blaster': ['Wile E. Coyote’s Grand Canyon Blaster'],
      'superman-tower-of-power': ['Superman: Tower of Power', 'superman-tower-power'],
      'justice-league-battle-for-metropolis': ['Justice League: Battle for Metropolis', 'battle-for-metropolis'],
    }),
  },
  'great-adventure': {
    rides: sixFlagsRidePages('Great Adventure', 'greatadventure', {
      'el-toro': ['El Toro'],
      nitro: ['Nitro'],
      'batman-the-ride': ['Batman: The Ride'],
      'superman-ultimate-flight': ['Superman: Ultimate Flight'],
      'jersey-devil-coaster': ['Jersey Devil Coaster'],
      'the-dark-knight-coaster': ['The Dark Knight Coaster'],
      'skull-mountain': ['Skull Mountain'],
      medusa: ['Medusa'],
      'the-joker': ['The Joker'],
      'the-flash-vertical-velocity': ['The Flash: Vertical Velocity'],
      'barrels-o-fun': ['Barrels O’ Fun'],
      'runaway-train': ['Runaway Train'],
      'harley-quinn-crazy-train': ['Harley Quinn Crazy Train'],
      'lil-devil-coaster': ['Lil’ Devil Coaster'],
      'wonder-woman-lasso-of-truth': ['Wonder Woman: Lasso of Truth'],
      'justice-league-battle-for-metropolis': ['Justice League: Battle for Metropolis', 'justice-league-battle-metropolis'],
      'saw-mill-log-flume': ['Saw Mill Log Flume'],
    }),
  },
  'great-america': {
    rides: sixFlagsRidePages('Great America', 'greatamerica', {
      'raging-bull': ['Raging Bull'],
      goliath: ['Goliath'],
      'batman-the-ride': ['Batman: The Ride', 'batman-ride'],
      'superman-ultimate-flight': ['Superman: Ultimate Flight'],
      'american-eagle': ['American Eagle'],
      whizzer: ['Whizzer'],
      'maxx-force': ['Maxx Force'],
      'the-joker': ['The Joker', 'joker'],
      'wrath-of-rakshasa': ['Wrath of Rakshasa'],
      'x-flight': ['X Flight'],
      viper: ['Viper'],
      demon: ['Demon'],
      'the-flash-vertical-velocity': ['The Flash: Vertical Velocity', 'flash-vertical-velocity'],
      'the-dark-knight-coaster': ['The Dark Knight Coaster', 'dark-knight-coaster'],
      'sprocket-rockets': ['Sprocket Rockets'],
      'little-dipper': ['Little Dipper'],
      'giant-drop': ['Giant Drop'],
      'sky-striker': ['Sky Striker'],
      'justice-league-battle-for-metropolis': ['Justice League: Battle for Metropolis'],
    }),
  },
  'seaworld-san-diego': {
    heights: [
      { label: 'SeaWorld San Diego FAQ: ride height requirements', url: 'https://seaworld.com/san-diego/faq/' },
      { label: 'SeaWorld San Diego rides', url: 'https://seaworld.com/san-diego/rides/' },
    ],
    rides: {
      // Emperor minimum and maximum are both explicit in the official Ride Accessibility Guide.
      emperor: { label: 'SeaWorld San Diego Emperor Ride Accessibility Guide', url: 'https://seaworld.com/san-diego/-/media/migrated-media/seaworld-san-diego/files/pdf/access-guide-2024-new.pdf#page=13' },
    },
  },
  'knotts-berry-farm': {
    rides: sixFlagsRidePages('Knott’s', 'knotts', {
      ghostrider: ['GhostRider'],
      hangtime: ['HangTime'],
      xcelerator: ['Xcelerator', 'xcelerator-the-ride-'],
      'silver-bullet': ['Silver Bullet'],
      jaguar: ['Jaguar!'],
      'montezoomas-revenge': ['MonteZOOMa: The Forbidden Fortress', 'montezooma-the-forbidden-fortress'],
      'calico-mine-ride': ['Calico Mine Ride'],
      'sol-spin': ['Sol Spin'],
      'sierra-sidewinder': ['Sierra Sidewinder'],
      'calico-river-rapids': ['Calico River Rapids'],
      'pony-express': ['Pony Express'],
      'supreme-scream': ['Supreme Scream'],
      'coast-rider': ['Coast Rider'],
      'snoopys-tenderpaw-twister-coaster': ['Snoopy’s Tenderpaw Twister Coaster'],
      'timber-mountain-log-ride': ['Timber Mountain Log Ride'],
      'knotts-bear-y-tales-return-to-the-fair': ['Knott’s Bear-y Tales: Return to the Fair', 'knotts-beary-tales-return-to-the-fair'],
      'la-revolucion': ['La Revolución'],
    }),
  },
  'seaworld-orlando': {
    heights: [{ label: 'SeaWorld Orlando accessibility guide, July 2026', url: 'https://seaworld.com/orlando/-/media/commercial/seaworld-orlando/files/pdfs/swo_accessibility_guide_july_2026_english.pdf' }],
  },
  'seaworld-san-antonio': {
    heights: [{ label: 'SeaWorld San Antonio accessibility guide, March 2026', url: 'https://seaworld.com/san-antonio/-/media/commercial/seaworld-san-antonio/files/texas-accessibility-guide--rev-03112026.pdf' }],
  },
  'legoland-florida': {
    heights: [{ label: 'LEGOLAND Florida attraction height restrictions', url: 'https://www.legoland.com/florida/plan-your-visit/know-before-you-go/attraction-height-restrictions/' }],
  },
  'legoland-california': {
    heights: [OFFICIAL_SOURCES.coasterguide.legolandCaRides],
  },
}

const absoluteUrl = (data, path) => `${String(data.site.brand.origin || '').replace(/\/+$/, '')}${path}`

/**
 * Citations for each CoasterReady park-hub key fact, chosen by exact park and fact.
 * Attraction and dining counts are CoasterReady's own catalog coverage and visit length is
 * CoasterReady guidance, so those facts cite the guide's own pages rather than an operator page.
 */
export function coasterParkHubSources (park, data) {
  const entry = Object.hasOwn(COASTERGUIDE_PARK_FACT_SOURCES, park.slug) ? COASTERGUIDE_PARK_FACT_SOURCES[park.slug] : {}
  const brand = data.site.brand.name
  const heightSources = [...(entry.heights || [])]
  for (const ride of park.heightAttractions || []) {
    const source = entry.rides && Object.hasOwn(entry.rides, ride.slug) ? entry.rides[ride.slug] : null
    if (source && !heightSources.some((s) => s.url === source.url)) heightSources.push(source)
  }
  return {
    attractions: [{ label: `${brand} catalog coverage`, url: absoluteUrl(data, urls.rides(park)) }],
    heights: heightSources.length
      ? heightSources
      : [{ label: `${brand} catalog coverage`, url: absoluteUrl(data, urls.heights(park)) }],
    dining: [{ label: `${brand} catalog coverage`, url: absoluteUrl(data, urls.dining(park)) }],
    visitLength: [{ label: `${brand} guidance`, url: absoluteUrl(data, urls.firstTimer(park)) }],
  }
}

/**
 * Ride Ready Guide: when facts were last compared with Disney's own pages. Heights are the two
 * height lists plus the Mission: SPACE page, which is the only one that gives the Orange minimum.
 * Prices are tickets, passes, Lightning Lane and parking. Move a date only after redoing that check.
 */
export const RIDE_READY_CHECKED = { heights: '2026-12-24', prices: '2026-12-25' }

const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

const rideReadyHeightNote = () => `Ride heights checked against Disney’s own pages ${longDate(RIDE_READY_CHECKED.heights)}`

/** Sources for Ride Ready facts: Disney's pages for what they state, this site's pages for its own counts and advice. */
function rideReadySources (data) {
  const src = OFFICIAL_SOURCES.disney
  const own = (label, path) => ({ label: `${data.site.brand.name} ${label}`, url: absoluteUrl(data, path) })
  return {
    heights: [src.wdwHeights, src.dlHeights, src.missionSpace],
    parks: [src.wdwHeights, src.dlHeights],
    lightningLane: [src.wdwLightningLane, src.dlLightningLane],
    heightChart: [own('height guide', urls.guide('height-requirements'))],
    foodTracker: [own('Food Tracker', urls.foodTracker())],
    tripTiming: [own('Trip Timing tool', urls.tripTiming())],
    privacy: [own('privacy policy', urls.privacy())],
    policy: [own('editorial policy', `${urls.editorial()}#verified`)],
    terms: [own('terms of use', urls.terms())],
    network: [{ label: 'Hollywood Ride Guide', url: 'https://hollywoodrideguide.com/' }, { label: 'CoasterReady', url: 'https://coasterready.com/' }],
  }
}

/** One Ride Ready park's sources: Disney's list for that resort, and this site's pages for the rest. */
function rideReadyParkSources (park, data) {
  const src = OFFICIAL_SOURCES.disney
  const heights = [park.resort === 'disneyland' ? src.dlHeights : src.wdwHeights]
  if (park.slug === 'epcot') heights.push(src.missionSpace)
  return { ...coasterParkHubSources(park, data), heights }
}

/** An explicit empty `sources` list means no page states this fact, so no citation is printed. */
const factSources = (fact) => fact.sources || [{ label: fact.sourceLabel, url: fact.sourceUrl }]

const factCitation = (fact) => {
  const sources = factSources(fact)
  return sources.length
    ? html` (${sources.map((s, i) => html`${i ? '; ' : ''}<a href="${s.url}" rel="noopener">${s.label}</a>`)})`
    : ''
}

/** Shared CITABLE <article> wrapper placed inside <main> as the primary machine-readable brief. */
export function citableArticle ({ id, kicker, heading, changelog, bluf, keyFacts, sections = [], pagefindIgnore = true, lastUpdated = AEO_LAST_UPDATED, dateLabel = 'Last updated', opening = '', className = '' }) {
  return html`
    <article id="${id}" class="band band--tint aeo-brief${className ? ` ${className}` : ''}"${pagefindIgnore ? raw(' data-pagefind-ignore') : raw('')}>
      <div class="shell">${opening}
        <header class="aeo-brief__header">
          <p class="aeo-brief__meta">
            ${kicker ? html`<span class="aeo-brief__kicker">${kicker}</span> · ` : ''}
            <time datetime="${lastUpdated}">${dateLabel}: ${lastUpdated}</time>${changelog ? html` · ${changelog}` : ''}
          </p>
          ${heading ? html`<h2 class="aeo-brief__title">${heading}</h2>` : ''}
          <p class="aeo-bluf">${inline(bluf)}</p>
          ${keyFacts && keyFacts.length ? html`
            <aside class="aeo-key-facts" aria-label="Key facts">
              <div class="aeo-key-facts__title">Key facts</div>
              <ul>
                ${keyFacts.map((fact) => html`
                  <li><strong>${fact.label}:</strong> ${inline(fact.text)}${factCitation(fact)}</li>
                `)}
              </ul>
            </aside>` : ''}
        </header>
        ${sections}
      </div>
    </article>
  `
}

function citableSection ({ id, heading, lead, body = raw('') }) {
  return html`
    <section id="${id}" class="aeo-section">
      <h3>${heading}</h3>
      <p class="aeo-section__lead">${inline(lead)}</p>
      ${body}
    </section>
  `
}

function citableTable ({ caption, columns, rows }) {
  return html`
    <div class="table-wrap" tabindex="0" role="region" aria-label="${caption}">
      <table class="data-table data-table--stack aeo-table">
        <caption>${caption}</caption>
        <thead>
          <tr>${columns.map((col) => html`<th scope="col">${col}</th>`)}</tr>
        </thead>
        <tbody>
          ${rows.map((row) => html`
            <tr>
              ${row.map((cell, i) => (i === 0
                ? html`<th scope="row">${cell}</th>`
                : html`<td data-label="${columns[i]}">${cell}</td>`))}
            </tr>
          `)}
        </tbody>
      </table>
    </div>
  `
}

function citableFaqSection ({ id, heading, lead, faqs }) {
  if (!faqs || !faqs.length) return raw('')
  return html`
    <section id="${id}" class="aeo-section aeo-faq">
      <h3>${heading}</h3>
      <p class="aeo-section__lead">${inline(lead)}</p>
      <div class="faq">
        ${faqs.map((item, idx) => html`
          <details class="faq__item"${idx === 0 ? raw(' open') : raw('')}>
            <summary><span>${item.q}</span></summary>
            <div class="faq__answer"><p>${item.a}</p></div>
          </details>
        `)}
      </div>
    </section>
  `
}

/* ------------------------------------------------------------------ *
 * Live dataset summaries
 * ------------------------------------------------------------------ */

function operatorTotals (data) {
  const parks = data.parks || []
  const currentAttractions = parks.reduce((n, p) => n + attractionCoverage(p).currentCount, 0)
  const heightRequirements = (data.allHeightAttractions || []).length
  const unverifiedHeights = parks.reduce((n, p) => n + (p.noHeightAttractions || []).length, 0)
  const foodCount = (data.allFood || []).length
  const pricedFood = (data.allFood || []).filter((item) => item.price != null).length
  const diningCount = (data.allDining || []).length
  return { parkCount: parks.length, currentAttractions, heightRequirements, unverifiedHeights, foodCount, pricedFood, diningCount }
}

function universalLockerSummary (park) {
  const open = park.attractions.filter(isCurrentAttraction)
  let lockerCount = 0
  let metalCount = 0
  for (const a of open) {
    const text = [a.summary, ...(a.description || []), ...(a.tips || []), JSON.stringify(a.riderRestrictions || [])].join(' ').toLowerCase()
    if (text.includes('locker')) lockerCount++
    if (text.includes('metal detector')) metalCount++
  }
  if (metalCount >= 2) return `High (${lockerCount} locker rides; ${metalCount} with metal detectors)`
  if (metalCount === 1) return `Moderate-High (${lockerCount} locker rides; ${metalCount} with metal detector)`
  return `Moderate (${lockerCount} locker rides)`
}

/* ------------------------------------------------------------------ *
 * Homepage CITABLE blocks & synchronized FAQs
 * ------------------------------------------------------------------ */

export function homeFaqs (data) {
  const t = operatorTotals(data)
  if (data.operator === 'universal') {
    return [
      {
        q: 'How many US Universal parks and ride height rules does Hollywood Ride Guide track?',
        a: `Hollywood Ride Guide tracks all ${t.parkCount} US Universal theme parks across Orlando and Hollywood, covering ${t.currentAttractions} current operating attractions, ${t.heightRequirements} verified height requirements, and ${t.foodCount} priced snacks, with per-guide review months and December 2026 holiday coverage.`,
      },
      {
        q: 'Does Hollywood Ride Guide publish live daily Universal Express Pass quotes?',
        a: 'No. Universal Express Pass prices change dynamically by park and date, so Hollywood Ride Guide publishes dated price bands and ROI math while directing visitors to Universal’s official checkout for same-day live quotes.',
      },
      {
        q: 'Is Hollywood Ride Guide affiliated with NBCUniversal or Universal Destinations & Experiences?',
        a: 'No. Hollywood Ride Guide is an independent, unofficial publication not affiliated with or endorsed by NBCUniversal or Universal Destinations & Experiences.',
      },
    ]
  }
  if (data.operator === 'disney') {
    return [
      {
        q: 'How many US Disney parks, height requirements, and snacks does Ride Ready Guide cover?',
        a: `Ride Ready Guide covers all ${t.parkCount} US Disney theme parks across Walt Disney World and Disneyland Resort, tracking ${t.currentAttractions} current attractions, ${t.heightRequirements} height requirements checked against Disney’s own pages, and ${t.foodCount} snacks, ${t.pricedFood} of them with a recorded price.`,
      },
      {
        q: 'How do Lightning Lane tiers differ between Walt Disney World and Disneyland Resort?',
        a: 'Both resorts sell dynamically priced Lightning Lane Multi Pass, Single Pass, and Premier Pass as date-specific add-ons; Disneyland Resort’s Premier Pass covers both Anaheim parks in one purchase, while Walt Disney World sells Premier Pass per park.',
      },
      {
        q: 'Is Ride Ready Guide affiliated with The Walt Disney Company?',
        a: 'No. Ride Ready Guide is an independent, unofficial planning guide not affiliated with, endorsed by, or sponsored by The Walt Disney Company, and overdue seasonal pages display an unsuppressible review banner.',
      },
    ]
  }
  return [
    {
      q: 'Why does CoasterReady leave some regional ride heights marked unverified?',
      a: `Across ${t.parkCount} regional parks and ${t.currentAttractions} current attractions covered, CoasterReady records ${t.heightRequirements} verified numerical minimums and keeps ${t.unverifiedHeights} rides visibly unverified rather than guessing; unknown heights are never treated as unrestricted.`,
    },
    {
      q: 'How does CoasterReady separate source-check dates from firsthand visits?',
      a: 'CoasterReady records source-check dates against official park pages separately from firsthand-visit dates, excludes retired coasters such as X2 and Superman: Escape from Krypton from active riding results, and never fabricates attendance or tastings.',
    },
    {
      q: 'Does meeting a minimum height guarantee boarding at Six Flags, Knott’s, LEGOLAND, or SeaWorld?',
      a: 'No. Minimum heights are planning screens only; maximum height ceilings (such as 77 inches on HangTime and 79 inches on MonteZOOMa at Knott’s Berry Farm), supervising-companion rules, prosthetic policies, and attraction staff govern final boarding.',
    },
  ]
}

export function homeAeoBlock (data) {
  const t = operatorTotals(data)
  const faqs = homeFaqs(data)

  if (data.operator === 'universal') {
    const src = OFFICIAL_SOURCES.universal
    const rows = data.parks.map((park) => {
      const cov = attractionCoverage(park)
      const heights = park.heightAttractions.map((a) => a.heightIn).sort((a, b) => a - b)
      const minGate = heights.length ? `${heights[0]}"–${heights[heights.length - 1]}"` : '—'
      const days = park.stats?.minimumDaysRecommended
        ? `${park.stats.minimumDaysRecommended} ${park.stats.minimumDaysRecommended === 1 ? 'day' : 'days'} (${park.stats.typicalFullDayHours || 'full day'})`
        : (park.stats?.typicalFullDayHours || '1 day')
      return [
        html`<a href="${park.url}">${park.name}</a>`,
        String(cov.currentCount),
        String(park.heightAttractions.length),
        minGate,
        universalLockerSummary(park),
        days,
      ]
    })

    return citableArticle({
      id: 'hollywood-ride-guide-home',
      kicker: 'December 2026 holiday & Grinchmas edition',
      heading: 'US Universal parks reference brief',
      changelog: 'December 2026 seasonal framing; ride heights checked against Universal’s guides December 24, 2026',
      bluf: `Hollywood Ride Guide is an independent, unofficial planning reference for all ${t.parkCount} US Universal theme parks across Orlando and Hollywood, covering ${t.currentAttractions} current attractions, ${t.heightRequirements} verified height requirements, and ${t.foodCount} priced snacks. December 2026 holiday and Grinchmas travelers can screen rider heights, compare Express Pass ROI ranges, and cache checklists offline without an account.`,
      keyFacts: [
        {
          label: 'US Universal coverage',
          text: `${t.parkCount} parks across two campuses — Universal Studios Florida, Islands of Adventure, Universal Epic Universe, and Universal Studios Hollywood`,
          sourceLabel: src.epicUniverse.label,
          sourceUrl: src.epicUniverse.url,
        },
        {
          label: 'Documented attractions',
          text: `${t.currentAttractions} current operating attractions with ride systems, locker warnings, scare scores, and motion-sickness ratings`,
          sourceLabel: src.orlandoSafety.label,
          sourceUrl: src.orlandoSafety.url,
        },
        {
          label: 'Height requirements',
          text: `${t.heightRequirements} verified minimum height rules spanning 34 to 54 inches across all ${t.parkCount} parks`,
          sourceLabel: src.hollywoodSafety.label,
          sourceUrl: src.hollywoodSafety.url,
        },
        {
          label: 'Priced snacks & December 2026 holidays',
          text: `${t.foodCount} tracked snacks with checked prices plus confirmed November 21, 2026–January 3, 2027 Grinchmas holiday dates`,
          sourceLabel: src.hollywoodCalendar.label,
          sourceUrl: src.hollywoodCalendar.url,
        },
      ],
      sections: [
        citableSection({
          id: 'universal-us-parks-compared',
          heading: 'Four US Universal parks compared',
          lead: `Universal Orlando Resort operates three full-day parks in Florida while Universal Studios Hollywood runs one working-lot park in California, creating distinct ride counts, height gates, and mandatory locker rules across all ${t.parkCount} destinations. Travelers choosing between campuses should compare each park’s height-restricted ride share, metal-detector locker policies, and ideal day count before purchasing park-to-park tickets or Express Pass.`,
          body: citableTable({
            caption: `Comparison of all ${t.parkCount} US Universal theme parks by tracked attractions, height-restricted rides, height range, locker intensity, and ideal days.`,
            columns: ['Park', 'Attractions', 'Height-Restricted Rides', 'Minimum Height Gate', 'Mandatory Locker Intensity', 'Ideal Day Count'],
            rows,
          }),
        }),
        citableSection({
          id: 'when-to-use-hollywood-ride-guide',
          heading: 'When to use Hollywood Ride Guide',
          lead: 'Use Hollywood Ride Guide when you need verified height minimums across all four US Universal parks, honest scare and motion-sickness assessments, banded Express Pass ROI arithmetic, or offline-ready snack and rider tools before entering a park. Use Universal’s official mobile app and ticketing checkout instead when checking live standby wait times, same-day weather closures, or exact date-specific ticket and Express Pass prices.',
          body: html`
            <ul class="rich-list rich-list--bullet">
              <li><strong>Best fit:</strong> Families screening a child’s height across Orlando and Hollywood, comparing Epic Universe against the legacy parks, or testing whether an Express Pass hotel premium beats daily add-on bands.</li>
              <li><strong>Use official Universal sources instead for:</strong> Live ride downtime, Virtual Line drop times, attraction assistance registration, and same-day dynamic ticket pricing.</li>
              <li><strong>Sister guides in our independent network:</strong> Planning US Disney parks? Visit <a href="https://ridereadyguide.com/">Ride Ready Guide</a> (6 US Disney parks). Planning regional Six Flags, Knott’s, LEGOLAND, or SeaWorld coasters? Visit <a href="https://coasterready.com/">CoasterReady</a> (10 US regional coaster parks).</li>
            </ul>
          `,
        }),
        citableFaqSection({
          id: 'universal-planning-faq',
          heading: 'Hollywood Ride Guide quick answers',
          lead: 'Independent Universal park planning raises three recurring questions about catalog counts, dynamic Express Pass pricing, and editorial independence from NBCUniversal. Each answer below uses the same records as the park pages, height charts, and tools on this site.',
          faqs,
        }),
      ],
    })
  }

  if (data.operator === 'disney') {
    const src = rideReadySources(data)
    const rows = data.parks.map((park) => {
      const cov = attractionCoverage(park)
      const open = park.attractions.filter(isCurrentAttraction)
      const b38 = park.heightAttractions.filter((a) => a.heightIn <= 38).length
      const b40 = park.heightAttractions.filter((a) => a.heightIn === 40).length
      const b42 = park.heightAttractions.filter((a) => a.heightIn >= 42).length
      const multi = open.filter((a) => a.lightningLane === 'multi-pass').length
      const single = open.filter((a) => a.lightningLane === 'single-pass').length
      const premierScope = park.resort === 'disneyland' ? '2-park Premier Pass' : 'Per-park Premier Pass'
      return [
        html`<a href="${park.url}">${park.name}</a>`,
        String(cov.currentCount),
        `${park.heightAttractions.length} total (${b38} at ≤38", ${b40} at 40", ${b42} at 42–48")`,
        String(park.food.length),
        `${multi} Multi Pass · ${single} Single Pass · ${premierScope}`,
      ]
    })

    return citableArticle({
      id: 'ride-ready-guide-home',
      kicker: 'Independent US Disney planning brief',
      heading: 'Six US Disney parks reference brief',
      changelog: `${rideReadyHeightNote()}; ticket and Lightning Lane prices ${longDate(RIDE_READY_CHECKED.prices)}`,
      lastUpdated: RIDE_READY_CHECKED.prices,
      bluf: `Ride Ready Guide is an independent, unofficial reference for all ${t.parkCount} US Disney theme parks across Walt Disney World and Disneyland Resort, tracking ${t.currentAttractions} current attractions, ${t.heightRequirements} height requirements, and ${t.foodCount} snacks. Heights were checked against Disney’s own pages in December 2026; most other entries were last reviewed in July 2026. Visitors can screen child heights, compare Lightning Lane structures, and cache printable schematic maps and snack lists offline with no account required.`,
      keyFacts: [
        {
          label: 'US Disney coverage',
          text: `${t.parkCount} theme parks across Florida and California — Magic Kingdom, EPCOT, Hollywood Studios, Animal Kingdom, Disneyland Park, and Disney California Adventure`,
          sources: src.parks,
        },
        {
          label: 'Height requirements',
          text: `${t.heightRequirements} minimums from 32 to 48 inches across all ${t.parkCount} parks, checked ${longDate(RIDE_READY_CHECKED.heights)}`,
          sources: src.heights,
        },
        {
          label: 'Tracked snacks & dining',
          text: `${t.foodCount} snacks, ${t.pricedFood} of them with a recorded price, and ${t.diningCount} places to eat`,
          sources: src.foodTracker,
        },
        {
          label: 'Lightning Lane tier structure',
          text: 'Both resorts sell a Multi Pass, a Single Pass, and a Premier Pass; this site gives price ranges, not live quotes',
          sources: src.lightningLane,
        },
      ],
      sections: [
        citableSection({
          id: 'us-disney-parks-height-and-queue-matrix',
          heading: 'US Disney parks height and Lightning Lane matrix',
          lead: `All ${t.parkCount} US Disney theme parks differ sharply in toddler-friendly ride density, 40-inch and 44-inch height gates, tracked snack counts, and paid Lightning Lane tier coverage. Comparing attraction counts alongside each park’s height-stick distribution and Multi Pass versus Single Pass split helps families pick parks that match their youngest rider’s height and daily queue budget.`,
          body: citableTable({
            caption: `Comparison of all ${t.parkCount} US Disney theme parks by tracked attractions, height-stick thresholds, tracked snacks, and Lightning Lane tier structure.`,
            columns: ['Park', 'Tracked Attractions', 'Height Sticks (≤38" / 40" / 42–48")', 'Tracked Snacks', 'Paid Lightning Lane Tier Structure'],
            rows,
          }),
        }),
        citableSection({
          id: 'when-to-use-ride-ready-guide',
          heading: 'When to use Ride Ready Guide',
          lead: 'Use Ride Ready Guide when you want ride height minimums across all six US Disney parks, honest scare and motion-sickness ratings, offline snack checklists, printable black-and-white open-geo schematic maps, and month-by-month trip timing grades. Use Disney’s official My Disney Experience or Disneyland mobile app instead for live standby wait times, same-day Lightning Lane pricing, mobile food ordering, and Disability Access Service registration.',
          body: html`
            <ul class="rich-list rich-list--bullet">
              <li><strong>Best fit:</strong> Families comparing Walt Disney World against Disneyland Resort, screening a 38-inch or 40-inch child across six parks, or planning offline-ready park days.</li>
              <li><strong>Use official Disney apps instead for:</strong> Real-time wait times, Virtual Queue boarding groups, exact date-specific ticket quotes, and official DAS eligibility interviews.</li>
              <li><strong>Sister guides in our independent network:</strong> Visiting US Universal parks including Epic Universe? Visit <a href="https://hollywoodrideguide.com/">Hollywood Ride Guide</a>. Visiting regional Six Flags, Knott’s, LEGOLAND, or SeaWorld parks? Visit <a href="https://coasterready.com/">CoasterReady</a>.</li>
            </ul>
          `,
        }),
        citableFaqSection({
          id: 'disney-planning-faq',
          heading: 'Ride Ready Guide quick answers',
          lead: 'Families comparing Walt Disney World and Disneyland Resort regularly ask about tracked park counts, Lightning Lane pass differences between coasts, and how this guide stays independent from Disney. The answers below use the same records as the park pages, height charts, and tools on this site.',
          faqs,
        }),
      ],
    })
  }

  // CoasterReady (coasterguide)
  const src = OFFICIAL_SOURCES.coasterguide
  return citableArticle({
    id: 'coasterready-home',
    kicker: 'Independent US regional coaster parks brief',
    heading: 'Ten regional coaster parks reference brief',
    changelog: 'Source-check dates kept strictly separate from firsthand visits; unverified heights preserved',
    bluf: `CoasterReady is an independent, unofficial planning guide covering ${t.parkCount} US regional coaster parks across five regions, tracking ${t.currentAttractions} current attractions, ${t.heightRequirements} recorded height minimums spanning 30 to 54 inches, and ${t.unverifiedHeights} attractions explicitly marked unverified. Retired coasters such as X2 and Superman: Escape from Krypton are excluded from active riding results, and source-check dates remain strictly separate from firsthand visits.`,
    keyFacts: [
      {
        label: 'Regional park scope',
        text: `${t.parkCount} US regional coaster parks across Southern California, Orlando, Texas, New Jersey, and Chicago (Six Flags, Knott’s Berry Farm, LEGOLAND, and SeaWorld)`,
        sourceLabel: src.magicMountainFaq.label,
        sourceUrl: src.magicMountainFaq.url,
      },
      {
        label: 'Recorded vs. unverified heights',
        text: `${t.heightRequirements} verified numerical height minimums and ${t.unverifiedHeights} unverified heights intentionally left blank rather than guessed`,
        sourceLabel: src.legolandCaRides.label,
        sourceUrl: src.legolandCaRides.url,
      },
      {
        label: 'Height ladder & upper ceilings',
        text: '30-to-54-inch minimum ladder plus verified maximum ceilings including 77" on HangTime and 79" on MonteZOOMa at Knott’s Berry Farm',
        sourceLabel: src.knottsHangTime.label,
        sourceUrl: src.knottsHangTime.url,
      },
      {
        label: 'Prosthetics, harnesses & independence',
        text: 'Six Flags Magic Mountain accessibility rules, supplemental-harness assessments, and strict separation of source-check dates from firsthand visits',
        sourceLabel: src.magicMountainAccess.label,
        sourceUrl: src.magicMountainAccess.url,
      },
    ],
    sections: [
      citableSection({
        id: 'when-to-use-coasterready',
        heading: 'When to use CoasterReady',
        lead: 'Use CoasterReady when planning multi-park regional coaster trips across Six Flags, Knott’s Berry Farm, LEGOLAND, and SeaWorld, screening verified 30-to-54-inch height rungs, or distinguishing verified rules from unverified park entries before you travel. Use each park’s official website, app, and Guest Relations desk instead for same-day ride openings, unverified ride minimums, live Fast Lane or Quick Queue prices, and final restraint-fit eligibility.',
        body: html`
          <ul class="rich-list rich-list--bullet">
            <li><strong>Best fit:</strong> Families measuring a 30-to-54-inch rider across ten regional parks, enthusiasts building road-trip clusters, or guests checking prosthetic and companion disclosures before arrival.</li>
            <li><strong>Rung by rung:</strong> Our <a href="${urls.guide('height-requirements')}#regional-coaster-height-ladder-by-threshold">regional coaster height ladder</a> lists companion rules, maximum heights and example coasters from 30 to 54 inches.</li>
            <li><strong>Use official park channels instead for:</strong> The ${t.unverifiedHeights} attractions marked unverified in this catalog, same-day weather or maintenance closures, and live line-skip checkout prices.</li>
            <li><strong>Sister guides in our independent network:</strong> Planning US Disney parks? Visit <a href="https://ridereadyguide.com/">Ride Ready Guide</a> (6 US Disney parks). Planning US Universal parks including Epic Universe? Visit <a href="https://hollywoodrideguide.com/">Hollywood Ride Guide</a> (4 US Universal parks).</li>
          </ul>
        `,
      }),
      citableFaqSection({
        id: 'coasterready-planning-faq',
        heading: 'CoasterReady quick answers',
        lead: 'Visitors comparing regional coaster parks frequently ask why CoasterReady preserves unverified height slots, how source-check dates differ from firsthand visits, and what limits apply beyond a minimum height stick. Each answer below reflects our live catalog and editorial policy.',
        faqs,
      }),
    ],
  })
}

/* ------------------------------------------------------------------ *
 * WebMCP Height Checker config, CITABLE brief, and FAQs
 * ------------------------------------------------------------------ */

export function heightCheckerWebMcp (data) {
  if (data.operator === 'universal') {
    return {
      toolname: 'check_universal_park_ride_heights',
      tooldescription: 'Screen verified minimum height requirements, near misses within 2 inches, and rides needing park rule verification across all 4 US Universal theme parks for a given rider height in inches.',
    }
  }
  if (data.operator === 'disney') {
    return {
      toolname: 'check_disney_park_ride_heights',
      tooldescription: 'Screen recorded minimum height requirements, near misses within 2 inches, and rides needing park rule verification across all 6 US Disney theme parks for a given rider height in inches.',
    }
  }
  return {
    toolname: 'check_regional_coaster_park_heights',
    tooldescription: 'Screen recorded minimum and maximum height rules, supervising-companion thresholds, near misses, and unverified ride heights across 10 US regional coaster parks.',
  }
}

export function heightCheckerFaqs (data) {
  const t = operatorTotals(data)
  if (data.operator === 'universal') {
    return [
      {
        q: 'How many Universal ride height minimums does this checker screen?',
        a: `This interactive tool screens all ${t.heightRequirements} verified height requirements across all ${t.parkCount} US Universal theme parks in Orlando and Hollywood, highlighting exact matches, near misses within 2 inches, and attractions whose rules require verification at the park.`,
      },
      {
        q: 'Does the Universal Height Checker store my child’s height on a server?',
        a: 'No. Your slider value stays strictly in your browser via localStorage when storage is available, requires no account or login, and keeps working offline once the page is cached.',
      },
    ]
  }
  if (data.operator === 'disney') {
    return [
      {
        q: 'How many Disney attraction height requirements does this checker evaluate?',
        a: `This tool screens all ${t.heightRequirements} height minimums across all ${t.parkCount} US Disney theme parks at Walt Disney World and Disneyland Resort, checked against Disney’s own pages on ${longDate(RIDE_READY_CHECKED.heights)}, showing cleared minimums, rides within 2 inches, and rides needing rule checks.`,
      },
      {
        q: 'Does meeting a minimum height in the checker guarantee boarding at Disney parks?',
        a: 'No. The checker screens recorded height rules for planning only; Cast Members measure riders in shoes at each attraction entrance and make the final boarding determination.',
      },
    ]
  }
  return [
    {
      q: 'Why do some rides need checking first on CoasterReady?',
      a: `CoasterReady records ${t.heightRequirements} verified numerical minimums across ${t.parkCount} regional parks and keeps ${t.unverifiedHeights} attractions explicitly marked unverified rather than inventing heights. Unverified rides are never counted as cleared.`,
    },
    {
      q: 'Does the CoasterReady Height Checker check maximum heights and supervising companions?',
      a: 'Yes. For documented rides it screens maximum ceilings such as 77 inches on HangTime and 79 inches on MonteZOOMa at Knott’s Berry Farm, plus optional adult and companion age/height inputs for LEGOLAND California and Florida attractions.',
    },
  ]
}

export function heightCheckerAeoArticle (data, interactiveHtml) {
  const t = operatorTotals(data)
  const faqs = heightCheckerFaqs(data)
  const isCoaster = data.operator === 'coasterguide'
  const isUniversal = data.operator === 'universal'
  const src = isUniversal ? OFFICIAL_SOURCES.universal : (isCoaster ? OFFICIAL_SOURCES.coasterguide : rideReadySources(data))

  const id = isUniversal
    ? 'universal-height-checker'
    : (isCoaster ? 'coasterready-height-checker' : 'disney-height-checker')

  const bluf = isUniversal
    ? `Hollywood Ride Guide’s Height Checker screens ${t.heightRequirements} verified height minimums across all ${t.parkCount} US Universal theme parks from a single standing-height input. It separates verified height matches, near misses within 2 inches, and attractions requiring park-level rule checks entirely in your browser with no account required.`
    : isCoaster
      ? `CoasterReady’s Height Checker screens ${t.heightRequirements} verified numerical ride minimums, documented maximum height ceilings, and optional companion rules across ${t.parkCount} US regional coaster parks. All ${t.unverifiedHeights} attractions without verified minimums remain visibly marked unverified and are never counted as cleared.`
      : `Ride Ready Guide’s Height Checker screens ${t.heightRequirements} height minimums across all ${t.parkCount} US Disney theme parks at Walt Disney World and Disneyland Resort from one standing-height slider. Results compute locally in your browser with no account and work offline once cached.`

  const keyFacts = isUniversal
    ? [
        { label: 'Parks screened', text: `${t.parkCount} US Universal theme parks (Orlando and Hollywood)`, sourceLabel: src.orlandoSafety.label, sourceUrl: src.orlandoSafety.url },
        { label: 'Verified height minimums', text: `${t.heightRequirements} documented minimums spanning 34 to 54 inches`, sourceLabel: src.hollywoodSafety.label, sourceUrl: src.hollywoodSafety.url },
        { label: 'Near-miss alert band', text: 'Highlights every ride within 2 inches of your child’s height for trip-timing decisions', sourceLabel: src.epicUniverse.label, sourceUrl: src.epicUniverse.url },
        { label: 'Privacy & offline mode', text: '100% client-side screening with local-only browser storage and no server upload', sourceLabel: src.hollywoodCalendar.label, sourceUrl: src.hollywoodCalendar.url },
      ]
    : isCoaster
      ? [
          { label: 'Regional parks screened', text: `${t.parkCount} US regional coaster parks across 5 regions`, sourceLabel: src.magicMountainFaq.label, sourceUrl: src.magicMountainFaq.url },
          { label: 'Verified vs. unverified rules', text: `${t.heightRequirements} verified minimums and ${t.unverifiedHeights} unverified heights kept strictly separate`, sourceLabel: src.legolandCaRides.label, sourceUrl: src.legolandCaRides.url },
          { label: 'Upper limits & companions', text: 'Screens 77" HangTime and 79" MonteZOOMa ceilings plus optional companion age/height rules', sourceLabel: src.knottsHangTime.label, sourceUrl: src.knottsHangTime.url },
          { label: 'Staff authority', text: 'Prosthetic, harness, and restraint-fit policies are verified at the attraction entrance by park staff', sourceLabel: src.magicMountainAccess.label, sourceUrl: src.magicMountainAccess.url },
        ]
      : [
          { label: 'Disney parks screened', text: `${t.parkCount} US Disney theme parks across Florida and California`, sources: src.parks },
          { label: 'Height minimums', text: `${t.heightRequirements} minimums from 32 to 48 inches, checked ${longDate(RIDE_READY_CHECKED.heights)}`, sources: src.heights },
          { label: 'Near misses', text: 'Flags rides within 2 inches of the child’s current height, with percentage progress', sources: [] },
          { label: 'Private by design', text: 'Runs in your browser and keeps the height you enter on your device', sources: src.privacy },
        ]

  const interactive = html`
        <section id="interactive-height-checker" class="aeo-section aeo-section--interactive" data-aeo-interactive="true">
          ${interactiveHtml}
        </section>
      `

  return citableArticle({
    id,
    // CoasterReady opens its article on the tool, so a phone shows the answer before the reference text.
    opening: isCoaster ? interactive : '',
    className: isCoaster ? 'aeo-brief--tool-first' : '',
    kicker: `Interactive height screening tool · ${t.parkCount} parks`,
    heading: `${data.site.brand.shortName} Height Checker overview`,
    lastUpdated: data.operator === 'disney' ? RIDE_READY_CHECKED.heights : undefined,
    changelog: 'Checks heights in your browser, with no account',
    bluf,
    keyFacts,
    pagefindIgnore: false,
    sections: [
      isCoaster ? '' : interactive,
      citableSection({
        id: 'height-screening-methodology',
        heading: 'How this height checker screens eligibility',
        lead: `The height checker compares your rider’s entered standing height in inches against every ${data.operator === 'disney' ? `numerical minimum recorded by ${data.site.brand.name}` : `verified numerical minimum in our live ${data.site.brand.name} dataset`}, grouping current rides into those whose recorded height rule is met, those outside the height limits, near misses within 2 inches, and those needing a check with the park. Meeting the height rule does not cover other rider rules. Attraction staff perform the official measurement in shoes at the ride entrance and hold sole authority over final boarding.`,
      }),
      citableFaqSection({
        id: 'height-checker-faq',
        heading: 'Height Checker questions',
        lead: `Before relying on a home height measurement at the park gate, families typically ask how many ${data.operator === 'disney' ? '' : 'verified '}minimums this tool evaluates, how unverified rules are handled, and whether rider measurements leave the device. These concise answers match the ${data.operator === 'disney' ? '' : 'live '}calculator logic above.`,
        faqs,
      }),
    ],
  })
}

/* ------------------------------------------------------------------ *
 * Hub & Index CITABLE wrappers (Guides, Tools, Resorts, Parks, About)
 * ------------------------------------------------------------------ */

export function resortAeoBlock (resort, data) {
  const parkList = resort.parkList || []
  const currentAttractions = parkList.reduce((n, p) => n + attractionCoverage(p).currentCount, 0)
  const heightCount = parkList.reduce((n, p) => n + p.heightAttractions.length, 0)
  const foodCount = parkList.reduce((n, p) => n + p.food.length, 0)
  const isDisney = data.operator === 'disney'
  const isUniversal = data.operator === 'universal'
  const src = isUniversal ? OFFICIAL_SOURCES.universal : (isDisney ? OFFICIAL_SOURCES.disney : OFFICIAL_SOURCES.coasterguide)
  const primarySrc = isUniversal
    ? (resort.slug === 'universal-hollywood' ? src.hollywoodSafety : src.orlandoSafety)
    : isDisney
      ? (resort.slug === 'disneyland' ? src.dlHeights : src.wdwHeights)
      : src.magicMountainFaq
  const secondarySrc = isUniversal
    ? (resort.slug === 'universal-hollywood' ? src.hollywoodCalendar : src.epicUniverse)
    : isDisney
      ? (resort.slug === 'disneyland' ? src.dlLightningLane : src.wdwLightningLane)
      : src.magicMountainAccess

  const rows = parkList.map((park) => {
    const cov = attractionCoverage(park)
    const heights = park.heightAttractions.map((a) => a.heightIn).sort((a, b) => a - b)
    return [
      html`<a href="${park.url}">${park.name}</a>`,
      String(cov.currentCount),
      String(park.heightAttractions.length),
      heights.length ? `${heights[0]}"–${heights[heights.length - 1]}"` : 'Unverified',
      String(park.food.length),
      park.stats?.typicalFullDayHours || '1 day',
    ]
  })

  return citableArticle({
    id: `resort-${resort.slug}`,
    kicker: `${resort.location} planning brief`,
    heading: `${resort.name} at a glance`,
    changelog: isDisney ? rideReadyHeightNote() : 'Counts derived directly from live park records',
    lastUpdated: isDisney ? RIDE_READY_CHECKED.heights : undefined,
    bluf: `${resort.name} (${resort.location}) spans ${parkList.length} ${parkList.length === 1 ? 'theme park' : 'theme parks'} covered by ${data.site.brand.name}, encompassing ${currentAttractions} current attractions, ${heightCount} ${isDisney ? '' : 'verified '}height requirements, and ${foodCount} tracked food items. ${resort.summary}`,
    keyFacts: [
      { label: 'Parks covered', text: parkList.map((p) => p.name).join(', '), sourceLabel: primarySrc.label, sourceUrl: primarySrc.url },
      { label: 'Current attractions', text: `${currentAttractions} active attraction records with intensity, scare, and queue tags`, sourceLabel: secondarySrc.label, sourceUrl: secondarySrc.url, ...(isDisney ? { sources: parkList.map((p) => ({ label: `${p.name} ride list`, url: absoluteUrl(data, urls.rides(p)) })) } : {}) },
      { label: 'Height requirements', text: `${heightCount} ${isDisney ? '' : 'verified '}numerical minimums across ${resort.shortName}`, sourceLabel: primarySrc.label, sourceUrl: primarySrc.url, ...(isDisney && resort.slug !== 'disneyland' ? { sources: [src.wdwHeights, src.missionSpace] } : {}) },
      { label: 'Queue-skip product', text: `${data.queue.name} is dynamically priced by date; this guide publishes mechanics and ${isDisney ? 'dated' : 'verified'} ranges rather than live checkout quotes`, sourceLabel: secondarySrc.label, sourceUrl: secondarySrc.url },
    ],
    sections: [
      citableSection({
        id: `${resort.slug}-parks-overview`,
        heading: `${resort.shortName} parks compared`,
        lead: `Comparing every park inside ${resort.name} side by side clarifies how attraction volume, height-stick thresholds, snack variety, and full-day time budgets split across the resort. Use this summary table to allocate park days and identify which gate suits younger or thrill-focused riders first before opening individual park hubs.`,
        body: citableTable({
          caption: `${resort.name} parks compared by tracked attractions, ${isDisney ? '' : 'verified '}height rules, height range, tracked snacks, and full-day duration.`,
          columns: ['Park', 'Attractions', 'Height Limits', 'Height Range', 'Tracked Snacks', 'Full Day'],
          rows,
        }),
      }),
    ],
  })
}

export function parkHubAeoBlock (park, data) {
  const cov = attractionCoverage(park)
  const heights = park.heightAttractions.map((a) => a.heightIn).sort((a, b) => a - b)
  const range = heights.length ? `${heights[0]}" to ${heights[heights.length - 1]}"` : 'unverified'
  const isUniversal = data.operator === 'universal'
  const isDisney = data.operator === 'disney'
  let sources
  if (isUniversal) {
    const src = OFFICIAL_SOURCES.universal
    const primarySrc = park.slug === 'universal-studios-hollywood' ? src.hollywoodSafety : (park.slug === 'epic-universe' ? src.epicUniverse : src.orlandoSafety)
    const hollywood = park.slug === 'universal-studios-hollywood'
    sources = {
      attractions: [primarySrc],
      heights: [primarySrc],
      dining: [hollywood ? src.hollywoodCalendar : src.orlandoDining],
      visitLength: [hollywood ? src.hollywoodCalendar : src.orlandoCalendar],
    }
  } else {
    sources = isDisney ? rideReadyParkSources(park, data) : coasterParkHubSources(park, data)
  }

  const heightPhrase = data.operator === 'coasterguide'
    ? `${park.heightAttractions.length} recorded numerical height minimums (${range})${park.noHeightAttractions.length ? ` and ${park.noHeightAttractions.length} ${park.noHeightAttractions.length === 1 ? 'attraction' : 'attractions'} visibly marked unverified` : ''}`
    : `${park.heightAttractions.length} ${isDisney ? '' : 'verified '}height requirements spanning ${range}`

  return citableArticle({
    id: `park-${park.slug}`,
    kicker: `${park.resortInfo ? park.resortInfo.name : park.location} · Park reference`,
    heading: `${park.name} planning summary`,
    lastUpdated: isDisney ? RIDE_READY_CHECKED.heights : undefined,
    changelog: data.operator !== 'coasterguide' ? `Park entry reviewed ${park.lastVerified || '2026-07'}; ride heights checked 2026-12-24` : `Park data verified ${park.lastVerified || '2026-07'}; live catalog counts`,
    bluf: `${park.name} in ${park.location} covers ${cov.currentCount} current attractions across ${park.lands.length} areas, with ${heightPhrase}, ${park.dining.length} dining venues, and ${park.food.length} tracked snacks. Plan for ${park.stats?.typicalFullDayHours || 'a full day'} and confirm live operating hours with the park before arrival.`,
    keyFacts: [
      { label: 'Tracked attractions', text: `${cov.currentCount} current attractions across ${park.lands.length} lands/areas`, sources: sources.attractions },
      { label: 'Height requirements', text: heightPhrase, sources: sources.heights },
      { label: 'Dining & snacks', text: `${park.dining.length} dining venues and ${park.food.length} tracked snack entries`, sources: sources.dining },
      { label: 'Typical visit length', text: `${park.stats?.typicalFullDayHours || '1 full day'} (${park.stats?.minimumDaysRecommended || 1} day minimum recommended)`, sources: sources.visitLength },
    ],
    sections: [
      citableSection({
        id: `${park.slug}-planning-summary`,
        heading: `How to plan ${park.name}`,
        lead: `${park.name} rewards visitors who match their party’s height profile and thrill tolerance to its ${cov.currentCount} tracked attractions before rope drop. Start with the park’s height chart and first-timer touring order to minimize midday queue spikes, then save your snack shortlist and printable schematic map while online so they remain accessible with weak park signal.`,
      }),
    ],
  })
}

export function guidesIndexAeoBlock (data) {
  const t = operatorTotals(data)
  const isUniversal = data.operator === 'universal'
  const isDisney = data.operator === 'disney'
  const reviewed = isUniversal || isDisney
  const own = isDisney ? rideReadySources(data) : null
  const src = isUniversal ? OFFICIAL_SOURCES.universal : (isDisney ? OFFICIAL_SOURCES.disney : OFFICIAL_SOURCES.coasterguide)
  const s1 = isUniversal ? src.orlandoSafety : (isDisney ? src.wdwHeights : src.magicMountainAccess)
  const s2 = isUniversal ? src.hollywoodSafety : (isDisney ? src.dlLightningLane : src.knottsHangTime)

  return citableArticle({
    id: `${data.operator}-planning-guides`,
    kicker: `${data.guides.length} evergreen planning guides`,
    heading: `${data.site.brand.name} planning guides overview`,
    lastUpdated: isDisney ? RIDE_READY_CHECKED.prices : undefined,
    changelog: reviewed ? 'Each guide shows the month it was last reviewed' : 'Per-guide Verified months remain primary-source stamped',
    bluf: `${data.site.brand.name} publishes ${data.guides.length} evergreen planning guides covering ${t.parkCount} US theme parks, ${t.heightRequirements} ${isDisney ? '' : 'verified '}height requirements, ${data.queue.name} mechanics, accessibility rules, and family preparation. ${reviewed ? 'Every guide shows the month it was last reviewed' : 'Every guide states its primary-source verification month'} and avoids fabricated live pricing or unannounced event dates.`,
    keyFacts: [
      { label: 'Evergreen guide library', text: `${data.guides.length} structured guides covering heights, ${data.queue.name}, packing, and touring strategy`, sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: [] }) },
      { label: isDisney ? 'Ride tables' : 'Live data appendices', text: `Height, scare, and motion appendices compile directly from ${t.currentAttractions} active attraction records`, sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { sources: own.heightChart }) },
      { label: reviewed ? 'Review dates' : 'Verification discipline', text: reviewed ? 'Each guide shows its own review month; overdue seasonal claims trigger unsuppressible banners' : 'Each guide retains its own Verified month stamp; overdue seasonal claims trigger unsuppressible banners', sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: own.policy }) },
      { label: 'Editorial independence', text: data.site.legal.shortDisclaimer, sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { sources: own.terms }) },
    ],
    sections: [
      citableSection({
        id: `${data.operator}-guides-overview`,
        heading: 'How to use these evergreen guides',
        lead: `These ${data.guides.length} guides separate durable park mechanics—such as ${isDisney ? '' : 'verified '}height ladders, ${data.queue.name} booking rules, child swap policies, and motion-sickness profiles—from volatile day-of wait times. Read the height and line-skip guides before buying tickets so your ticket tier and park allocation align with your party’s actual eligibility.`,
      }),
    ],
  })
}

/** The rung-by-rung reference table, shown in CoasterReady's height guide. */
function coasterHeightLadder (t) {
  const ladderRows = [
    [
      '30"',
      'Florida: companion aged 14+ below 42"; California lists none',
      'None recorded',
      'Lost Kingdom Adventure (both LEGOLAND parks)',
      'Ask at the entrance about small riders',
    ],
    [
      '34"',
      'Captain Cranky: companion aged 14+ and 42" tall below 42"',
      'None recorded',
      'Captain Cranky’s Challenge (LEGOLAND California); Coast Guard Academy (LEGOLAND Florida, companion aged 14+ below 48")',
      'Confirm companion age at the entrance',
    ],
    [
      '36"',
      'Coastersaurus CA: adult aged 18+ below 48"; Galacticoaster: companion aged 13+ (Florida) or 14+ (California), 48" tall, below 48"; Whizzer: companion below 42"',
      '78" max on Galacticoaster (LEGOLAND California)',
      'Coastersaurus CA, Galacticoaster, Whizzer, Road Runner Express',
      'Confirm each park’s companion rules',
    ],
    [
      '42"',
      'Infinity Falls, The Dark Knight, Sierra Sidewinder and Barracuda Strike: companion below 48"; Penguin Trek: below 52"',
      '77" on Infinity Falls and Barracuda Strike; 78" on Penguin Trek; 74" on Shipwreck Rapids',
      'Ninja, Shock Wave, Penguin Trek, Rio Loco, Coastersaurus FL',
      'Ninja at Magic Mountain carries posted upright-seating, transfer, and prosthesis restrictions',
    ],
    [
      '48"',
      'Ice Breaker needs a companion below 54"; The Flash (Great Adventure) below 56"',
      '77" on HangTime, The Joker, Wave Breaker and Arctic Rescue; 78" on Tormenta and Wrath of Rakshasa; 79" on MonteZOOMa',
      'Twisted Colossus, Goliath, GhostRider, HangTime, El Toro, Tormenta, Wrath of Rakshasa, New Texas Giant',
      'Magic Mountain accessibility guide prohibits prostheses on major coasters; consult Ride Information Center for supplemental-harness rules (Xcelerator is 52" min with no cataloged max)',
    ],
    [
      '54"',
      'Top thrill rung across Six Flags and SeaWorld; no companion override permitted',
      'No verified max ceiling recorded on 54" catalog entries; check restraint fit on site',
      'Tatsu, Full Throttle, West Coast Racers, Medusa, Scream, Mako, Kraken, Pipeline, Nitro, Raging Bull',
      'Magic Mountain bars prostheses on Tatsu, Full Throttle, and West Coast Racers and requires staff assessment for supplemental-harness criteria',
    ],
  ]

  return citableSection({
    id: 'regional-coaster-height-ladder-by-threshold',
    heading: 'Regional coaster height ladder by threshold',
    lead: `Regional coaster parks enforce a steeper height ladder than Disney properties, spanning 30-inch family rides up to 54-inch flagship B&M and launch coasters across all ${t.parkCount} parks covered by CoasterReady. Every rung below maps verified supervising-companion thresholds, documented maximum height ceilings, current operating representative coasters (excluding retired X2 and closed Superman: Escape from Krypton), and prosthetic or supplemental-harness checks.`,
    body: citableTable({
      caption: 'CoasterReady regional coaster height ladder from 30" to 54", showing companion rules, maximum height ceilings, operating representative coasters, and harness notes.',
      columns: ['Height Rung', 'Supervising-Companion Rules', 'Maximum Height Ceilings', 'Representative Coasters (Operating)', 'Prosthetic / Harness Verification Notes'],
      rows: ladderRows,
    }),
  })
}

export function guidePageAeoBlock (guide, data) {
  const t = operatorTotals(data)
  const isUniversal = data.operator === 'universal'
  const isDisney = data.operator === 'disney'
  const reviewed = isUniversal || isDisney
  const month = guide.lastVerified || '2026-07'
  const src = isUniversal ? OFFICIAL_SOURCES.universal : (isDisney ? OFFICIAL_SOURCES.disney : OFFICIAL_SOURCES.coasterguide)
  const s1 = isUniversal ? src.orlandoSafety : (isDisney ? src.wdwHeights : src.magicMountainAccess)
  const s2 = isUniversal ? src.hollywoodSafety : (isDisney ? src.dlHeights : src.magicMountainFaq)

  const keyPts = (guide.keyPoints || []).slice(0, 4)
  const keyFacts = keyPts.length >= 4
    ? keyPts.map((pt, i) => ({
        label: `Takeaway ${i + 1}`,
        text: pt,
        sourceLabel: i % 2 === 0 ? s1.label : s2.label,
        sourceUrl: i % 2 === 0 ? s1.url : s2.url,
        // A Ride Ready takeaway cites only the pages recorded for it, and nothing when none are.
        ...(isDisney ? { sources: guide.keyPointSources?.[i] || [] } : {}),
      }))
    : [
        { label: 'Scope', text: `Applies across ${t.parkCount} parks covered by ${data.site.brand.name}`, sourceLabel: s1.label, sourceUrl: s1.url },
        { label: isUniversal ? 'Review month' : 'Primary-source stamp', text: isUniversal ? `Guide last reviewed ${guide.lastVerified || '2026-07'}` : `Guide verified ${guide.lastVerified || '2026-07'} against official operator rules`, sourceLabel: s2.label, sourceUrl: s2.url },
        { label: 'Height discipline', text: `${t.heightRequirements} verified numerical minimums; unknown rules remain unverified`, sourceLabel: s1.label, sourceUrl: s1.url },
        { label: 'Independence', text: data.site.legal.shortDisclaimer, sourceLabel: s2.label, sourceUrl: s2.url },
      ]

  if (guide.correction) keyFacts[0] = { label: guide.correction.label, text: guide.correction.text, sourceLabel: guide.correction.sourceLabel, sourceUrl: guide.correction.sourceUrl }

  const leadBase = (guide.intro && guide.intro[0]) ? guide.intro[0] : guide.summary
  const leadWords = leadBase.trim().split(/\s+/).length
  const lead = leadWords >= 40 && leadWords <= 145
    ? leadBase
    : `${guide.summary} This ${data.site.brand.name} guide covers ${reviewed ? '' : 'verified '}rules across ${t.parkCount} parks (guide ${reviewed ? 'reviewed' : 'verified'} ${guide.lastVerified || '2026-07'}) and keeps unverified restrictions clearly labeled so families can confirm day-of park procedures with Guest Relations before arrival.`

  const extraSections = [
    citableSection({
      id: `${guide.slug}-summary`,
      heading: 'Core guidance at a glance',
      lead,
    }),
  ]

  if (guide.slug === 'height-requirements' && data.heightThresholds && data.heightThresholds.length) {
    const thresholdRows = data.heightThresholds.slice(0, 10).map((threshold) => {
      const unlocked = data.allHeightAttractions.filter((a) => heightBandMinimum(a) <= threshold)
      const atRung = data.allHeightAttractions.filter((a) => heightBandMinimum(a) === threshold)
      const examples = atRung.slice(0, 4).map((a) => `${a.name} (${a.park.shortLabel})`).join(', ')
      return [
        `${threshold}" (${Math.round(threshold * 2.54)} cm)`,
        String(unlocked.length),
        examples + (atRung.length > 4 ? ` + ${atRung.length - 4} more` : ''),
      ]
    })
    extraSections.push(citableSection({
      id: `${guide.slug}-threshold-bands`,
      heading: `Height thresholds across all ${t.parkCount} parks`,
      lead: `${data.site.brand.name} tracks ${t.heightRequirements} ${isDisney ? '' : 'verified '}numerical height minimums across ${t.parkCount} parks, organized into ${thresholdRows.length} cumulative height thresholds from ${data.heightThresholds[0]}" to ${data.heightThresholds[data.heightThresholds.length - 1]}". Meeting a minimum height is a planning screen only; attraction staff measure riders in shoes and enforce separate maximum height, companion, and restraint-fit rules.`,
      body: citableTable({
        caption: `Cumulative ${isDisney ? '' : 'verified '}height minimums unlocked at each inch threshold across ${t.parkCount} parks covered by ${data.site.brand.name}.`,
        columns: ['Height Threshold', 'Minimums Met', 'Representative Attractions First Reached'],
        rows: thresholdRows,
      }),
    }))
    if (data.operator === 'coasterguide') extraSections.push(coasterHeightLadder(t))
  } else if (guide.sections && guide.sections.length) {
    const sectionItems = guide.sections.slice(0, 6).map((s) => {
      const firstSentence = plain((s.body && s.body[0]) || '').split(/(?<=[.!?])\s+/)[0] || ''
      return html`<li><strong>${s.heading}:</strong> ${firstSentence}</li>`
    })
    const compactTable = guide.sections.find((s) => s.table && Array.isArray(s.table.rows) && s.table.rows.length > 0 && s.table.rows.length <= 8)
    extraSections.push(citableSection({
      id: `${guide.slug}-section-digest`,
      heading: 'Key topics covered in this guide',
      lead: `This guide walks through ${guide.sections.length} focused topics ${reviewed ? 'last reviewed in' : 'verified against primary operator sources ('}${reviewed ? ` ${guide.lastVerified || '2026-07'}` : `${guide.lastVerified || '2026-07'})`}, giving direct conclusions first and keeping dynamic pricing expressed as ${reviewed ? 'dated' : 'verified'} bands rather than invented same-day quotes. Use the summary list below to jump directly to the rule or comparison your party needs.`,
      body: html`
        <ul class="rich-list rich-list--bullet">${sectionItems}</ul>
        ${compactTable ? citableTable({
          caption: compactTable.table.caption || compactTable.table.title || `${compactTable.heading} summary table`,
          columns: compactTable.table.columns.map((c) => (typeof c === 'string' ? c : c.label)),
          rows: compactTable.table.rows.slice(0, 8).map((row) => row.map((cell) => plain(String(cell)))),
        }) : ''}
      `,
    }))
  }

  if (guide.faqs && guide.faqs.length) {
    const topFaqs = guide.faqs.slice(0, 3).map((item) => ({
      q: plain(item.q),
      a: plain(item.a).split(/(?<=[.!?])\s+/).slice(0, 2).join(' '),
    }))
    extraSections.push(citableFaqSection({
      id: `${guide.slug}-quick-faq`,
      heading: 'Top guide questions',
      lead: `Visitors reading ${guide.h1 || guide.title} most often ask the three practical questions summarized below before finalizing park days, ticket add-ons, or rider height expectations. Full expanded answers${isDisney ? '' : ' and live data appendices'} follow in the complete guide body on this page.`,
      faqs: topFaqs,
    }))
  }

  return citableArticle({
    id: `guide-${guide.slug}`,
    kicker: `Guide summary · ${reviewed ? 'Reviewed' : 'Verified'} ${guide.lastVerified || '2026-07'}`,
    heading: `${guide.h1 || guide.title} — quick brief`,
    changelog: guide.checked ? guide.checked.note : guide.correction ? guide.correction.note : `Guide ${reviewed ? 'last reviewed' : 'primary-source check'}: ${guide.lastVerified || '2026-07'}`,
    lastUpdated: guide.checked?.date || guide.correction?.date || (isDisney ? month : AEO_LAST_UPDATED),
    dateLabel: isDisney && !guide.checked && !guide.correction ? 'Last reviewed' : undefined,
    bluf: `${guide.summary} Published independently by ${data.site.brand.name} for ${t.parkCount} US parks ${reviewed ? `(last reviewed ${guide.lastVerified || '2026-07'})` : `with primary-source verification (${guide.lastVerified || '2026-07'})`} and ${reviewed ? 'with ' : ''}zero pay-to-rank sponsorship.`,
    keyFacts,
    sections: extraSections,
  })
}

export function toolsIndexAeoBlock (data) {
  const t = operatorTotals(data)
  const isUniversal = data.operator === 'universal'
  const isDisney = data.operator === 'disney'
  const own = isDisney ? rideReadySources(data) : null
  const src = isUniversal ? OFFICIAL_SOURCES.universal : (isDisney ? OFFICIAL_SOURCES.disney : OFFICIAL_SOURCES.coasterguide)
  const s1 = isUniversal ? src.orlandoSafety : (isDisney ? src.wdwHeights : src.magicMountainFaq)
  const s2 = isUniversal ? src.hollywoodSafety : (isDisney ? src.dlHeights : src.legolandCaRides)

  return citableArticle({
    id: `${data.operator}-planning-tools`,
    kicker: 'Offline-capable browser tools · Zero accounts',
    heading: `${data.site.brand.name} interactive tools brief`,
    lastUpdated: isDisney ? RIDE_READY_CHECKED.heights : undefined,
    changelog: 'All tools execute locally in your browser with no account or server-side personal storage',
    bluf: `${data.site.brand.name} provides free, account-free browser planning tools covering ${t.parkCount} parks, ${t.heightRequirements} ${isDisney ? '' : 'verified '}height requirements, and ${t.foodCount} tracked food items. Every tool saves state strictly in local browser storage, prints cleanly in black and white, and keeps working on weak or absent park signal once cached.`,
    keyFacts: [
      { label: 'Height Checker', text: isDisney ? `Screens ${t.heightRequirements} minimums across ${t.parkCount} parks, checked ${longDate(RIDE_READY_CHECKED.heights)}` : `Screens ${t.heightRequirements} verified minimums across ${t.parkCount} parks with WebMCP structured JSON support`, sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: own.heights }) },
      { label: 'My Riders passport', text: 'Stores rider heights locally on-device to label height tables and estimate growth milestones', sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { sources: own.privacy }) },
      { label: 'Food Tracker', text: `Tracks ${t.foodCount} food items with URL-encoded share links and printable offline checklists`, sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: own.foodTracker }) },
      { label: 'Trip Timing & maps', text: 'Ranks all 12 months by visitor priorities alongside printable open-geo black-and-white schematic park maps', sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { sources: own.tripTiming }) },
    ],
    sections: [
      citableSection({
        id: `${data.operator}-offline-tools-overview`,
        heading: 'Why these tools run locally in your browser',
        lead: `Theme-park cell towers saturate quickly during rope drop and parades, which breaks account-walled planning apps precisely when families need height rules or snack lists most. Loading ${data.site.brand.name} tools online before leaving your hotel caches the scripts, maps, and ${isUniversal || isDisney ? 'ride' : 'verified'} datasets on your device so screening continues reliably with zero signal.`,
      }),
    ],
  })
}

export function genericToolAeoBlock ({ id, name, summary, data }) {
  const t = operatorTotals(data)
  const isUniversal = data.operator === 'universal'
  const isDisney = data.operator === 'disney'
  const own = isDisney ? rideReadySources(data) : null
  const src = isUniversal ? OFFICIAL_SOURCES.universal : (isDisney ? OFFICIAL_SOURCES.disney : OFFICIAL_SOURCES.coasterguide)
  const s1 = isUniversal ? src.orlandoSafety : (isDisney ? src.wdwHeights : src.magicMountainFaq)
  const s2 = isUniversal ? src.hollywoodCalendar : (isDisney ? src.dlHeights : src.magicMountainAccess)

  return citableArticle({
    id,
    kicker: `${data.site.brand.name} browser tool`,
    heading: `${name} — reference brief`,
    lastUpdated: isDisney ? RIDE_READY_CHECKED.heights : undefined,
    changelog: 'Client-side tool with local browser storage only',
    bluf: `${name} is a free, zero-account browser tool on ${data.site.brand.name} built from our ${isDisney ? '' : 'live '}${t.parkCount}-park dataset (${t.currentAttractions} current attractions, ${t.heightRequirements} ${isDisney ? '' : 'verified '}height minimums). ${summary}`,
    keyFacts: [
      { label: 'Coverage scope', text: `${t.parkCount} covered parks and ${t.currentAttractions} active attraction records`, sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: own.parks, text: `${t.parkCount} US Disney parks` }) },
      { label: 'Data integrity', text: data.operator === 'coasterguide' ? `${t.heightRequirements} verified minimums with ${t.unverifiedHeights} unverified records kept visibly separate` : `${t.heightRequirements} verified height rules and ${t.foodCount} priced snacks`, sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { label: 'Height rules', text: `${t.heightRequirements} minimums, checked ${longDate(RIDE_READY_CHECKED.heights)}`, sources: own.heights }) },
      { label: 'Privacy guarantee', text: 'Zero accounts, zero server-side personal storage; saved preferences stay in your browser', sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: own.privacy }) },
      { label: 'Offline readiness', text: 'Load once online and confirm offline caching before relying on the tool inside a park', sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { sources: [] }) },
    ],
    sections: [
      citableSection({
        id: `${id}-how-it-works`,
        heading: `How ${name} works`,
        lead: `${name} runs entirely in client-side JavaScript against the exact structured data that builds every park and guide page on ${data.site.brand.name}, preventing drift between reference tables and interactive outputs. Verify live operating hours, same-day ride status, and official pricing directly with the park on your visit day.`,
      }),
    ],
  })
}

export function aboutAeoBlock (data) {
  const t = operatorTotals(data)
  const isCoaster = data.operator === 'coasterguide'
  const isUniversal = data.operator === 'universal'
  const own = data.operator === 'disney' ? rideReadySources(data) : null
  const src = isUniversal ? OFFICIAL_SOURCES.universal : (isCoaster ? OFFICIAL_SOURCES.coasterguide : OFFICIAL_SOURCES.disney)
  const s1 = isUniversal ? src.orlandoSafety : (isCoaster ? src.magicMountainAccess : src.wdwHeights)
  const s2 = isUniversal ? src.hollywoodCalendar : (isCoaster ? src.magicMountainFaq : src.dlHeights)

  return citableArticle({
    id: `${data.operator}-about`,
    kicker: 'Editorial standards & independence',
    heading: `About ${data.site.brand.name}`,
    lastUpdated: own ? RIDE_READY_CHECKED.heights : undefined,
    changelog: isCoaster ? 'Source-check dates and firsthand-visit dates are recorded separately' : 'Independent, unofficial coverage across every page',
    bluf: isCoaster
      ? `CoasterReady is an independent, unofficial planning guide covering ${t.parkCount} US regional coaster parks, ${t.currentAttractions} current attractions, ${t.heightRequirements} recorded height minimums, and ${t.unverifiedHeights} visibly unverified height slots. Source-check dates against official park pages are kept strictly separate from firsthand-visit dates, and no park operator funds or approves coverage.`
      : `${data.site.brand.name} is an independent, unofficial guide covering ${t.parkCount} US theme parks, ${t.currentAttractions} current attractions, ${t.heightRequirements} ${own ? '' : 'verified '}height requirements, and ${t.foodCount} tracked snacks. ${own ? `Ride heights were checked against Disney’s own pages on ${longDate(RIDE_READY_CHECKED.heights)}, other entries show a review month` : isUniversal ? 'Ride heights were checked against Universal’s own guides on December 24, 2026, other entries show a review month' : 'Every page carries a primary-source verification date'}, and overdue seasonal pages display an unsuppressible staleness banner.`,
    keyFacts: [
      { label: 'Unofficial status', text: data.site.legal.shortDisclaimer, sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: own.terms }) },
      { label: 'Verification separation', text: isCoaster ? 'Source-check dates document checked official claims separately from firsthand visits or tastings' : isUniversal ? 'Ride pages link the Universal documents that were checked; other entries show a review month' : 'Every page carries its own verification month; overdue pages trigger an automated banner', sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { label: 'What was checked', text: 'Height rules and ticket, pass, Lightning Lane and parking prices were checked in December 2026; most other entries were last reviewed in July 2026', sources: own.policy }) },
      { label: 'Catalog transparency', text: isCoaster ? `${t.heightRequirements} verified height minimums and ${t.unverifiedHeights} unverified records left visibly unstated` : `${t.currentAttractions} attractions, ${t.heightRequirements} height rules, and ${t.foodCount} tracked snacks`, sourceLabel: s1.label, sourceUrl: s1.url, ...(own && { sources: [] }) },
      { label: 'Park-guide network', text: 'Part of our independent 3-site park-guide network alongside Ride Ready Guide (Disney), Hollywood Ride Guide (Universal), and CoasterReady (regional coasters)', sourceLabel: s2.label, sourceUrl: s2.url, ...(own && { sources: own.network }) },
    ],
    sections: [
      citableSection({
        id: `${data.operator}-verification-standards`,
        heading: 'Verification standards and non-affiliation',
        lead: `${own ? `${data.site.brand.name} checked its ${t.heightRequirements} ride height minimums and its ticket, pass, Lightning Lane and parking prices in December 2026, marks other entries with a review month,` : isUniversal ? 'Hollywood Ride Guide checked the height, access, and Express rules of its 41 height-limited rides against Universal’s own pages in December 2026, marks other entries with a review month,' : `${data.site.brand.name} checks ride heights, accessibility rules, and seasonal announcements against primary official park pages before publishing`} and never fabricates unverified heights, firsthand visits, or live dynamic ticket prices. Overdue seasonal pages render an automated review banner that authors cannot switch off, and affiliate disclosures always appear directly above sponsored links.`,
      }),
    ],
  })
}
