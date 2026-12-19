/**
 * Internal links for a page that sits inside a park.
 *
 * Every ride, restaurant and park-scoped guide page links to its park and to the other pages in the
 * same land (or, when a page has no land, to the park's land pages). Labels are entity names taken
 * from the dataset, so nothing here invents reader-facing copy.
 *
 * Rendered by the existing `relatedLinks` component — this module only chooses the links.
 */

/** How many sibling pages a single block may carry before it stops being a list a reader scans. */
export const MAX_SIBLINGS = 12

/**
 * @param {object} opts
 * @param {object} opts.park   the park record (url, name, lands)
 * @param {object} [opts.land] the land record the page sits in, when it has one
 * @param {object} [opts.self] the attraction or restaurant record for the current page
 * @returns {{ title: string, links: Array<{href: string, label: string}> }}
 */
export function areaLinks ({ park, land, self = null }) {
  if (!park) return { title: '', links: [] }

  const links = []
  const push = (href, label) => {
    if (href && label && !links.some((l) => l.href === href)) links.push({ href, label })
  }

  push(park.url, park.name)

  if (!land) {
    // No land to sit in, so the area is the park: offer its land pages as the way in.
    for (const l of park.lands || []) push(l.url, l.name)
    return { title: `More in ${park.name}`, links }
  }

  push(land.url, land.name)

  const siblings = [
    ...(land.attractions || []).filter((a) => a.hasPage && a !== self).map((a) => ({ href: a.url, label: a.name })),
    ...(land.dining || []).filter((d) => d.hasPage && d !== self).map((d) => ({ href: d.url, label: d.name })),
  ].sort((a, b) => a.label.localeCompare(b.label))

  for (const sibling of siblings.slice(0, MAX_SIBLINGS)) push(sibling.href, sibling.label)

  return { title: `More in ${land.name}`, links }
}

/**
 * The park a guide covers, when the guide is scoped to one.
 *
 * Park-scoped guides are named for the park (`height-requirements-epic-universe`), because guides
 * carry no park field of their own. A guide that names no park covers the operator as a whole and
 * deliberately gets no park link rather than a guessed one.
 */
export function guidePark (guide, data) {
  if (!guide || !data?.parkBySlug) return null
  for (const park of data.parks || []) {
    if (guide.slug === park.slug || guide.slug.endsWith(`-${park.slug}`)) return park
  }
  return null
}
