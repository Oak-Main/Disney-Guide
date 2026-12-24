import { urls } from '../lib/data.mjs'
import { ga4Ids } from '../lib/ga4.mjs'

// The public guide has no order flow. Recheck edge-injected scripts on the live
// domain when updating this notice. They are absent from the static build.
export const RIDE_READY_PRIVACY_DATE = '2026-12-12'

export function rideReadyPrivacy (site) {
  const ids = ga4Ids(site)
  const email = `hello@${site.brand.domain}`
  return {
    url: urls.privacy(),
    title: 'Privacy policy',
    h1: 'Privacy policy',
    updated: RIDE_READY_PRIVACY_DATE,
    description: 'How Ride Ready Guide handles saved riders, shared lists, ride reports, email and analytics. Learn how to remove saved data or make a privacy request.',
    lede: 'You can plan a park visit without an account. Here’s what stays in your browser, what you share and how to manage your information.',
    sections: [
      {
        id: 'what',
        heading: 'Using the guide',
        body: [
          `Oak & Main Developers LLC runs ${site.brand.name} for adults planning park visits. Our guides and planning tools are free. We do not take orders or collect payment details on ${site.brand.domain}.`,
          'You can [manage saved riders](#local), [check how reports work](#ride-reports), [review tracking choices](#consent) or [make a privacy request](#rights).',
        ],
      },
      {
        id: 'local',
        heading: 'What stays in this browser',
        body: [
          'These tools use browser storage when available. Anyone using the same browser profile may see the saved information. If storage is blocked or full, changes may disappear when you leave the page.',
          `[My Riders](${urls.myRiders()}) saves a name or nickname, height, measurement date and optional birthday in \`rider-profiles\`. The tool uses these details for ride comparisons and growth estimates. It does not upload the profiles to a Ride Ready Guide account.`,
          'Use a nickname and leave the birthday blank if you prefer. Choose **Remove** on a rider’s card to delete that profile. To remove all saved choices and offline copies, clear site data for this domain in your browser. Repeat on each browser you used.',
        ],
        list: [
          '**Height Checker** saves the last height selected (\`rrg-height\`).',
          '**Trip Timing** saves your resort and priorities (\`psg-timing\`).',
          '**Food Tracker** saves your choices for each item (\`rrg-food\`).',
          'A welcome flag (\`rrg-welcomed\`) stops the same reminder appearing again in the tab session.',
        ],
      },
      {
        id: 'share',
        heading: 'Sharing a food list',
        body: [
          'When you choose **Copy share link**, Food Tracker puts the list in the link itself. Anyone with the link can read or forward the list. Clearing your browser does not erase copies you already shared.',
        ],
      },
      {
        id: 'offline',
        heading: 'Offline copies',
        body: [
          'The guide uses a service worker to cache pages, scripts and other resources on your device. A browser can remove these copies to free space. Check what opens offline before your trip.',
        ],
      },
      {
        id: 'ride-reports',
        heading: 'When you report a ride closure',
        body: [
          `Submitting a [ride report](${urls.statusIndex()}) sends the park, ride and a random daily browser ID when storage is available. The browser saves this ID under \`rrg-status-id\` and replaces it on the next reporting day in UTC. The tool also requests a [Cloudflare Turnstile check](https://developers.cloudflare.com/turnstile/reference/turnstile-privacy-addendum/). Cloudflare processes connection and browser information to check for automated submissions.`,
          'For accepted reports we store the park, ride, time and daily hashes of the browser ID and IP address. These are coded values used to limit duplicate reports. The report record does not contain the original IP address or your saved rider profiles.',
          'The public status counts cover the past two and twelve hours. The service periodically removes records older than 24 hours during status checks. Records can remain longer between cleanups.',
        ],
      },
      {
        id: 'logs',
        heading: 'Hosting and park information',
        body: [
          'Our servers and [Cloudflare](https://www.cloudflare.com/privacypolicy/) process requests to deliver pages and protect the service. Request details can include an IP address, the requested URL, the time and browser information. Park pages request wait times and weather from ingest.oakandmain.dev using the park’s location. The guide does not request your device’s GPS location.',
        ],
      },
      {
        id: 'analytics',
        heading: 'Site measurement',
        body: [
          ...(ids.length ? [
            `We use Google Analytics 4 to understand which pages people visit and how they use the guide. Google can receive page addresses, device and browser details, identifiers and connection data, and estimate an approximate location. We review summary reports${ids.length > 1 ? ' for this guide and across our sites' : ''}.`,
          ] : []),
          'Cloudflare also loads a performance measurement script and Zaraz, a tool for managing site tags. These services can process page views, browser information and loading times.',
        ],
      },
      {
        id: 'cookies',
        heading: 'Cookies and other websites',
        body: [
          ...(ids.length ? [
            'Google Analytics can set \`_ga\` and \`_ga_*\` cookies to distinguish visits. Google may receive information about activity over time across sites that use its services. See [how Google uses data from partner sites](https://policies.google.com/technologies/partner-sites) and [Google’s privacy policy](https://policies.google.com/privacy).',
          ] : []),
          `Cloudflare Zaraz can set a cookie called \`cf_zaraz_client\`. If you follow a [ticket-seller link](${urls.affiliate()}), the seller may set its own cookies. Those links carry no tracking code from us. The seller’s privacy policy applies on its site.`,
        ],
      },
      {
        id: 'consent',
        heading: 'Browser signals and your choices',
        body: [
          'Our measurement scripts can load when you open a page, before you make a choice. The guide does not automatically disable those scripts when your browser sends Do Not Track or Global Privacy Control. These signals have different purposes. A Global Privacy Control signal concerns the sale or sharing of personal information where applicable.',
          'You can block or clear cookies in your browser. Clearing cookies alone may leave saved riders and other local tool data in place.',
          ...(ids.length ? [
            'On supported browsers, you can install the [Google Analytics opt-out browser add-on](https://tools.google.com/dlpage/gaoptout). It applies to Google Analytics only.',
          ] : []),
        ],
      },
      {
        id: 'children',
        heading: 'Children and family trips',
        body: [
          'This guide is for adults and is not directed to children under 13. Please keep children’s identifying details, health information, booking codes and payment details out of messages. If you think a child sent us personal information, contact us so we can review and remove it as appropriate.',
        ],
      },
      {
        id: 'rights',
        heading: 'Email and privacy requests',
        body: [
          `Email [${email}](mailto:${email}) or use the address on our [contact page](${urls.contact()}). We receive your address and the contents of your message to answer your question, investigate a correction or handle a request. Our email provider processes the correspondence.`,
          'You can ask about information we hold, request a copy, correction or deletion, or raise an objection to a particular use. Rights vary by location. We may need to verify your request and will explain any limits or records we need to keep. We cannot erase data on your device remotely.',
        ],
      },
      {
        id: 'changes',
        heading: 'Changes to this policy',
        body: [
          'The date at the top is the effective date. We post changes here and explain material updates on this page. The December 12, 2026 update clarifies saved rider profiles, ride report retention, measurement tools and how to contact us.',
        ],
      },
    ],
  }
}
