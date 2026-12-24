/** Height rules are screening conditions, never permission to board an attraction. */

export function isKnownHeight (value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function isCurrentAttraction (attraction) {
  return (attraction.status || attraction.s || 'open') === 'open'
}

export function hasVerifiedRestrictions (ride) {
  if (ride.restrictionsKnown === false) return false
  const rules = 'riderRestrictions' in ride ? ride.riderRestrictions : ride.restrictions
  return Array.isArray(rules) && rules.every((rule) => typeof rule === 'string' && rule.trim())
}

const COMPANION_RULE = /companion|accompan|supervis|with an adult|\balone\b/i
const MAXIMUM_RULE = /maximum|taller than|between \d+ and \d+/i
const INCHES = /\d[\s-]*(?:in\b|inch|["”])/i

/**
 * True when the record names a height or companion limit that no structured field enforces.
 * Those rides stay under "needs checking" instead of being counted from the minimum alone.
 */
export function hasUnrecordedHeightRule (ride) {
  if (ride.heightRuleCheck || ride.companionRuleUnverified) return true
  const note = ride.heightNote || ride.note
  if (typeof note !== 'string') return false
  const accompaniedBelow = 'accompaniedBelowIn' in ride ? ride.accompaniedBelowIn : ride.accompaniedBelow
  const maximum = 'heightMaxIn' in ride ? ride.heightMaxIn : ride.max
  return note.split(/[.;]\s+/).some((sentence) => {
    if (/not verified|unverified/i.test(sentence)) return true
    if (!INCHES.test(sentence)) return false
    if (COMPANION_RULE.test(sentence)) return !isKnownHeight(accompaniedBelow)
    return MAXIMUM_RULE.test(sentence) && !isKnownHeight(maximum)
  })
}

/** Keep the solo threshold in the static bands when the companion can be screened separately. */
export function heightBandMinimum (ride) {
  return ride.companionMinimum && isKnownHeight(ride.accompaniedBelowIn) ? ride.accompaniedBelowIn : ride.heightIn
}

/** Shared build contract for the standalone browser tools. Zero is a verified no-minimum rule. */
export function eligibilityPayload (attraction) {
  const verified = hasVerifiedRestrictions(attraction)
  return {
    h: isKnownHeight(attraction.heightIn) ? attraction.heightIn : null,
    s: attraction.status || 'open',
    max: isKnownHeight(attraction.heightMaxIn) ? attraction.heightMaxIn : null,
    accompaniedBelow: isKnownHeight(attraction.accompaniedBelowIn) ? attraction.accompaniedBelowIn : null,
    ...(attraction.companionType === 'adult' ? { companionType: 'adult' } : {}),
    ...(attraction.companionMinimum ? { companionMinimum: attraction.companionMinimum } : {}),
    restrictionsKnown: verified,
    restrictions: verified
      ? attraction.riderRestrictions.slice()
      : (typeof attraction.heightNote === 'string' && attraction.heightNote.trim() ? [attraction.heightNote] : []),
    note: attraction.heightNote || null,
    ...(hasUnrecordedHeightRule(attraction) ? { heightRuleCheck: true } : {}),
  }
}

/**
 * 'meets' means every recorded height rule is met while other rider rules still need checking.
 * 'now' also needs a verified restriction list that is empty or confirmed.
 * 'review' means a known height or companion limit has no figure this check can apply.
 */
export function heightStatus (heightIn, rideOrMinimum, { accompanied = false, companion, restrictionsConfirmed = false } = {}) {
  const structured = typeof rideOrMinimum === 'object' && rideOrMinimum !== null
  const ride = structured
    ? rideOrMinimum
    : { h: rideOrMinimum }
  if (!isCurrentAttraction(ride)) return 'closed'
  const minimum = 'heightIn' in ride ? ride.heightIn : ride.h
  if (!isKnownHeight(minimum) || !isKnownHeight(heightIn)) return 'unknown'
  const maximum = 'heightMaxIn' in ride ? ride.heightMaxIn : ride.max
  if (isKnownHeight(maximum) && heightIn > maximum) return 'over'
  if (heightIn < minimum) return minimum - heightIn <= 2 ? 'near' : 'later'
  const accompaniedBelow = 'accompaniedBelowIn' in ride ? ride.accompaniedBelowIn : ride.accompaniedBelow
  if (isKnownHeight(accompaniedBelow) && heightIn < accompaniedBelow) {
    const limits = ride.companionMinimum
    const confirmed = limits
      ? Number.isInteger(companion?.age) && companion.age >= limits.age &&
        isKnownHeight(companion.heightIn) && companion.heightIn >= limits.heightIn
      : accompanied
    if (!confirmed) return 'companion'
  }
  if (!structured) return 'now'
  if (hasVerifiedRestrictions(ride)) {
    const rules = 'riderRestrictions' in ride ? ride.riderRestrictions : ride.restrictions
    if (!rules.length || restrictionsConfirmed) return 'now'
  }
  return hasUnrecordedHeightRule(ride) ? 'review' : 'meets'
}
