# IMP-16 — reader-facing words for owner approval

Task: clean the technical faults on ridereadyguide.com, coasterready.com and hollywoodrideguide.com.
Branch: `mm/imp-16-parks-cleanup`. Base: `main` at `389ae3d`.

Every new or changed line a visitor or a search result can see is listed here. Nothing else that a
reader sees was touched: no opening hours, wait times, prices or park facts were changed, and no
layout was changed.

**No new facts are introduced by any row below.** Every name, park and land in these strings is
copied from this repository's own dataset at the path named in the last column — no external source
was used to write reader-facing words, and no number, date, rating or review was added.

## 1. `<title>` — park pages

Template (`src/pages/park.mjs`, `src/templates/layout.mjs`):

```
<title> = fitTitle("<park name> guide", 60)
          + ": rides, heights & food"   (appended only while the result stays <= 60)
          + " | <brand name>"           (appended only while the result stays <= 60)
```

Before this change the ceiling was 66, so the brand suffix was appended to titles that were already
past 60. The template and the words inside it are unchanged; only the length budget moved to 60, so
the brand suffix now drops off a title that would otherwise exceed it. 99 of the 472 templated pages
changed: 98 of them were over 60 characters, and one more was already exactly 60 but was trimmed
further because its underlying name was long. The rest keep the title they already had.

| file | where it shows | old words | new words | the fact and source it rests on |
|---|---|---|---|---|
| `src/pages/park.mjs` | `<title>` and the search-result title, `/disneyland/disneyland-park/` | Disneyland Park guide: rides, heights & food \| Ride Ready Guide | Disneyland Park guide: rides, heights & food | Park name from `data/disney/parks/disneyland-park/park.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/walt-disney-world/magic-kingdom/` | Magic Kingdom guide: rides, heights & food \| Ride Ready Guide | Magic Kingdom guide: rides, heights & food | Park name from `data/disney/parks/magic-kingdom/park.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/universal-orlando/islands-of-adventure/` | Universal's Islands of Adventure guide \| Hollywood Ride Guide | Universal's Islands of Adventure guide | Park name from `data/universal/parks/islands-of-adventure/park.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/texas/seaworld-san-antonio/` | SeaWorld San Antonio guide: rides, heights & food \| CoasterReady | SeaWorld San Antonio guide: rides, heights & food | Park name from `data/coasterguide/parks/seaworld-san-antonio/park.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/southern-california/knotts-berry-farm/` | Knott's Berry Farm guide: rides, heights & food \| CoasterReady | Knott's Berry Farm guide: rides, heights & food | Park name from `data/coasterguide/parks/knotts-berry-farm/park.json`; no new fact |

## 2. `<title>` — land pages

Template (`src/pages/park.mjs`):

```
<title> = "<land name> at <park short label>"                    when that is <= 60 characters
          "<land name> (<park short label>)"                     when it is longer
          then the same tail and brand-suffix rules as above, capped at 60
```

The parenthetical fallback exists because the title fitter trims a long title at its first
separator, which on one land removed the park from the title entirely. The fallback keeps the park.

| file | where it shows | old words | new words | the fact and source it rests on |
|---|---|---|---|---|
| `src/pages/park.mjs` | `<title>`, `/disneyland/california-adventure/lands/buena-vista-street/` | Buena Vista Street at California Adventure \| Ride Ready Guide | Buena Vista Street at California Adventure | Land and park names from `data/disney/parks/california-adventure/park.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/walt-disney-world/animal-kingdom/lands/pandora/` | Pandora - The World of Avatar at Animal Kingdom \| Ride Ready Guide | Pandora - The World of Avatar at Animal Kingdom | Land and park names from `data/disney/parks/animal-kingdom/park.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/universal-hollywood/universal-studios-hollywood/lands/super-nintendo-world/` | Super Nintendo World at Universal Hollywood \| Hollywood Ride Guide | Super Nintendo World at Universal Hollywood | Land and park names from `data/universal/parks/universal-studios-hollywood/park.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/universal-orlando/universal-studios-florida/lands/diagon-alley/` | Diagon Alley — Universal Studios Florida at Universal Studios | Diagon Alley — Universal Studios Florida (Universal Studios) | Land and park names from `data/universal/parks/universal-studios-florida/park.json`; this is the one land the fallback applies to |
| `src/pages/park.mjs` | `<title>`, `/orlando/seaworld-orlando/lands/the-coaster-corner/` | The Coaster Corner (Mako and neighbors) at SeaWorld \| CoasterReady | The Coaster Corner (Mako and neighbors) at SeaWorld | Land and park names from `data/coasterguide/parks/seaworld-orlando/park.json`; no new fact |

## 3. `<title>` — ride pages

Template (`src/pages/park.mjs`):

```
<title> = fitTitle("<ride name> (<park short label>)", 60)
          + tail (": height & scares" / ": is it scary?" / ": not currently operating", or the
            ride's own authored tail) appended only while the result stays <= 60
          + " | <brand name>" appended only while the result stays <= 60
```

The trailing parenthetical is the park, and the fitter preserves it, so a long ride name is trimmed
and the park survives.

| file | where it shows | old words | new words | the fact and source it rests on |
|---|---|---|---|---|
| `src/pages/park.mjs` | `<title>`, `/disneyland/california-adventure/rides/guardians-of-the-galaxy-mission-breakout/` | Guardians of the Galaxy (California Adventure) \| Ride Ready Guide | Guardians of the Galaxy (California Adventure) | Ride and park names from `data/disney/parks/california-adventure/attractions.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/disneyland/disneyland-park/rides/haunted-mansion/` | Haunted Mansion (Disneyland): is it scary? \| Ride Ready Guide | Haunted Mansion (Disneyland): is it scary? | Ride and park names from `data/disney/parks/disneyland-park/attractions.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/universal-orlando/epic-universe/rides/monsters-unchained-the-frankenstein-experiment/` | Monsters Unchained: The Frankenstein Experiment (Epic Universe) | Monsters Unchained (Epic Universe): height & scares | Ride and park names from `data/universal/parks/epic-universe/attractions.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/universal-orlando/islands-of-adventure/rides/harry-potter-and-the-forbidden-journey/` | Harry Potter and the Forbidden Journey (Islands of Adventure) | Harry Potter and the Forbidden… (Islands of Adventure) | Ride and park names from `data/universal/parks/islands-of-adventure/attractions.json`; no new fact |
| `src/pages/park.mjs` | `<title>`, `/new-jersey/great-adventure/rides/nitro/` | Nitro (Great Adventure): 54-inch minimum height \| CoasterReady | Nitro (Great Adventure): 54-inch minimum height | Ride and park names from `data/coasterguide/parks/great-adventure/attractions.json`; no new fact |

## 4. `<title>` — restaurant pages

Template (`src/pages/dining.mjs`):

```
<title> = fitTitle("<restaurant name> (<park short label>)", 60)
          + tail (": is it worth it?", or the restaurant's own authored tail) appended only while
            the result stays <= 60
          + " | <brand name>" appended only while the result stays <= 60
```

| file | where it shows | old words | new words | the fact and source it rests on |
|---|---|---|---|---|
| `src/pages/dining.mjs` | `<title>`, `/disneyland/california-adventure/dining/alfresco-tasting-terrace/` | Alfresco Tasting Terrace (California Adventure) \| Ride Ready Guide | Alfresco Tasting Terrace (California Adventure) | Restaurant and park names from `data/disney/parks/california-adventure/dining.json`; no new fact |
| `src/pages/dining.mjs` | `<title>`, `/disneyland/california-adventure/dining/ghirardelli-soda-fountain-and-chocolate-shop/` | Ghirardelli Soda Fountain and Chocolate… (California Adventure) | Ghirardelli Soda Fountain and… (California Adventure) | Restaurant and park names from `data/disney/parks/california-adventure/dining.json`; no new fact |
| `src/pages/dining.mjs` | `<title>`, `/disneyland/disneyland-park/dining/bengal-barbecue/` | Bengal Barbecue (Disneyland): is it worth it? \| Ride Ready Guide | Bengal Barbecue (Disneyland): is it worth it? | Restaurant and park names from `data/disney/parks/disneyland-park/dining.json`; no new fact |
| `src/pages/dining.mjs` | `<title>`, `/universal-orlando/epic-universe/dining/bar-ithaca/` | Bar Ithaca (Epic Universe): is it worth it? \| Hollywood Ride Guide | Bar Ithaca (Epic Universe): is it worth it? | Restaurant and park names from `data/universal/parks/epic-universe/dining.json`; no new fact |
| `src/pages/dining.mjs` | `<title>`, `/southern-california/knotts-berry-farm/dining/mrs-knotts-chicken-dinner-restaurant/` | Mrs. Knott's Chicken Dinner Restaurant (Knott's) \| CoasterReady | Mrs. Knott's Chicken Dinner Restaurant (Knott's) | Restaurant and park names from `data/coasterguide/parks/knotts-berry-farm/dining.json`; no new fact |

## 5. Meta descriptions — two correction notices

These two pages keep ride- and land-shaped URLs, so they now carry the same 155-character ceiling as
the page types they sit beside. The full correction text is unchanged on the page itself; only the
meta description is shortened, and it is cut at a word boundary.

| file | where it shows | old words | new words | the fact and source it rests on |
|---|---|---|---|---|
| `src/pages/legal.mjs` | `<meta name="description">` and the search snippet, `/texas/seaworld-san-antonio/lands/crackaxle-canyon/` | Earlier CoasterReady versions incorrectly assigned Crackaxle Canyon and quarry ride advice to SeaWorld San Antonio. Those records and recommendations have been removed. This is a correction to this guide, not a park closure announcement. | Earlier CoasterReady versions incorrectly assigned Crackaxle Canyon and quarry ride advice to SeaWorld San Antonio. Those records and recommendations… | The existing correction text in `src/pages/legal.mjs`, unchanged; only shortened for the snippet |
| `src/pages/legal.mjs` | `<meta name="description">`, `/texas/seaworld-san-antonio/rides/iron-rattler/` | Iron Rattler belongs to Six Flags Fiesta Texas. Earlier CoasterReady versions incorrectly included it in the SeaWorld San Antonio catalog and recommendations. This correction preserves that URL; it does not describe a SeaWorld attraction that closed or moved. | Iron Rattler belongs to Six Flags Fiesta Texas. Earlier CoasterReady versions incorrectly included it in the SeaWorld San Antonio catalog and… | The existing correction text in `src/pages/legal.mjs`, unchanged; only shortened for the snippet |

## 6. New "More in …" link block on ride, restaurant and park-scoped guide pages

Template (`src/lib/area-links.mjs`, rendered by the existing `relatedLinks` component):

```
heading: "More in <land name>"     when the page sits in a land
         "More in <park name>"     when it does not
links:   the park page, the land page, then the other ride and restaurant pages in that same land
         (at most 12, alphabetical), each labelled with its own name
```

The heading uses the phrase "More in …" that the site already uses for its existing related-link
bands. Every link label is the entity's own name from the dataset. A guide that covers the whole
operator rather than one park gets no block, because there is no park to link.

| file | where it shows | old words | new words | the fact and source it rests on |
|---|---|---|---|---|
| `src/lib/area-links.mjs` | Heading and link list at the foot of `/walt-disney-world/magic-kingdom/rides/space-mountain/` | (no such block on this page) | More in Tomorrowland — links: Magic Kingdom, Tomorrowland, Buzz Lightyear's Space Ranger Spin, Cosmic Ray's Starlight Cafe, Tomorrowland Speedway, TRON Lightcycle / Run | Park, land, ride and restaurant names from `data/disney/parks/magic-kingdom/` |
| `src/lib/area-links.mjs` | `/walt-disney-world/magic-kingdom/dining/caseys-corner/` | (no such block on this page) | More in Main Street U.S.A. — links: Magic Kingdom, Main Street U.S.A., Nighttime Fireworks Spectacular, The Crystal Palace, The Plaza Restaurant, Tony's Town Square Restaurant | Park, land, ride and restaurant names from `data/disney/parks/magic-kingdom/` |
| `src/lib/area-links.mjs` | `/universal-orlando/epic-universe/rides/fyre-drill/` | (no such block on this page) | More in How to Train Your Dragon – Isle of Berk — links: Universal Epic Universe, How to Train Your Dragon – Isle of Berk, Dragon Racer's Rally, Hiccup's Wing Gliders, Mead Hall, The Untrainable Dragon | Park, land, ride and restaurant names from `data/universal/parks/epic-universe/` |
| `src/lib/area-links.mjs` | `/new-jersey/great-adventure/rides/nitro/` | (no such block on this page) | More in Lakefront — links: Six Flags Great Adventure, Lakefront | Park and land names from `data/coasterguide/parks/great-adventure/`; this land has no other page of its own to link |
| `src/lib/area-links.mjs` | `/guides/height-requirements-epic-universe/` | (no such block on this page) | More in Universal Epic Universe — links: Universal Epic Universe, Celestial Park, Ministry of Magic — Epic Universe, SUPER NINTENDO WORLD, How to Train Your Dragon – Isle of Berk, Dark Universe | Park and land names from `data/universal/parks/epic-universe/`; the guide is park-scoped by its own slug |

## 7. Removed dead button on five CoasterReady region pages

The hero on these pages carried a second button whose link does not exist on this site, so it
rendered as `href=""` — a link a crawler follows back to the page it is already on. The hero now
drops any action whose link does not resolve, the same way the site's link grid has always done.
The button text is removed from these five pages; no replacement text is added.

| file | where it shows | old words | new words | the fact and source it rests on |
|---|---|---|---|---|
| `src/templates/components.mjs` | Hero button, `/chicago/`, `/new-jersey/`, `/orlando/`, `/southern-california/`, `/texas/` | Which resort should we pick? (a button with `href=""`) | (button removed) | `data.link.resortVsResort` is unset for this operator in `data/coasterguide/site.json`, so the link had no destination |
