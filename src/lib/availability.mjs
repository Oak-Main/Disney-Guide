/**
 * Ticket availability for an announced edition — pure functions, no I/O.
 *
 * An operator can sell out a whole season while the edition is still `announced`, with its dates
 * and published price band intact. A page that keeps those facts, its "buy it" verdict and its
 * ticket link is then telling a reader to buy something that cannot be bought, so availability is a
 * dated, sourced fact in the data rather than a sentence someone remembers to edit:
 *
 *   editions[i].availability = { status: 'sold-out', asOf: '2026-12-02', sourceUrl, note }
 *
 * availabilityProblems() is the shape rule (docs/SEASONAL-SCHEMA.md §4) — the validator and the
 * tests read the same function; the rest is what the templates ask. Like staleness, it only ever
 * makes a page say less: the banner is added, the ticket box and the structured-data offer are
 * withheld.
 */

import { isCalendarDay } from './closure-window.mjs'

/** The only status the contract defines so far. A second value is a schema change, not a typo. */
export const AVAILABILITY_STATUS = new Set(['sold-out'])

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * Shape and consistency rules for an edition's availability block, as messages rather than a process
 * exit, so the validator and the tests cannot drift apart. An edition with no block is fine: most
 * editions never sell out as a whole season.
 *
 * A sold-out season is a claim about the operator's own statement, so it carries the same burden as
 * a confirmed date: a status from the contract's list, the calendar day the statement was read, an
 * https source, and a note that says what the operator said. It is only meaningful on an announced,
 * confirmed edition, and the day it was read cannot sit in a month the edition was not verified in —
 * otherwise the ribbon beside it says "Checked September" next to a December observation.
 *
 * Returns `{ message, warn }` objects; `warn` marks the one cosmetic finding (a long note).
 */
export function availabilityProblems (ed, edFr, { buildDate } = {}) {
  const A = ed?.availability
  if (A == null) return []
  const out = []
  const error = (message) => out.push({ message, warn: false })
  const warn = (message) => out.push({ message, warn: true })
  if (typeof A !== 'object' || Array.isArray(A)) { error('must be an object'); return out }
  if (A.status == null) error('missing required "status"')
  else if (!AVAILABILITY_STATUS.has(A.status)) error(`"status" is "${A.status}", expected one of: ${[...AVAILABILITY_STATUS].join(', ')}`)
  if (ed.status !== 'announced') error(`availability is only permitted on an announced edition (status is "${ed.status}")`)
  if (edFr && edFr.confidence !== 'confirmed') error('availability requires this edition\'s freshness.confidence to be "confirmed"')
  if (typeof A.asOf !== 'string' || !isCalendarDay(A.asOf)) {
    error(`"asOf" must be an ISO calendar day, the day the operator's statement was read (got ${JSON.stringify(A.asOf)})`)
  } else {
    if (buildDate && A.asOf > buildDate) error(`"asOf" ${A.asOf} is after the build date ${buildDate}`)
    if (edFr && MONTH_RE.test(edFr.verified || '') && A.asOf.slice(0, 7) > edFr.verified) {
      error(`"asOf" is in ${A.asOf.slice(0, 7)} but the edition was last verified ${edFr.verified} — move "verified" forward so the ribbon tells the truth`)
    }
  }
  if (typeof A.sourceUrl !== 'string' || !/^https:\/\/\S+$/.test(A.sourceUrl)) {
    error('needs an https "sourceUrl" naming the page the statement was read on')
  }
  if (typeof A.note !== 'string' || !A.note.trim()) error('missing required string "note"')
  else if (A.note.length < 30) error(`"note" is too short (${A.note.length} chars, need 30)`)
  else if (A.note.length > 240) warn(`"note" is long (${A.note.length} chars, prefer under 240)`)
  // The title tail is the search-result snippet for the edition page; a sold-out season must not
  // still be introduced there as starting on a date.
  if (A.status === 'sold-out' && typeof ed.titleTail === 'string' && !/sold out/i.test(ed.titleTail)) {
    error(`a sold-out edition's "titleTail" must say so (got ${JSON.stringify(ed.titleTail)})`)
  }
  return out
}

/** True when this edition is announced and the operator has said every date is sold out. */
export function isSoldOut (edition) {
  return Boolean(edition && edition.status === 'announced' && edition.availability?.status === 'sold-out')
}

/**
 * The latest announced edition of an event when it is sold out, else null. Callers that render one
 * status per event (cards, the pattern page) want this rather than a per-edition loop.
 */
export function soldOutEdition (event) {
  const latest = (event?.editions || []).find((e) => e.status === 'announced')
  return isSoldOut(latest) ? latest : null
}

/** '2026-12-02' → 'December 2, 2026' without Date, so no time zone can move the day. */
export function availabilityDate (iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  if (!m) return iso || ''
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`
}
