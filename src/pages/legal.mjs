/**
 * The editorial and legal documents, plus the two error pages.
 *
 * Six static documents share one shell. The editorial policy is the flagship rather than the
 * boilerplate: the freshness contract is the only thing this site sells that the competition does
 * not already give away, and a contract a reader cannot read is a marketing claim. So that page
 * describes checks that actually run — a reader who disbelieves us can find a page past its review
 * date and watch it carry the banner.
 *
 * These pages were merged from two sites onto one domain. The framing throughout is that there is
 * one guide containing two kinds of page — permanent and dated — rather than two publications
 * pointing at each other. Anything that described a sister site, a second domain, or a split scope
 * is gone deliberately, not by oversight.
 */

import { scopeOf } from '../lib/data.mjs'
import { html, paragraphs, truncate } from '../lib/html.mjs'
import { renderPage, networkLinksColumn } from '../templates/layout.mjs'
import * as C from '../templates/components.mjs'
import { urls } from '../lib/data.mjs'
import { ga4Ids } from '../lib/ga4.mjs'
import { rideReadyPrivacy, RIDE_READY_PRIVACY_DATE } from './ride-ready-privacy.mjs'
import { hollywoodPrivacy } from './hollywood-privacy.mjs'
import { isHollywoodEdition } from '../lib/palette.mjs'
import * as AEO from '../lib/aeo.mjs'

/**
 * Hard-coded rather than derived from the build month.
 *
 * "Last updated" on a legal page has to mean "last edited by a person". Wiring it to the build would
 * restamp every one of these documents on a rebuild that changed nothing in them, which is the same
 * species of quiet lie the rest of this site exists to refuse.
 */
const UPDATED = '2026-07-01'
const HOLLYWOOD_SOURCING_UPDATED = '2026-12-24'
const RIDE_READY_SOURCING_UPDATED = '2026-12-25'

/** Shared shell for the static editorial and legal documents. */
function docPage (data, { url, title, titleTail, h1, description, lede, sections, toc, noindex, updated = UPDATED }) {
  const { site } = data
  const trail = [{ label: 'Home', href: urls.home() }, { label: h1, href: url }]
  const network = site.brand.networkLinksOnAboutOnly === true && url === urls.about() ? networkLinksColumn(site) : null

  const body = html`
    ${C.breadcrumbs(trail)}
    ${C.hero({ eyebrow: site.brand.name, title: h1, lede, tone: 'compact' })}
    ${url === urls.about() ? AEO.aboutAeoBlock(data) : ''}
    ${C.section({
      children: html`
        <div class="shell--narrow legal-page">
          <p class="legal-page__updated">Last updated ${new Date(updated + 'T00:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })}</p>
          ${toc ? C.tableOfContents(sections) : ''}
          ${sections.map((s) => html`
            ${s.heading ? html`<h2 id="${s.id || ''}">${s.heading}</h2>` : ''}
            ${paragraphs(s.body)}
            ${s.list ? C.bulletList(s.list, { style: s.listStyle || 'bullet' }) : ''}
            ${s.table ? C.dataTable(s.table) : ''}
            ${s.callout ? C.callout(s.callout) : ''}
          `)}
        </div>
      `,
    })}${network ? C.section({
      title: network.heading,
      children: html`
        <nav class="hrg-network" aria-label="${network.heading}">
          <ul>${network.links.map((link) => html`<li><a href="${link.href}">${link.label}</a></li>`)}</ul>
          <p class="small muted">Independent editorial park-guide network: each site covers its own operator vertical with separate datasets${C.stampsReviews(site) ? '' : ', primary-source verification,'} and zero park sponsorship.</p>
        </nav>
      `,
    }) : ''}
  `

  return {
    url,
    html: renderPage({
      site,
      page: { url, title, titleTail, description, trail, modified: updated, noindex, ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-legal' } : {}) },
      body,
    }),
  }
}

/** Affiliate page sections for a site where no listed seller pays us. */
function unpaidSections (site) {
  return [
    {
      body: [
        `Every ticket-seller link on this site sits below this notice: “${site.legal.affiliateDisclosure}”`,
        'This page exists so that you can check that statement, and so that any change to it has an obvious place to appear.',
      ],
    },
    {
      heading: 'Which sellers we link to',
      id: 'partners',
      list: Object.values(site.affiliates).map((a) => `**${a.label}** — ${a.disclosure}`),
    },
    {
      heading: 'What happens if a link starts to pay us',
      id: 'placement',
      body: [
        'The US Federal Trade Commission requires a material connection between a publisher and a seller to be disclosed clearly and close to the recommendation it affects. We would update this page and the notice directly above the link before the arrangement started.',
        'The notice already sits above every ticket-seller link. One template draws both, so a link cannot appear without its notice.',
      ],
    },
    {
      heading: 'What a commission could not do',
      id: 'independence',
      body: [
        'Rankings, verdicts and confidence levels are set before any commercial question. A confidence level is a factual claim about whether the operator has announced something, and no payment could raise one.',
        'Height charts would carry no paid link at all, because somebody reading one wants a fact rather than a product.',
      ],
    },
    {
      heading: 'Display advertising',
      id: 'advertising',
      body: ['No advertising script is loaded on any page of this site. If that changes, it will be described here first.'],
    },
  ]
}


export function legalPages (data, seasonal = null) {
  const { site } = data
  const isRideReady = site.operator === 'disney'
  // True when no listed seller pays us, so the money copy must not claim a commission.
  const earnsNothing = Object.values(site.affiliates).every((a) => a.commission === false)
  const guestReports = site.guestReports !== false
  const isCoaster = site.operator === 'coasterguide'
  const isHollywood = site.operator === 'universal'
  const reviewed = C.stampsReviews(site)
  const operatorName = isRideReady ? 'Disney' : 'Universal'
  const scope = scopeOf(site)
  const pages = []

  // Both mailboxes have to be live before launch. A site whose entire editorial claim is that it
  // dates and rechecks its facts, publishing a correction route that bounces, would be making a
  // promise with no mechanism behind it — the specific failure the freshness contract exists to
  // prevent everywhere else. Derived from the domain in one place so a domain move is one edit.
  const corrections = `corrections@${site.brand.domain}`
  const hello = `hello@${site.brand.domain}`

  /* ---------------- About ---------------- */
  pages.push(docPage(data, {
    url: urls.about(),
    // The brand arrives via the title suffix, so naming it here too would render
    // "About Ride Ready Guide | Ride Ready Guide" in a result page.
    title: 'About this site',
    h1: 'About this site',
    updated: isCoaster ? '2026-12-24' : isHollywood ? HOLLYWOOD_SOURCING_UPDATED : isRideReady ? RIDE_READY_SOURCING_UPDATED : UPDATED,
    description: `What ${site.brand.name} covers, how source checks differ from firsthand visits, and how corrections are handled.`,
    lede: 'One guide to the US theme parks: the facts that stay true for years, and the ones that expire — each labeled for which it is.',
    sections: [
      ...(isCoaster ? [{
        heading: 'Independent and unofficial',
        id: 'independent-unofficial',
        body: [
          'CoasterReady is an independent, unofficial guide. It is not affiliated with or endorsed by any park operator. Park assistance can clarify facts; it cannot buy favorable coverage, editorial control or advance approval of a review.',
          'The planned October 15, 2026 Magic Mountain and Fright Fest visit has no expectation of complimentary admission, compensation, promotion or reciprocal coverage. Pre-visit source checks are separate from firsthand observations. A scheduled visit is not a completed visit or tasting.',
          'Decorative images and video on this site are illustrative, including generated assets; they are not documentary photographs of the named park, ride or meal. Park imagery requires appropriate usage rights.',
        ],
      }] : []),
      {
        body: [
          `${site.brand.name} exists because theme-park planning content has a quality problem. Most of it is either an official page that will never tell you something is disappointing, or a listicle assembled by somebody who has not been in years and cannot tell you which side of the boat to sit on.`,
          'This site is built on three ideas. The durable facts — heights, ride mechanics, accessibility, what a snack costs — are worth getting exactly right and stamping with a date. The interpretive ones — is it scary, is it worth the queue, is that restaurant overpriced, is this month a good month — are worth an actual opinion. And a tool that works in your hand in the park beats an article about the tool every time.',
        ],
      },
      {
        heading: 'Two kinds of fact, one site',
        id: 'two-kinds',
        body: [
          'Roughly half of what is here is permanent and roughly half of it expires, and the two are handled differently.',
          isCoaster
            ? `Ride systems can remain stable for years, but height requirements, accessibility procedures, dining, maps and operating status can change. Source-check dates record the claims actually checked; firsthand-visit dates are recorded separately. Events, hours, tickets and ${site.queue.name} terms need date-specific confirmation.`
            : `Permanent facts are the ones that will still be true in 2031: height requirements, ride systems and what riding them is actually like, accessibility provisions, year-round restaurants, and the park maps. Dated facts have a shelf life measured in months: party nights and hard-ticket events, festivals and seasonal overlays, ticket and ${site.queue.name} pricing, what is behind a construction wall, and which month to go at all.`,
          isCoaster
            ? 'Dated claims carry a confidence level and a review date. A source-check date applies to the claims identified as checked; it does not verify every record, current availability or a firsthand visit. Unknown prices, restrictions and locations stay visibly unverified.'
            : reviewed
              ? 'Pages of both kinds carry the month they were last reviewed. Dated claims carry two things more — a confidence level saying what has actually been announced rather than how sure we feel, and a month by which the claim has to be rechecked. Once that month passes the page says so on its own, without waiting for anyone here to remember.'
              : 'Every page of both kinds carries the month a person last checked it. Dated claims carry two things more — a confidence level saying what has actually been announced rather than how sure we feel, and a month by which the claim has to be rechecked. Once that month passes the page says so on its own, without waiting for anyone here to remember.',
          `What each confidence level permits us to state, and why the banner cannot be switched off, is on the [editorial policy](${urls.editorial()}).`,
        ],
      },
      {
        heading: 'What we cover',
        id: 'scope',
        body: [
          scope.coverageSentence,
        ],
        list: [
          site.operator === 'coasterguide'
            ? '**Attractions covered by this guide** — recorded height requirements, ride systems, scare and motion assessments, and queue information. Current catalog records are separate from closed or historical pages. This is guide coverage, not a complete official inventory or a report of what is open today.'
            : '**Every attraction** — height requirements, ride systems, scare and motion assessments, queue and single-rider detail, and a verdict on whether the wait is worth the payoff.',
          `**Dining and snacks** — restaurants with a standing character rather than a menu transcription, and curated snack lists ${data.allFood.some((item) => item.price != null) ? 'with dated prices' : 'whose prices are marked unverified'}.`,
          isCoaster
            ? '**Accessibility and maps** — sourced guidance with outstanding location checks identified, plus printable coverage diagrams. A diagram is not the official geographic park map. Offline access requires prior caching and a device check.'
            : '**Accessibility and maps** — the provisions each park actually makes, and printable schematic maps that work with no signal.',
          `**[When to go](${urls.whenToGoIndex()})** — all twelve months graded, with crowd shape, cost level, climate normals, and the specific weeks worth targeting or avoiding inside each one.`,
          `**[Events](${urls.eventsIndex()})** — ${scope.eventsExamples}. What you get, what you do not, and whether the price holds up.`,
          // An operator with no prices tree yet must not link to one — a 404 on the legal
          // page is the one broken link a reader would reasonably hold against the site.
          ...((seasonal && seasonal.prices.length)
            ? [`**[What things cost](${urls.pricesIndex()})** — ticket, ${site.queue.name}, parking, and pass pricing, always as a range and always with the cycle the range describes.`]
            : []),
          `**[Closures](${urls.closuresIndex()})** — what is behind a wall at each resort, and how firm the reopening actually is.`,
          `**Tools** — a [height checker](${urls.heightChecker()}), a [food tracker](${urls.foodTracker()})${isCoaster ? ' with conditional device storage and offline access after caching' : ' that works offline'}, a [year-at-a-glance calendar](${urls.calendar()}), and a [trip-timing ranker](${urls.tripTiming()}) that reorders the months against what you personally care about.`,
        ],
      },
      {
        heading: 'What we deliberately leave alone',
        id: 'boundary',
        body: [
          'We do not publish daily crowd predictions or live wait times. Both have to be right today to be worth anything, and a static site rebuilt on a schedule cannot be right today. The operator\'s own app does that job with data we do not have, and we would rather send you there than be confidently out of date.',
          'We also do not publish menus item by item, or anything else that changes faster than we can honestly recheck it. A page that pretends to track something it cannot track is simply a page that is wrong most of the year.',
        ],
      },
      {
        heading: 'How it is written',
        id: 'standards',
        body: [
          'Answer first. The opening sentence of a section states the conclusion and the rest of it argues for that conclusion, because a reader standing in a park with a phone should not have to read three paragraphs to find out what we think.',
          'Verdicts are committed. Every month carries a letter grade, every ranked page picks a winner, every event page says who should skip it, and the snack and restaurant data marks the things we consider overrated. A guide that never says "skip this" is an advertisement with a different layout.',
          `The full rules, including what each confidence level permits us to state, are on the [editorial policy](${urls.editorial()}).`,
        ],
      },
      {
        heading: 'How we keep it accurate',
        id: 'accuracy',
        body: [
          isHollywood
            ? `On December 24, 2026 the 41 rides with a height limit were checked against Universal\'s own safety guides and Express pages, and each ride page links what was read. Other entries carry a review month, and many have not been checked against an official source yet. The [editorial policy](${urls.editorial()}#verified) says exactly what that means. A correction changes the underlying data rather than the page, so every page that used the figure picks up the fix on the next build.`
            : isRideReady
              ? `In December 2026 the ${data.allHeightAttractions.length} ride height minimums and the ticket, pass, Lightning Lane, and parking prices were checked, heights against Disney\'s own pages. Most other entries were last reviewed in July 2026, and many have not been checked against an official source yet. The [editorial policy](${urls.editorial()}#verified) says exactly what that means. A correction changes the underlying data rather than the page, so every page that used the figure picks up the fix on the next build.`
            : 'Facts are checked against the operator\'s own published information first, and a correction changes the underlying data rather than the page. Every page that used the figure picks up the fix on the next build, and the verified month moves to the month somebody rechecked it. That is the entire reason this site is generated from structured data instead of hand-written pages.',
          'It also means an error is worth reporting even if you only saw it on one page. It was almost certainly on several.',
        ],
        callout: {
          type: 'note',
          title: 'Found something wrong',
          body: `Corrections are genuinely welcome and genuinely useful. The handling standard, including how long each step takes, is on the [contact page](${urls.contact()}).`,
        },
      },
      {
        heading: 'How it is paid for',
        id: 'funding',
        body: [
          earnsNothing
            ? `Today it earns nothing. No link here pays a commission and no advertising runs. If that changes, it will be stated on the [affiliate disclosure](${urls.affiliate()}) and above the link first.`
            : `A small number of affiliate links, and display advertising if and when it ships. Much of what this site covers cannot be bought through anybody but the operator, so most pages here earn nothing at all. The full accounting is on the [affiliate disclosure](${urls.affiliate()}).`,
        ],
      },
      {
        heading: 'Independence',
        id: 'independence',
        body: [
          site.legal.disclaimer,
          isCoaster
            ? 'Our editorial conclusions are not submitted for park approval. Written media authorization is a separate requirement for commercial capture and publication. The planned October 15 visit has no expectation of complimentary admission or compensation; no future visit is presented as completed coverage.'
            : 'We hold no press access, receive no complimentary tickets, and submit nothing here for anybody\'s approval. We pay for our own admission, our own party tickets, and our own festival food, which is the only arrangement under which the price question can be answered honestly.',
        ],
      },
    ],
  }))

  /* ---------------- Editorial policy ---------------- */
  pages.push(docPage(data, {
    url: urls.editorial(),
    updated: isCoaster ? '2026-12-24' : isHollywood ? HOLLYWOOD_SOURCING_UPDATED : isRideReady ? RIDE_READY_SOURCING_UPDATED : UPDATED,
    title: 'Editorial policy',
    titleTail: ': Confidence Levels & Corrections',
    h1: 'Editorial policy',
    description: 'The three confidence levels, what each one permits us to state, why the staleness banner cannot be switched off by an author, and what all of it costs us.',
    lede: 'What we are allowed to state at each confidence level, who decides, and what the rules cost us in traffic.',
    toc: true,
    sections: [
      {
        body: [
          'This site does not sell dates. Dates are commodity information: the operator announces them, and within the hour they are on fifty sites. What is scarce is knowing which of those fifty pages checked, and which one is running last year\'s figures with the year swapped.',
          'That is what the rules below are for. Most of them are not editorial preferences at all. They are checks that run in the build, and a page that breaks one does not publish.',
        ],
      },
      {
        heading: 'The problem this site is built around',
        id: 'problem',
        body: [
          'Search for the dates of any park\'s hard-ticket party in February, months before anybody has announced anything, and the first page of results will state them anyway. Some of those pages are last year\'s dates with the year edited. Some are last year\'s dates with nothing edited. Some are a genuine extrapolation from the pattern, written by somebody who knows the event well, which is closer to honest and is still presented to the reader as fact.',
          'None of them mark which. The omission is the part worth being uncomfortable about, because the omission is what makes it work: a page that said "these are last year\'s dates and this year is unannounced" would lose the click to the page that simply stated them, so nobody says it. The incentive runs one way and the whole category has followed it.',
          'We mark it. Every dated claim here says which of three things it is, and the labeling is not a footnote — it renders next to the claim, in color, on the page.',
        ],
      },
      {
        heading: 'Two kinds of page, one set of rules',
        id: 'two-kinds',
        body: [
          `Half of this site is built to be true for years and half of it expires. A height requirement, a ride system, an accessibility provision, and the shape of a park do not move much between one visit and the next. A party-night price, a festival window, a ${site.queue.name} figure, and a construction wall move every few months.`,
          reviewed
            ? 'The two halves get different treatment and one shared stamp. Pages carry the month they were last reviewed, permanent or not. Dated claims carry two things more: a confidence level, and a month by which they have to be rechecked.'
            : 'The two halves get different treatment and one shared stamp. Every page carries the month a person last checked what is on it, permanent or not, because a height nobody has rechecked since 2024 is a claim about 2024. Dated claims carry two things more: a confidence level, and a month by which they have to be rechecked.',
          `A permanent page is not exempt from being wrong. It is exempt from expiring on a schedule. That is the whole difference, and it is why the freshness contract below governs the dated sections of the site while the ${reviewed ? 'review' : 'verified'} stamp governs all of it.`,
        ],
      },
      {
        heading: 'The three confidence levels',
        id: 'confidence',
        body: [
          'Every dated claim on this site carries one of three labels. The label describes what has actually been announced, not how sure we feel.',
        ],
        table: {
          caption: 'What each confidence level permits us to state.',
          columns: [{ label: 'Level' }, { label: 'What it means' }, { label: 'What we may state' }, { label: 'How it renders' }],
          rows: [
            ['Confirmed', 'The operator has announced it, and we record which announcement', 'Exact dates and exact prices', 'Green, reading "Confirmed"'],
            ['Expected', 'Nobody has announced it, but the pattern has held for at least three consecutive cycles', 'Windows and ranges only, never an exact date', 'Amber, reading "Expected — not yet announced"'],
            ['Historical', 'The last cycle we could confirm; this cycle is unannounced or unclear', 'Prior-cycle figures, labeled with the cycle they belong to', 'Gray, reading "Last confirmed cycle"'],
          ],
        },
      },
      {
        heading: 'Confirmed has to name its source',
        id: 'confirmed',
        body: [
          'A confirmed label is a claim that somebody with the authority to set the date has published it. So the entry has to carry a source note saying what that announcement was, and the note renders on the page where a reader can weigh it rather than sitting in a file only we can see.',
          'A confirmed entry with no source note is a validation error and the build stops. That is a low bar and it is set low on purpose: the label is the strongest thing we say anywhere on this site, and the cost of being able to apply it casually is that it stops meaning anything.',
        ],
      },
      {
        heading: 'Expected is where the real work is',
        id: 'expected',
        body: [
          'Expected means the pattern, not the date. An event that has opened in mid-August for six consecutive years will almost certainly open in mid-August again, and that is genuinely enough to book flights around. What it is not is a date, and the gap between those two things is where every seasonal site in this category quietly cheats.',
          'So an expected entry may tell you the window it typically occupies, roughly how many nights it usually runs, which nights of the week it usually falls on, and what the last confirmed cycle charged. It may not tell you that the first night is the fifteenth. A fact checker greps our data files for date shapes in any entry that is not confirmed, and a single one fails the build.',
          'This is a harder page to write than the alternative. Stating the pattern well takes more research than stating a date badly, and it converts worse. It is also the only version of the page that is still true in six weeks.',
        ],
      },
      {
        heading: 'Historical is not a downgrade of the writing',
        id: 'historical',
        body: [
          'Historical is the label a good part of the dated material wears in the quiet months. It means the last cycle we could stand behind, with its year attached — a party that ran thirty-eight nights and charged between one hundred nineteen and two hundred nineteen dollars in the 2025 season, stated as exactly that rather than as what this year will cost.',
          'The analysis on a historical page is as good as it will ever be. What the event is like, who it suits, which nights are worth paying for and which are a waste — none of that decays. Only the numbers do, and the label is attached to the numbers.',
        ],
      },
      {
        heading: 'Money is always a range, and the range carries a date',
        id: 'prices',
        body: [
          'No single price appears anywhere on the dated side of this site. Every monetary claim is a range with the cycle it describes attached, and the component that renders a price will not render one without the as-of, which makes the pairing structural rather than a habit somebody could forget.',
          'A single figure implies a precision that seasonal pricing does not have. Party nights are priced night by night, and the cheapest night and the priciest night of the same event can be a hundred dollars apart. Quoting one number for both is not more useful than a range. It is just wrong in two directions at once.',
          `Snack and menu prices are the one exception, because a single ${reviewed ? 'recorded' : 'verified'} item price is the honest shape for a churro. Those carry the month they were ${reviewed ? 'recorded' : 'checked'} instead of a cycle, and an older month is a weaker claim — which is exactly what the stamp is there to tell you.`,
        ],
      },
      {
        heading: reviewed ? 'What has been checked, and what has not' : 'Every page carries the month it was checked',
        id: 'verified',
        body: isHollywood ? [
          'On December 24, 2026 we checked the 41 operating rides that have a height limit against Universal\'s own published information. For each one we read the minimum height and companion rule, whether Universal describes inversions, wheelchair and transfer access, and Express eligibility. Each of those ride pages links the documents that were read and shows the date. The build stops if one of these rides loses its source link.',
          'Single rider lines are different, because Universal does not publish a list. Its ride pages mentioned one on five of the 41 rides. For the rest we say what has been reported and tell you to check the app.',
          'Everything else is a weaker claim. Most other entries were compiled in July 2026 with AI help: ride lengths, typical waits, intensity ratings, restaurants, snack prices, and attractions without a height limit. The month on those pages is when the entry was last reviewed. It does not mean that each fact was checked with Universal, and many have not been yet. We add sources as we check them. Where a page has its own source links and dates, those say exactly what was read.',
          'We do not record a personal visit unless there was one. If something matters to your day, such as a height, an allergy, access or a price, confirm it with the park.',
        ] : isRideReady ? [
          `On December 24, 2026 we checked all ${data.allHeightAttractions.length} minimum heights on this site against Disney\'s own pages: the [Walt Disney World height list](https://disneyworld.disney.go.com/faq/parks/height-requirements/), the [Disneyland Resort height list](https://disneyland.disney.go.com/faq/parks/height-requirements/), and the [Mission: SPACE page](https://disneyworld.disney.go.com/attractions/epcot/mission-space/), which gives the separate Orange minimum. We also rechecked which rides are open and what is scheduled to close. The [closures pages](${urls.closuresIndex()}) name the source for each date, and some of those are reports rather than Disney announcements.`,
          `On December 25, 2026 we updated ticket, annual pass, Lightning Lane, and parking prices for the increase Disney made in October. The [price pages](${urls.pricesIndex()}) show the month beside each figure, and they say where a peak price is observed or estimated rather than published. Shuttle, car rental, dining plan, and food prices were not part of that check.`,
          'Everything else is a weaker claim. Most other entries were compiled in July 2026 with AI help: ride lengths, typical waits, intensity ratings, restaurants, and snack prices. The month on those pages is when the entry was last reviewed. It does not mean that each fact was checked with Disney, and many have not been yet. Where a page names its own source and date, that says what was read.',
          'We do not record a personal visit unless there was one. If something matters to your day, such as a height, an allergy, access or a price, confirm it with the park.',
        ] : [
          isCoaster
            ? 'Source-check dates identify when the specified claims were checked against the linked evidence. They do not certify every field on a page. Firsthand-visit dates are recorded separately, and unknown or unresolved fields remain labeled.'
            : 'The verified month is on every data page on this site, permanent and dated alike, and it is not decoration. It is the honest statement of when a person last put eyes on what is written there.',
          'Heights, ride systems, operating status, and accessibility provisions are checked against the operator\'s own published information. Prices are checked against published pricing and cross-checked against the independent trackers that do this full time; where two sources disagree, the most recently verifiable figure wins and it is dated. Where a figure was checked in person, the entry says so. Where it was not, it does not.',
          'A correction changes the underlying data rather than the page, so every page that used the figure picks up the fix on the next build, and the verified month moves with it. A fix that left the old date in place would have the page claiming a diligence nobody performed.',
        ],
      },
      {
        heading: 'The staleness banner is computed, not authored',
        id: 'staleness',
        body: [
          'Every dated entry declares the month by which it must be rechecked. At build time the site compares that month against the month the build is for, and if the review month has passed, three things happen with nobody deciding: a banner appears above the content saying details on the page are past their review date, the page drops out of the high-priority band of the sitemap, and its structured data stops publishing a price.',
          'There is no field in our data files that suppresses the banner. There is no editor setting, no override, and no "reviewed, still looks fine" checkbox. The only way to remove it is to recheck the facts and move the review date, which is precisely the work the banner exists to ask for.',
          'This is deliberately hostile to us. The person most likely to want the banner turned off is the person who forgot to do the check, which is the exact case it was built to catch, and a control that trusted an author to be honest about their own diligence would be a control that does nothing. An entry that arrives with no freshness block at all resolves to stale as well, because an unstamped page is more likely to be wrong than a stamped one, not less.',
        ],
        callout: {
          type: 'note',
          title: 'Why the build compares against a fixed month',
          body: 'The comparison runs against a month set in the code, not against the system clock. A build that read today\'s date would produce different output from the same commit on different days, so a page could slip into stale in production with no change, no review, and nothing for anyone to notice. Bumping that month is a deliberate edit, which means somebody has looked.',
        },
      },
      {
        heading: 'What these rules cost us',
        id: 'cost',
        body: [
          'Search engines reward specificity, and the specific answer is the one we refuse to invent. An event page that will not assert a start date cannot carry the rich result that requires one, so for a stretch of every year about half our event pages publish as ordinary articles while competing pages carry a date-stamped result they earned by making something up.',
          'We also lose the reader who wanted a date and got a window. Some of them go to the page that gave them a date, and most of them never find out it was wrong, because by the time the real dates land nobody goes back to check who called it.',
          'The compensating asset is the only one available: when the announcement finally comes, our page is the one that was not wrong for six months, and the reader who opened the operator\'s own site in the next tab found us telling the truth. That is a slower asset than a rich result and a more durable one.',
        ],
      },
      {
        heading: 'Closed attractions keep their pages',
        id: 'closures',
        body: [
          'When something closes, we mark it closed, date the change, and say what replaced it if anything did. We do not delete the page.',
          'Deleting is what most sites do and it is the wrong call twice over. The page about a ride that is gone is exactly what somebody searches for when they come back after four years and cannot find it on the map. And a site that quietly removes the evidence of what used to be there is a site whose archive cannot be checked against — which matters most for the pages where we were wrong.',
          'Reopening and construction timelines are the same problem with the same answer. We state a timeline as far as the operator has stated it and no further. Anything past that — a date circulating from a permit filing, a construction-watch account, or the pattern of past refurbishments — is labeled as an estimate, because that is what it is. An estimate never renders under a confirmed ribbon, and a tracker entry that offers a firm reopening date without a source note does not publish.',
        ],
      },
      {
        heading: 'Verdicts, grades, and the overrated call',
        id: 'verdicts',
        body: [
          'A guide that likes everything is useless, so every page that could hedge is required not to.',
          `Every month page carries a letter grade, and the grades are spread across the range because a guide that awards all twelve months a B is not a guide. ${scope.spreadExample} are not the same trip and should not receive the same letter. Where the answer depends on who you are — and it usually does, because a retired couple and a family tied to a school calendar are looking at different years — the page names the cases and answers each one, and the trip-timing tool re-ranks all twelve months against whichever of them applies to you.`,
          'Every ranked page commits to a verdict. Our best-of pages put things in an order and defend the order rather than listing ten things in no particular sequence. They name the overrated — the headliner whose queue is not worth its payoff, the snack that sells on its photograph, the restaurant charging table-service prices for counter-service food. They also name the underrated, which is the harder and more useful half: the ride nobody queues for that deserves better, the quiet month, the counter-service window with the best food in the park.',
          'This applies to things we would earn money from. Where a ticket product is bad value for a particular trip shape, that is on the page carrying the link to it.',
        ],
      },
      {
        heading: 'Sourcing, and what we do not claim',
        id: 'sourcing',
        body: [
          isCoaster
            ? 'Current official information is the primary source for requirements, hours, products and status. A newer explicit retirement announcement takes precedence over a surviving legacy attraction page. Reporting that quotes a park confirmation is attributed as reported park confirmation, rather than presented as an announcement on an official attraction page. Conflicts and unresolved checks are disclosed.'
            : reviewed
              ? `When we check a height, access rule, date, price, or closure, ${operatorName}\'s own published information is the first source. Where an independent tracker and ${operatorName} disagree, ${operatorName} wins. Where ${operatorName} says nothing, we name the independent report or say that the point is unconfirmed. Where we are reasoning from a pattern rather than reading a source, the confidence level says so.`
              : 'The operator\'s own published information is the primary source for heights, ride systems, dates, prices, hours, and closures. Where an independent tracker and the operator disagree, the operator wins and the disagreement gets a note. Where we are reasoning from a pattern rather than reading a source, the confidence level says so, which is the entire reason for having one.',
          'We do not claim attendance we did not have. You will not find "when we visited last October" on a page where nobody visited last October. Writing from documented fact and stated reasoning is a weaker rhetorical position than a first-person anecdote and it has the advantage of being checkable.',
          'We do not republish another site\'s text, photographs, tables, or datasets. Where we rely on somebody else\'s open data — as with the geographic data underlying our maps — it is credited on the page that uses it.',
        ],
      },
      {
        heading: 'Money cannot move a verdict, a grade, or a confidence level',
        id: 'money',
        body: [
          ...(isCoaster ? ['CoasterReady is independent and unofficial. Assistance with factual questions or media permissions does not grant favorable coverage or editorial control. The planned October 15, 2026 visit has no expectation of complimentary admission, compensation, promotion or reciprocal coverage.'] : []),
          (earnsNothing ? 'No link on this site earns a commission today, and no advertising runs on it. ' : 'This site carries a small number of affiliate links, and display advertising if and when it ships. ') + 'No seller, operator, hotel, restaurant, or brand can buy a place on a list, a better month grade, a softer verdict, or inclusion of any kind. We decline sponsored posts, paid reviews, and paid link insertions, and those requests are declined without a reply.',
          'The confidence level deserves its own sentence, because it is the one a payment would be most valuable to move. Confidence is a factual claim about whether an announcement exists. It is not an opinion, it is not for sale, and there is no mechanism through which a commercial relationship could reach it — the level is set against a source note in a data file that a fact checker reads on every build.',
          earnsNothing
            ? `If a link ever earns a commission, the disclosure will appear immediately above it and on the [affiliate disclosure](${urls.affiliate()}). The height charts will carry no such link, because somebody reading one is looking for a fact rather than a product.`
            : `Where we earn a commission, it is disclosed immediately above the link rather than only in the footer, and affiliate links stay on pages where a purchase is genuinely the next step. There are none on the height charts, where somebody is looking for a fact rather than a product. The commercial arrangements themselves are listed in full on the [affiliate disclosure](${urls.affiliate()}).`,
        ],
      },
      ...(isCoaster ? [{
        heading: 'Magic Mountain camera and media permissions',
        id: 'media-permissions',
        body: [
          'Under the current [Magic Mountain Code of Conduct](https://www.sixflags.com/magicmountain/code-of-conduct), commercial photography requires written consent, and commercial broadcast, advertising, marketing or publication of park photos or video requires written permission from an authorized Six Flags representative. A request or scheduled email is not permission.',
          'Cameras of any kind are prohibited on rides at all times, with no exceptions; this includes secured or unsecured phones, camera glasses and body cameras. Filming, video and flash photography are prohibited inside haunted mazes. Camera, video, livestreaming and audio-recording functions on smart glasses must be off. Check the current park policy and staff directions before recording.',
          'Any future park imagery must have appropriate rights and permissions. A walk-through or visual impression does not certify accessibility; visit observations will be dated and described within what was actually checked.',
        ],
      }] : []),
      {
        heading: 'Corrections',
        id: 'corrections',
        body: [
          `A correction changes the data file rather than the page. Every page that used the figure picks up the fix on the next build, and the entry\'s ${reviewed ? 'review' : 'verified'} month moves to the month somebody rechecked it, so the stamp on the page reflects the new check instead of the old one.`,
          `Where we cannot confirm a correction quickly, the claim drops to a lower confidence level or comes out until we can. An unresolved doubt does not get to sit underneath a green ribbon. The full handling standard, including how long we take, is on the [contact page](${urls.contact()}).`,
        ],
      },
      {
        heading: 'How AI is used here',
        id: 'ai',
        body: [
          isRideReady
            ? 'AI tools drafted much of this site, including most of the first version of its ride, dining, and snack data in July 2026, and they help check it. That means a fact here could have started as something a model wrote rather than something read on an official page, which is why this page lists what has been checked and when.'
            : isHollywood
            ? 'AI tools drafted much of this site, including most of the first version of its ride, dining, and snack data in July 2026, and they help check it. That means a fact here could have started as something a model wrote rather than something read on an official page, which is why the checked facts now carry a source link and a date.'
            : 'AI tooling is used in producing this site, in the way most publishers now use it: drafting, structuring, and checking a large dataset for consistency faster than a person can read it. It does not set a grade, a verdict, or a confidence level, and it is never the source of a fact.',
          'That last restriction is the one that matters most here, and it is not a general principle about machines. A model trained on the open web has read tens of thousands of pages confidently asserting unannounced dates, and it will reproduce them fluently and without hesitation. On the single question this site exists to answer correctly, it is the worst available source.',
          isCoaster
            ? 'Published evidence, not model output, supports source-checked facts. Unchecked prices, service locations and rider restrictions are marked unverified instead of being filled by inference. The source-check date records the check actually performed and is separate from firsthand attendance or tasting.'
            : isRideReady
              ? `So model output is not evidence here. A fact counts as checked only when an official page or a named report was read. Many facts have not reached that standard yet. [What has been checked](${urls.editorial()}#verified) lists where we are.`
            : isHollywood
              ? `So model output is not evidence here. A fact counts as checked only when an official page or a named report was read, and the page links it. Facts without a link have not reached that standard yet. [What has been checked](${urls.editorial()}#verified) lists where we are.`
              : 'So every height, price, closure, mechanic, and dated claim is checked by a person against a primary source before it publishes, and the verified month records when that person did it. We say all this because the alternative is pretending otherwise, and the pretense collapses the first time anyone looks closely. The standard we are asking to be judged on is whether the page is accurate, original, and useful.',
        ],
      },
      {
        heading: 'What never appears here',
        id: 'never',
        body: [
          `No logos, wordmarks, character art, official artwork, official photography, or official park maps appear on this site. We do not use photography whose primary subject is a copyrighted character, and we do not imply affiliation or endorsement. Park, event, attraction, restaurant, and character names appear because there is no other way to identify the thing being written about. The full position is on the [terms of use](${urls.terms()}).`,
        ],
      },
    ],
  }))

  /* ---------------- Affiliate disclosure ---------------- */
  pages.push(docPage(data, {
    url: urls.affiliate(),
    title: 'Affiliate disclosure',
    h1: 'Affiliate disclosure',
    ...(earnsNothing ? { updated: '2026-12-24' } : {}),
    description: earnsNothing
      ? `No link on ${site.brand.name} earns a commission today. Which seller we link to, and what we will disclose if that changes.`
      : 'Which links on Ride Ready Guide earn a commission, why most pages here earn nothing, and what a commission is structurally unable to change.',
    lede: earnsNothing
      ? 'No link here earns a commission today. If one ever does, it cannot move a verdict, a grade, or a confidence level.'
      : 'Some links here earn a commission. None of them can move a verdict, a grade, or a confidence level.',
    sections: earnsNothing ? unpaidSections(site) : [
      {
        body: [
          site.legal.affiliateDisclosure,
          'The US Federal Trade Commission requires a material connection between a publisher and a seller to be disclosed clearly and conspicuously, close to the recommendation it affects. A page like this one, reachable from the footer, does not satisfy that on its own and is not intended to.',
        ],
      },
      {
        heading: 'The disclosure renders above the link, not only here',
        id: 'placement',
        body: [
          'On any page that carries an affiliate link, the disclosure appears immediately above it, in the same block, before you have read the recommendation.',
          'That is enforced in code rather than by habit. Affiliate links on this site are drawn by a single component, `affiliateBox()`, which emits the disclosure paragraph as the first thing inside the block it renders. There is no path through the templates that produces the link without the disclosure, because a writer has no way to place one without the other.',
        ],
      },
      {
        heading: 'Who we have relationships with',
        id: 'partners',
        body: [
          `${({ 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' })[Object.keys(site.affiliates).length] || Object.keys(site.affiliates).length}, in total. If that changes, this page changes in the same commit.`,
        ],
        list: Object.values(site.affiliates).map((a) =>
          `**${a.label}** — ${a.disclosure}`
        ),
      },
      {
        heading: 'Most of what we cover cannot be bought through us',
        id: 'limits',
        body: [
          `Hard-ticket event nights are sold by the operator and effectively nowhere else. The Halloween and Christmas parties, the after-hours events, the separately ticketed evenings ${scope.venuePhrase} — none of them can be bought through a link on this site.`,
          'A month page earns nothing. A festival page earns nothing. A closure tracker earns nothing. A height chart earns nothing, and carries no affiliate link at all, because somebody reading it wants a fact rather than a product. The pricing pages earn nothing on the figures themselves.',
          'That is worth knowing when you read our answer to whether a party night is worth its price, because on that specific question there is no version of the answer that pays us better than another.',
        ],
      },
      {
        heading: 'What a commission cannot do',
        id: 'independence',
        body: [
          'Inclusion, ranking, month grades, and verdicts are settled before any commercial consideration and are never revisited in light of one. Where the honest answer is that a product is poor value for a particular trip, we publish that on the page carrying the link, and you will find examples of exactly that throughout the site.',
          'Confidence levels are worth stating separately. A confidence level is a factual claim about whether the operator has announced something, checked against a source note on every build. No payment could raise one, and there is no editorial process through which a payment could be applied to one.',
          'You pay the same price through our link that you would pay without it. Commission comes out of the seller\'s margin, not out of your total.',
        ],
      },
      {
        heading: 'Display advertising',
        id: 'advertising',
        body: [
          'Display advertising is part of the intended business model and none is running today. No advertising script is loaded on any page of this site.',
          'When that changes it will be described here before it ships rather than after, and the ads will be served by a third-party network that we do not choose individual advertisers for. Advertising is also the main thing that can make a page slow, so the commitments are worth making now, while there is nothing to lose by making them: fixed space reserved for every slot so nothing jumps around while you read, anything below the fold lazy-loaded, low density on the tool, map, and calendar pages because those are the ones you use standing in a park, and a consent tool in place first wherever the law requires one.',
        ],
      },
    ],
  }))

  /* ---------------- Privacy ---------------- */
  // GA4 is disclosed whenever the layout loads it (src/lib/ga4.mjs), so the copy cannot drift
  // from the tag.
  const usesGa4 = ga4Ids(site).length > 0
  pages.push(docPage(data, isRideReady ? rideReadyPrivacy(site) : isHollywoodEdition(site) ? hollywoodPrivacy(site) : {
    url: urls.privacy(),
    title: 'Privacy policy',
    h1: 'Privacy policy',
    updated: isCoaster ? '2026-12-24' : (usesGa4 ? '2026-09-26' : UPDATED),
    description: usesGa4
      ? `What ${site.brand.name} stores, which four values stay in your browser, what Google Analytics measures, and what our host necessarily sees.`
      : 'What Ride Ready Guide stores, which four values stay in your browser, what our host necessarily sees, and what happens before any analytics or advertising is added.',
    lede: 'No accounts, no sign-in, no forms, and nothing about you on anything we run. Here is the specific version.',
    sections: [
      {
        body: [
          `This describes how ${site.brand.name} handles information when you use ${site.brand.domain}. There are no user accounts, nothing is sold directly, and no page on this site asks you for a name, an email address, or a payment detail.`,
        ],
        callout: {
          type: 'warning',
          title: 'A good-faith draft, not legal advice',
          body: 'This page describes the site as it is actually built, written in good faith by the people who built it. It is not legal advice, it is not a lawyer\'s work product, and nothing here should be read as a claim that any particular statute has been assessed against this site by a qualified professional.',
        },
      },
      {
        heading: 'What this site is, technically',
        id: 'what',
        body: [
          'Every page here is a static file, generated ahead of time and served as it was written. There is no application server, no database, no login, and no form that submits anything back to us. Nothing you do while reading is recorded by anything we operate.',
          'That is not a privacy feature so much as a consequence of how the site is built, and it does mean the honest answer to most questions on this page is "nothing".',
        ],
      },
      {
        // Exhaustive by contract: this list is the disclosure. A new storage key ships in the same
        // commit that adds it here, because a key we forgot to name is the one failure on this page
        // that a reader cannot check for themselves without opening developer tools.
        heading: 'What is stored on your device',
        id: 'local',
        body: [
          isCoaster
            ? 'The following tools save data on this device when browser storage is available. Blocked or full storage may limit changes to the current page. No account or server copy is created; food share links deliberately include the selected list.'
            : 'Three features save data in your browser\'s localStorage. All three stay on the device, none is transmitted anywhere, and we have no means of reading any of them.',
        ],
        list: [
          '**Food Tracker** (`rrg-food`) — the want, tried, or skip status you set against each item, plus a schema version number.',
          '**Height Checker** (`rrg-height`) — the last height you set on the slider.',
          '**Trip timing** (`psg-timing`) — the resort you selected and which of the priority checkboxes you left ticked. The tool works without it.',
          ...(isCoaster ? [
            '**My Riders** (`rider-profiles`) — names, birthdays, measured heights and measurement-confirmation metadata, used by the height tools and Day Blueprint.',
            '**Career Ladder** (`career-credits`) — ride IDs you mark as ridden, including preserved historical or corrected credits.',
            'A welcome hint uses sessionStorage (`rrg-welcomed`) for the current tab. If optional analytics are enabled, their consent preference is stored separately as described below.',
          ] : []),
        ],
      },
      {
        heading: 'Share links',
        id: 'share',
        body: [
          'When you use "Copy share link" in the Food Tracker, your list is encoded into the URL itself. The list travels inside the link and is never stored on a server. Anybody you send that link to can see the list it encodes, so treat it the way you would treat any link you share.',
        ],
      },
      {
        heading: 'Cookies',
        id: 'cookies',
        body: [
          usesGa4
            ? 'We set none of our own, not for preferences and not for advertising. Google Analytics, described below, sets its own measurement cookies on this domain (`_ga` and `_ga_*`). The four values above use localStorage precisely because it is not sent with every request the way a cookie is.'
            : 'We set none. Not for preferences, not for measurement, not for advertising. The four values above use localStorage precisely because it is not sent with every request the way a cookie is.',
          earnsNothing
            ? 'A site you reach through a link here may set its own cookies on its own domain. Those are governed by its privacy policy, and we pass it no personal information.'
            : 'A seller you reach through an affiliate link may set its own cookie on its own domain, so that it can attribute a purchase. That cookie is theirs, it is governed by their privacy policy, and it carries no personal information from us because we hold none to pass on.',
        ],
      },
      {
        heading: 'Offline storage',
        id: 'offline',
        body: [
          isCoaster
            ? 'This site uses a service worker to cache public pages and scripts on your device. Offline access requires caching to finish online and can be lost through browser storage limits, private browsing or clearing site data. Test the pages you need offline on your own device first. Accuracy updates replace this site’s older caches; clearing site data also removes saved riders and food lists.'
            : 'This site registers a service worker, which stores copies of pages and assets in your browser\'s cache so the site keeps working on a weak connection or none at all. That cache contains only the public content of this site, it lives on your device, and clearing your browser\'s site data removes it, along with everything else described above.',
        ],
      },
      {
        heading: 'Analytics',
        id: 'analytics',
        body: usesGa4
          ? [
              'This site uses Google Analytics 4 to measure traffic in aggregate: which pages are viewed, approximate location, and the kind of device and browser. It loads on every page, and Google sets the `_ga` and `_ga_*` cookies to do it. Google handles that data under its own [privacy policy](https://policies.google.com/privacy), and Google\'s [opt-out browser add-on](https://tools.google.com/dlpage/gaoptout) stops it on every site.',
              ...(site.analytics.enabled
                ? ['Cloudflare Web Analytics also runs here, cookieless and in aggregate only: how many people opened a page and roughly where they arrived from. It loads only after you say yes to the consent bar — declining is stored in your browser and honoured on every later visit, and clearing this site’s data revokes either answer.']
                : []),
            ]
          : [
              site.analytics.enabled
                ? 'Privacy-focused analytics run here, reporting in aggregate only: how many people opened a page and roughly where they arrived from. No tracking cookie is set, no profile is assembled across sites, and no individual visitor is identified. The script loads only after you say yes to the consent bar — declining is stored in your browser and honoured on every later visit, and clearing this site’s data revokes either answer.'
                : 'No analytics are loaded on this site. Not a self-hosted script, not a privacy-focused one, not a tag firing quietly on page load. If that changes, this section is updated before the script ships rather than after.',
            ],
      },
      ...(guestReports ? [{
        heading: 'Ride reports',
        id: 'ride-reports',
        body: [
          'The ride status pages let visitors report a ride as closed from inside the park. A report sends three things: the park, the ride, and a random id your browser generates for the day — rotated at midnight, stored only on your device, and never linked to a name, an account, or an email, because none exist here.',
          'To keep the endpoint honest, the server also stores a one-way hash of that daily id and a one-way hash of your IP address salted with the date, held for at most a day and used only to rate-limit duplicates. A Cloudflare Turnstile check runs at the moment of reporting to stop bots; it runs only then, and nothing from it loads anywhere else on the site. Reports are anonymous, cannot be traced back to you by us, and are deleted within a day of being made.',
        ],
      }] : []),
      {
        heading: 'The order we will do this in',
        id: 'consent',
        body: [
          'Before any analytics or advertising script is added to this site, a consent management platform goes in first, and the sections above are rewritten first.',
          'The order is worth committing to in public because it is the order the industry routinely gets backwards. The tag ships, the consent tool arrives some months later, and the gap in between is never disclosed to anybody. Committing to the sequence now, while there is nothing to lose by committing to it, is cheaper than deciding it under pressure later.',
        ],
      },
      {
        heading: 'What our host necessarily sees',
        id: 'logs',
        body: [
          'Serving a page requires a server to receive a request. Our hosting provider and the network in front of it process your IP address, the page requested, your browser\'s user agent string, and a timestamp, in order to deliver the page and to defend against abuse.',
          'That is inherent to how the web works rather than something we collect on top of it. We do not join it to anything, we do not use it to build a profile, and we do not export it.',
        ],
      },
      {
        heading: 'Your rights, and what there is to exercise them against',
        id: 'rights',
        body: [
          'The California Consumer Privacy Act as amended by the CPRA, the GDPR in the European Union, the UK GDPR, and a growing number of other US state statutes give readers rights to know what personal information is held about them, to have it corrected, to have it deleted, to port it, and to object to particular uses of it, including the sale or sharing of it for personalized advertising. Those rights are real and they matter.',
          `The honest position for this site is that there is almost nothing here for them to reach. We hold no account, no email address, no profile, and no record of your visit beyond the delivery logs described above, which our host keeps and we do not query for anything else${usesGa4 ? ', and the Google Analytics measurement described above, which Google holds and we read only as aggregate reports' : ''}. A request today to produce or erase what we hold about you would be answered by saying that we hold nothing about you.`,
          'Two things follow. The data described further up this page is entirely within your control and is removed by clearing your browser\'s site data for this domain. And if analytics or advertising is ever added here, the corresponding controls — including a "Do Not Sell or Share My Personal Information" control wherever personalized advertising makes one necessary — appear alongside them, and this page is updated before they load.',
          `Questions about any of this go through the [contact page](${urls.contact()}).`,
        ],
      },
      {
        heading: 'Children',
        id: 'children',
        body: [
          'This site is written for adults planning family trips. It is not directed at children under 13, and we do not knowingly collect personal information from anybody, which necessarily includes them.',
        ],
      },
      {
        heading: 'Changes to this policy',
        id: 'changes',
        body: [
          'Changes are reflected here with a new date at the top of the page. A change that alters what the site actually does — a script added, a storage key introduced — lands here in the same commit that makes the change, not afterward.',
        ],
      },
    ],
  }))

  /* ---------------- Terms ---------------- */
  pages.push(docPage(data, {
    url: urls.terms(),
    updated: isRideReady ? RIDE_READY_PRIVACY_DATE : UPDATED,
    title: 'Terms of use',
    h1: 'Terms of use',
    description: 'The terms that apply to using Ride Ready Guide, including the accuracy position, the trademark position, and what you may do with the content and the maps.',
    lede: 'The conditions of using this site, kept as short as the subject allows.',
    sections: [
      {
        body: [
          `These terms apply to ${site.brand.domain}. Using the site means they apply to you.`,
        ],
        callout: {
          type: 'warning',
          title: 'A good-faith draft',
          body: 'These terms were written in good faith by the people who run the site and describe how it is actually operated. They are not legal advice and have not been drafted or reviewed by a lawyer.',
        },
      },
      {
        heading: 'Accuracy and reliance',
        id: 'accuracy',
        body: [
          site.legal.accuracyNote,
          'The confidence labels are a description of what we know, not a warranty of what will happen. An entry marked expected is our reading of a pattern and may be wrong. An entry marked confirmed was accurate against an announcement at the time somebody checked it, and operators move dates, change prices, close attractions, and cancel events without notice.',
          'Anything that would ruin a trip if it turned out to be wrong — a height requirement you are counting on, a party night you are flying in for, a price you are budgeting against, an attraction you are going specifically to ride — should be confirmed with the operator before you commit money to it. We accept no liability for decisions taken on the basis of what is published here.',
          isRideReady
            ? `Guest reports on the ride status pages are unverified and may be wrong, duplicated or out of date. The public counts cover up to twelve hours. Our [privacy policy](${urls.privacy()}#ride-reports) explains how we process reports and remove older records. We do not confirm, moderate in real time or endorse guest reports. They carry no warranty and we accept no liability for acting or failing to act on them. Consult the operator’s official channels for current ride status.`
            : !guestReports
              ? 'That applies doubly to the ride status pages. They list closures from our dated trackers, not live operating status. The operator’s own app and channels are authoritative for today; the status pages link to an official source from every park.'
              : 'That applies doubly to the ride status pages. Scheduled closures there come from the operator’s published calendars, but guest reports are anonymous, unverified submissions from park visitors: they may be wrong, duplicated, or out of date, they expire on a twelve-hour rolling window, and they are provided as-is with no warranty of any kind. We do not confirm, moderate in real time, or endorse any guest report, and we accept no liability for acting or failing to act on one. The operator’s own app and channels are authoritative; the status pages link to them from every park.',
        ],
      },
      {
        heading: 'Trademarks and nominative use',
        id: 'trademarks',
        body: [
          site.legal.disclaimer,
          'Park, resort, event, attraction, restaurant, and character names appear on this site because there is no other way to identify what is being described. Using a trademark to refer to the thing it names, in the course of writing about that thing, is nominative use. It does not imply permission, sponsorship, endorsement, approval, or any relationship whatever with the trademark owner.',
          'No logos, wordmarks, character art, official artwork, official photography, or official park maps appear anywhere on this site. That is a standing editorial rule rather than a description of the current state of the pages, and it applies to anything published here in future.',
        ],
      },
      {
        heading: 'Our content',
        id: 'content',
        body: [
          `Text, data, tables, maps, and design on this site are © ${site.brand.founded} ${site.legal.copyrightHolder} unless stated otherwise. You are welcome to link to any page, to quote a short passage with attribution and a link, and to print pages for your own trip.`,
          'Republishing substantial portions, or scraping the underlying dataset to reassemble it elsewhere, is not permitted. The verified month and the confidence labels are part of that dataset, and reproducing our figures without them attached would strip out the only thing that makes the figures safe to rely on, which is a worse outcome than the copying itself.',
        ],
      },
      {
        heading: 'Maps and open data',
        id: 'maps',
        body: [
          site.operator === 'coasterguide'
            ? 'The guide diagrams on this site are our own artwork. Illustrative coverage diagrams are arranged from the areas recorded in our catalog; they do not establish surveyed positions or the park’s complete layout. Consult current official park maps for navigation. Any authored geographic map identifies its actual source on its page.'
            : 'The maps on this site are our own artwork. They are drawn from open geographic data, including data © OpenStreetMap contributors, which is available under the Open Database License, and that source is credited on every page that carries a map.',
          site.operator === 'coasterguide'
            ? 'Where an authored geographic map uses ODbL data, its page credits that data source. Illustrative catalog diagrams do not claim geographic positions from that database. The original artwork remains subject to the copyright position above.'
            : 'A rendered, stylized map is a Produced Work under the ODbL rather than a copy of the database. Attribution to the data source is required and we give it. The license\'s share-alike condition attaches to the database, not to the artwork produced from it, so the maps themselves are ours and the copyright position above applies to them.',
        ],
      },
      {
        heading: 'Third-party links',
        id: 'links',
        body: [
          `We link to external sites, ${earnsNothing ? 'mostly' : 'including a small number of affiliate links and, throughout,'} to operators’ own pages. None of them is under our control, and what those sites publish, charge, or do with a visitor is their responsibility rather than ours.`,
        ],
      },
      {
        heading: 'No warranty',
        id: 'warranty',
        body: [
          'The site is provided as it is, without warranties of any kind, to the fullest extent permitted by law. We do not guarantee that it will be available, complete, current, or free of error, and the freshness contract described in the editorial policy is a working practice rather than a promise of correctness.',
        ],
      },
      {
        heading: 'Changes to these terms',
        id: 'changes',
        body: [
          'These terms may change, and the date at the top of the page moves when they do. The revised version applies from the moment it is published, and reading the site afterward is what accepts it.',
        ],
      },
    ],
  }))

  /* ---------------- Contact ---------------- */
  pages.push(docPage(data, {
    url: urls.contact(),
    updated: isRideReady ? RIDE_READY_PRIVACY_DATE : UPDATED,
    title: 'Contact & corrections',
    h1: 'Contact and corrections',
    description: 'How to report an error on Ride Ready Guide, what happens to it, and how long each step takes.',
    lede: 'Corrections first. A site that promises to date and recheck its facts needs somewhere to send the ones that are wrong.',
    sections: [
      {
        body: [
          `Corrections go to [${corrections}](mailto:${corrections}). Everything else goes to [${hello}](mailto:${hello}).`,
          ...(isRideReady ? [`For a [privacy request](${urls.privacy()}#rights), use the general address above. Leave out children’s details, health information, payment details and booking codes.`] : []),
          `A correction is the most useful thing anybody sends us. It changes a data file rather than a page, so it improves every page that used the figure at once, and it is the only external check this site has on whether the ${reviewed ? 'review' : 'verified'} stamp is doing its job.`,
        ],
      },
      {
        heading: 'What to include',
        id: 'include',
        body: [
          'Any of the following makes a correction faster to act on. One with none of it is still worth sending.',
        ],
        list: [
          'The page, or the specific claim on it.',
          'What is wrong, and what it should say instead.',
          'Where you saw the correct version, if you have it. An operator\'s own page is the strongest thing you can send and it settles most cases immediately.',
          'When you saw it. A price checked yesterday and a price checked last spring are different pieces of evidence.',
        ],
      },
      {
        heading: 'What happens to it',
        id: 'standard',
        body: [
          'This is the standard we hold ourselves to, and it is written down here so you can hold us to it.',
        ],
        listStyle: 'number',
        list: [
          'We acknowledge every correction within three working days, including the ones we end up disagreeing with. Silence is not one of the outcomes.',
          'We check it against the operator\'s own published information rather than against our own previous reasoning, which is the mistake that keeps an error alive.',
          'A confirmed error is fixed in the underlying data within two working days of confirmation, and reaches every page that used it on the next build.',
          `The entry\'s ${reviewed ? 'review' : 'verified'} month moves to the month we rechecked it, so the page shows the new check rather than the old one. A correction that did not move the date would leave the page claiming a diligence it had not performed.`,
          'Where we cannot confirm your correction quickly, the claim drops to a lower confidence level or comes out of the page until we can. An unresolved doubt does not sit underneath a green ribbon while we work out who is right.',
          'A material correction — a height, a date, a price, a park, a closure — is noted on the page rather than silently swapped, because a reader who relied on the old figure deserves to know it moved.',
        ],
      },
      {
        heading: 'What we cannot do',
        id: 'cannot',
        body: [
          'We cannot book anything, change a reservation, resolve a problem with a ticket, or raise anything with an operator on your behalf. We hold no relationship with any of them and have no channel to escalate into. The operator\'s own support line is the only route for those, and it is a better one than we could offer.',
          'We also cannot tell you this year\'s dates before they are announced. If we could, they would already be on the page with a green ribbon over them.',
        ],
      },
      {
        heading: 'What we decline',
        id: 'decline',
        body: [
          'Sponsored posts, paid reviews, paid link insertions, guest posts written to place a link, link exchanges, and requests to remove or soften an unflattering verdict on commercial grounds. These are declined without a reply.',
          `Why, at length, is on the [editorial policy](${urls.editorial()}).`,
        ],
      },
    ],
  }))

  /* ---------------- Offline fallback ---------------- */
  if (isCoaster) {
    const park = data.parkBySlug.get('seaworld-san-antonio')
    for (const [url, title, explanation] of [
      ['/texas/seaworld-san-antonio/rides/iron-rattler/', 'Iron Rattler: park assignment corrected', 'Iron Rattler belongs to Six Flags Fiesta Texas. Earlier CoasterReady versions incorrectly included it in the SeaWorld San Antonio catalog and recommendations. This correction preserves that URL; it does not describe a SeaWorld attraction that closed or moved.'],
      ['/texas/seaworld-san-antonio/lands/crackaxle-canyon/', 'SeaWorld San Antonio land correction', 'Earlier CoasterReady versions incorrectly assigned Crackaxle Canyon and quarry ride advice to SeaWorld San Antonio. Those records and recommendations have been removed. This is a correction to this guide, not a park closure announcement.'],
    ]) {
      pages.push(docPage(data, {
        url, title, h1: title, updated: '2026-10-09',
        // These two keep ride- and land-shaped URLs, so they carry the same 155-character meta
        // description ceiling as the page types they sit beside. The full correction text stays
        // on the page as the lede.
        description: truncate(explanation, 155), lede: explanation,
        sections: [{
          heading: 'Corrected reference', id: 'correction',
          body: [
            'Official source: [Iron Rattler at Six Flags Fiesta Texas](https://www.sixflags.com/fiestatexas/attractions/iron-rattler).',
            `Return to [SeaWorld San Antonio attractions currently covered by CoasterReady](${park.url}rides/).`,
            'Existing saved Iron Rattler credits are retained as a separate correction note in Career Ladder and do not count toward this guide’s current SeaWorld catalog.',
          ],
        }],
      }))
    }
  }

  /* ---------------- Offline fallback ---------------- */
  {
    const url = '/offline/'
    const body = html`
      ${C.section({
        children: html`
          <div class="error-page">
            <p class="error-page__code">Offline</p>
            <h1>You are offline, and this page was not saved</h1>
            <p class="muted mt-4">Pages you have already opened still work, including your food list and any park map you have viewed.</p>
            <p class="mt-5">
              <a class="btn btn--primary" href="${urls.foodTracker()}">Your food list</a>
              <a class="btn btn--ghost" href="${urls.home()}">Home</a>
            </p>
          </div>
        `,
      })}
    `
    pages.push({
      url,
      html: renderPage({
        site,
        page: { url, title: 'Offline', description: 'You are offline.', noindex: true, ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-legal' } : {}) },
        body,
      }),
    })
  }

  /* ---------------- 404 ---------------- */
  {
    const url = '/404.html'
    const body = html`
      ${C.section({
        children: html`
          <div class="error-page">
            <p class="error-page__code">404</p>
            <h1>That page does not exist</h1>
            <p class="muted mt-4">It may have moved, or the address may have a typo in it. Pages about closed attractions do still exist here — we mark them closed rather than deleting them — so try a search.</p>
            <p class="mt-5">
              <button class="btn btn--primary" type="button" data-search-open>Search the site</button>
              <a class="btn btn--ghost" href="${urls.parksIndex()}">All six parks</a>
              <a class="btn btn--ghost" href="${urls.whenToGoIndex()}">When to go</a>
            </p>
          </div>
        `,
      })}
    `
    pages.push({
      url,
      html: renderPage({
        site,
        page: { url: '/404.html', title: 'Page not found', description: 'That page does not exist.', noindex: true, ...(isHollywoodEdition(site) ? { bodyClass: 'hrg-legal' } : {}) },
        body,
      }),
    })
  }

  return pages
}
