import { urls } from '../lib/data.mjs'
import { ga4AsksFirst, ga4Ids, GA4_CHOICE_KEY } from '../lib/ga4.mjs'

// Every saved value and every third-party script on the live site is named here. Cloudflare adds
// its performance script at the edge, so it is absent from the static build: recheck the live domain
// when updating this notice. Zaraz was turned off for this zone on 2026-12-24; if it is turned on
// again, sections `analytics`, `consent` and `cookies` must say so.
export const HOLLYWOOD_PRIVACY_DATE = '2026-12-24'

export function hollywoodPrivacy (site) {
  const ids = ga4Ids(site)
  const email = `hello@${site.brand.domain}`
  return {
    url: urls.privacy(),
    title: 'Privacy policy',
    h1: 'Privacy policy',
    updated: HOLLYWOOD_PRIVACY_DATE,
    description: `How ${site.brand.name} handles saved riders, shared food lists, ride reports, email and analytics, and how to change your choice or remove saved data.`,
    lede: 'You can plan a park visit without an account. This page lists what stays in your browser, what is sent, and what you can change.',
    sections: [
      {
        id: 'what',
        heading: 'Using the guide',
        body: [
          `Oak & Main Developers LLC runs ${site.brand.name} for adults planning park visits. The guides and tools are free. We do not take orders or ask for payment details on ${site.brand.domain}.`,
          'You can [see what is saved on your device](#local), [check how ride reports work](#ride-reports), [change your analytics choice](#consent) or [make a privacy request](#rights).',
        ],
      },
      {
        id: 'local',
        heading: 'What stays in this browser',
        body: [
          `[My Riders](${urls.myRiders()}) saves a name or nickname, height, measurement date and optional birthday in \`rider-profiles\`. The planning tools read it on your device. It is not sent to us.`,
          'Use a nickname and leave the birthday blank if you prefer. Choose **Remove** on a rider’s card to delete that rider. Anyone using the same browser profile may see what is saved. To remove everything listed here, clear site data for this domain, on each browser you used.',
        ],
        list: [
          '**Height Checker** saves the last height you set (`rrg-height`).',
          '**Trip Timing** saves your resort and priorities (`psg-timing`).',
          '**Food Tracker** saves your choice for each item (`rrg-food`).',
          '**Haunt Planner** saves your plan for each event under a name starting `haunt-planner-`.',
          '**Ride reports** save a random daily ID (`rrg-status-id`), described below.',
          ...(ga4AsksFirst(site) ? [`**Your analytics choice** is saved as \`${GA4_CHOICE_KEY}\` once you answer.`] : []),
          'A welcome flag (`rrg-welcomed`) stops the same reminder appearing again in the tab session.',
        ],
      },
      {
        id: 'share',
        heading: 'Sharing a food list',
        body: [
          'When you choose **Copy share link**, Food Tracker puts the list in the link itself. Anyone with the link can read or forward the list. Clearing your browser does not erase links you already shared.',
        ],
      },
      {
        id: 'offline',
        heading: 'Offline copies',
        body: [
          'A service worker keeps copies of pages and scripts on your device so the guide can open on a weak connection. A browser can remove these copies to free space, and clearing site data removes them too.',
        ],
      },
      {
        id: 'ride-reports',
        heading: 'When you report a ride closure',
        body: [
          `Sending a [ride report](${urls.statusIndex()}) sends us the park, the ride and a random ID that your browser replaces each day (UTC). It also runs a [Cloudflare Turnstile check](https://developers.cloudflare.com/turnstile/reference/turnstile-privacy-addendum/), which processes connection and browser details to stop automated reports.`,
          'We store the park, ride, time and one-way daily codes made from the browser ID and your IP address in a database. The codes limit duplicate reports. The record does not contain your IP address itself or your saved riders.',
          'The public counts cover the past two and twelve hours. Records older than 24 hours are removed when someone next opens a status page, so some stay longer.',
        ],
      },
      {
        id: 'logs',
        heading: 'Hosting and park information',
        body: [
          '[Cloudflare](https://www.cloudflare.com/privacypolicy/) hosts and protects the site. To deliver a page it processes your IP address, the page address, the time and browser details. Park pages also request wait times from this site and weather from ingest.oakandmain.dev, using the park’s location. The guide does not ask for your device’s location.',
        ],
      },
      {
        id: 'analytics',
        heading: 'Counting visits',
        body: [
          ...(ids.length ? [
            `We use Google Analytics 4 to see which pages people visit. Google can receive page addresses, device and browser details, identifiers and connection data, and estimate a rough location. We read summary reports${ids.length > 1 ? ' for this guide and across our sites' : ''}.`,
          ] : []),
          'Cloudflare also adds a performance measurement script, which can process page views, browser details and loading times. Zaraz, its tool for managing site tags, was turned off on December 24, 2026 and no longer passes page views to Google Analytics.',
        ],
      },
      {
        id: 'consent',
        heading: 'Your analytics choice',
        body: [
          ...(ga4AsksFirst(site) ? [
            'In the European Economic Area, the United Kingdom and Switzerland, this site’s Google Analytics script loads only after you choose **Allow**. We ask in the same way when we cannot tell which country a visit comes from. To find out, your browser asks Cloudflare for the country of your connection.',
            'Everywhere else it loads when you open a page. You can turn it off, or change an earlier answer, with the button in this section. Choosing **No thanks** also removes its cookies from this browser.',
          ] : []),
          'Cloudflare’s performance measurement is not covered by that choice. The site does not respond automatically to Do Not Track or Global Privacy Control signals.',
          ...(ids.length ? [
            'You can also install the [Google Analytics opt-out browser add-on](https://tools.google.com/dlpage/gaoptout), which works on every site.',
          ] : []),
        ],
      },
      {
        id: 'cookies',
        heading: 'Cookies and other websites',
        body: [
          ...(ids.length ? [
            'Google Analytics sets `_ga` and `_ga_*` cookies to tell visits apart. See [how Google uses data from partner sites](https://policies.google.com/technologies/partner-sites) and [Google’s privacy policy](https://policies.google.com/privacy).',
          ] : []),
          `If you visited before Zaraz was turned off, a cookie called \`cf_zaraz_client\` may still be in your browser. Clearing site data removes it. If you follow a [ticket-seller link](${urls.affiliate()}), that site’s own cookies and privacy policy apply there. Our links to sellers carry no tracking code.`,
        ],
      },
      {
        id: 'children',
        heading: 'Children and family trips',
        body: [
          'This guide is for adults and is not directed to children under 13. Rider details you save stay on your device. Please leave children’s identifying details, health information, booking codes and payment details out of messages to us. If you think a child sent us personal information, contact us so we can review and remove it.',
        ],
      },
      {
        id: 'rights',
        heading: 'Email and privacy requests',
        body: [
          `Email [${email}](mailto:${email}) or use the address on our [contact page](${urls.contact()}). We receive your address and your message, and use them to answer you, look into a correction or handle a request. Our email provider processes the messages.`,
          'You can ask about information we hold, request a copy, correction or deletion, or object to a particular use. Rights vary by location. We may need to verify your request, and will explain any limits. We cannot erase data on your device remotely.',
        ],
      },
      {
        id: 'changes',
        heading: 'Changes to this policy',
        body: [
          'The date at the top is the date of the latest change. The December 24, 2026 update adds the analytics choice, saved riders, the ride report database and the Cloudflare tools, and corrects earlier statements that the site had no database and asked before any analytics.',
        ],
      },
    ],
  }
}
