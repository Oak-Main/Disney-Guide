# Seasonal verification ledger — 2 December 2026 (Pacific)

The source decision record for the **December 2026 edition** of the three sites in this repository
(`BUILD_MONTH = '2026-12'`, `BUILD_DATE = '2026-12-02'`). The previous ledger is
[SEASONAL-VERIFICATION-2026-09-26.md](SEASONAL-VERIFICATION-2026-09-26.md). This one records only
what was re-read for this edition; everything still inside its review window was not re-checked and
says so on its ribbon.

## Live state checked before the source edits

When checked on December 2, the public sites still served the November edition: the homepage
introduced "November 2026", the "what may be running" grid had lost every holiday event at midnight
on November 30, and two claims that had become false were still live:

- **Very Merry Christmas Party** kept its "Buy it if…" verdict and its ticket box while Disney's
  event page said "All 2026 event dates have sold out."
- **Grinchmas at Universal Studios Hollywood** and the Universal holiday guide still said Hollywood
  had not announced holiday dates, although Universal had published them on October 8 and again on
  November 18, 2026.

## Confirmed decisions reflected in this edition

| Operator and site | Fact reflected in this branch | Primary source |
| --- | --- | --- |
| Walt Disney World / RideReady | Very Merry Christmas Party Nov 8–Dec 22, 2026 on 25 select nights, 7 p.m.–midnight, entry 4 p.m.; published tickets $189–$229 plus tax (as read on September 26). **Every 2026 date is sold out.** Recorded as the edition's `availability` block, read December 2, 2026. | [Event page](https://disneyworld.disney.go.com/events-tours/magic-kingdom/mickeys-very-merry-christmas-party/), [Holidays page](https://disneyworld.disney.go.com/events-tours/holidays/) |
| Walt Disney World / RideReady | Jollywood Nights Nov 7, 2026–Jan 5, 2027 on 15 select nights, 7:30 p.m.–12:30 a.m., entry 5:30 p.m. No sell-out notice; the ticket box stays. Prices as read on September 26. | [Event page](https://disneyworld.disney.go.com/events-tours/hollywood-studios/disney-jollywood-nights/) |
| Walt Disney World / RideReady | Festival of the Holidays Nov 27–Dec 30, 2026. Resort holidays Nov 13, 2026–Jan 6, 2027 (unchanged). | [Holidays page](https://disneyworld.disney.go.com/events-tours/holidays/) |
| Universal Hollywood / HollywoodRide | Grinchmas and Holidays run **daily, Saturday November 21, 2026 – Sunday January 3, 2027, included with admission**: 65-foot tree and tree-lighting with snowfall, Grinch, Max and Who meets, Cindy-Lou Who reading, Fah-Who 4 A's, Magic of Christmas at Hogwarts Castle; new Merry Minions, SUPER NINTENDO WORLD décor, 40-foot CityWalk tree. The release names **no stage show**, so the stage-show paragraphs are labelled as last cycle's lineup. Edition promoted from `expected` to `confirmed`. | [October 8 release](https://media.universalparksusa.com/press-releases/universal-studios-hollywood-dazzles-with-festive-decor-and-experiences-as-the-theme-park-celebrates-the-holidays-with-grinchmas-illuminations-merry-minions/), [November 18 release](https://media.universalparksusa.com/press-releases/universal-studios-hollywood-delivers-seasonal-treats-and-festive-merchandise-to-celebrate-holidays-beginning-this-saturday-november-21-and-running-daily-through-sunday-january-3/) |
| Universal Orlando / HollywoodRide | Holidays Nov 14, 2026–Jan 3, 2027; Holiday Tour select dates Nov 14–Jan 2 from $69.99 (unchanged). | [August 6 release](https://media.universalparksusa.com/press-releases/universal-orlando-resort-holidays-2026-080626/) |

## What the edition changed structurally

- **A sold-out season is data, not a sentence.** `editions[].availability` (schema §4) is validated,
  renders the banner, the card badge and the edition pill, withholds the ticket box and the
  structured-data `offers`, relabels the edition page's price as the published price, and requires
  the search-result title tail to say "sold out". The audit fails a sold-out page that still
  renders an offer.
- **The search index says so too.** A sold-out edition's entry reads "Event edition · Sold out" in
  the site-search result line, and the index's `generated` stamp is the build date instead of a
  literal that claimed July in a December build.
- **Stale edition pages are demoted.** An edition page carries the staleness banner from its own
  review date but was never demoted in the sitemap, so the ended Halloween Horror Nights Orlando
  2026 edition sat at priority 0.6 above stale pattern pages at 0.3. Edition URLs are now demoted
  and dated (`lastmod`) on their own account, and the audit fails any listed page that carries the
  banner without the 0.3 priority.

## Pages left on the staleness banner

Fifty-four pages carry the banner in this edition (19 Disney, 8 Universal, 27 CoasterReady), and
every one of them that is listed in the sitemap is demoted to priority 0.3 (the rest are `noindex`
older editions the sitemap never lists). They are, by group: the Halloween season's pattern and
2026 edition pages and the Halloween holiday guides; the 2025 editions; the two resorts' closure
trackers; the price pages (park tickets, annual passes / Express, Lightning Lane); and the New
Year's Eve and summer guides that Disney and Universal publish. Those groups were already past
review at the November build and no operator page was re-read for them here; the banner, not a
silent edit, is the honest state until each is re-verified.

## Open watches

- Re-read the Very Merry page for a 2027 announcement before the March 2027 review date; the
  sell-out statement is as of December 2, 2026.
- Re-read Universal Hollywood's daily entertainment schedule for the Grinchmas stage show before
  restoring it as a confirmed element.
- The closure trackers and price pages need a verification pass against each operator's own pages;
  they carry the banner until then.
