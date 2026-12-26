import { isCurrentAttraction } from './eligibility.mjs'

const OFFICIAL_HOSTS = new Set(['www.universalorlando.com', 'www.universalstudioshollywood.com'])
const REQUIRED = ['height', 'inversions', 'express', 'access']

/** Every operating Universal ride with a height limit has to say which official pages back it. */
export function needsFactSources (attraction) {
  return isCurrentAttraction(attraction) && Number(attraction.heightIn) > 0
}

function isOfficialUrl (value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && OFFICIAL_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

function isRealDate (value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/**
 * Problems with one ride's factSources, as messages. `singleRider` may be null, because Universal
 * publishes no list of those lines, but it has to be stated rather than left out.
 */
export function factSourceProblems (attraction, today = new Date().toISOString().slice(0, 10)) {
  const sources = attraction.factSources
  if (!sources) return ['factSources is required: link the official pages this ride was checked against']
  const problems = []
  if (!isRealDate(sources.checked)) problems.push('factSources.checked must be a YYYY-MM-DD date')
  else if (sources.checked > today) problems.push('factSources.checked is in the future')
  for (const key of REQUIRED) {
    if (!isOfficialUrl(sources[key])) problems.push(`factSources.${key} must be an https address on Universal's own site`)
  }
  if (!Object.hasOwn(sources, 'singleRider')) problems.push('factSources.singleRider must be an official address, or null when Universal does not say')
  else if (sources.singleRider !== null && !isOfficialUrl(sources.singleRider)) problems.push('factSources.singleRider must be an official address or null')
  return problems
}
