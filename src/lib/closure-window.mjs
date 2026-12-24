/**
 * Dated closure windows are inclusive park-local calendar days.
 * A scheduled row drops after the last day. A scheduled-window row retains its dates.
 * A scheduled row may have closedFrom alone, when the operator has announced a start and no end.
 * From that day it reads as a refurbishment until somebody edits the tracker.
 *
 * The published pages use buildAsOf(), the fixed BUILD_DATE, so a commit renders one way.
 */

import { BUILD_DATE } from './staleness.mjs'

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const closureDateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

/** True only when the string is YYYY-MM-DD and that calendar day exists. */
export function isCalendarDay (value) {
  if (typeof value !== 'string') return false
  const match = ISO_DAY.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const utc = new Date(Date.UTC(year, month - 1, day))
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
}

/** Noon UTC, so every US park time zone is still on BUILD_DATE. */
export function buildAsOf () {
  if (!isCalendarDay(BUILD_DATE)) throw new Error(`BUILD_DATE is not a real calendar day: ${BUILD_DATE}`)
  return new Date(`${BUILD_DATE}T12:00:00.000Z`)
}

export function parkCalendarDate (instant, timeZone) {
  const date = instant instanceof Date ? instant : new Date(instant)
  if (Number.isNaN(date.getTime())) throw new TypeError('Invalid closure instant')
  if (!timeZone) throw new TypeError('Closure window requires a time zone')
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
  if (!isCalendarDay(formatted)) throw new TypeError(`Unexpected calendar date ${formatted}`)
  return formatted
}

/** Return the row to render, or null when its window has ended. Undated rows pass through. */
export function presentClosureItem (item, day) {
  if (!item) return null
  if (!item.closedFrom && !item.closedThrough) return item
  if (item.status === 'scheduled' && item.closedThrough == null) {
    if (!isCalendarDay(item.closedFrom) || !isCalendarDay(day)) {
      throw new TypeError(`Closure start for ${item.name || 'item'} needs a real YYYY-MM-DD day and a park day`)
    }
    return day < item.closedFrom ? item : { ...item, status: 'refurbishment' }
  }
  if (!isCalendarDay(item.closedFrom) || !isCalendarDay(item.closedThrough) || !isCalendarDay(day)) {
    throw new TypeError(`Closure window for ${item.name || 'item'} needs real YYYY-MM-DD bounds and a park day`)
  }
  if (item.closedFrom > item.closedThrough) {
    throw new TypeError(`Closure window for ${item.name || 'item'} has closedFrom after closedThrough`)
  }
  if (item.status === 'scheduled-window') return item
  if (day > item.closedThrough) return null
  if (day < item.closedFrom) return { ...item, status: 'scheduled' }
  return { ...item, status: 'active-window' }
}

/** The dates belong in the label, which the closures table and the status board both show first. */
export function scheduledClosureLabel (item) {
  const prefix = { 'scheduled-window': 'Closure window:', scheduled: 'Scheduled', 'active-window': 'Closed' }[item.status]
  if (!prefix || !item.closedFrom) return ''
  if (!item.closedThrough) return `${prefix} from ${closureDateFormat.format(new Date(item.closedFrom))}`
  const range = closureDateFormat.formatRange(new Date(item.closedFrom), new Date(item.closedThrough))
  return `${prefix} ${range.replace(/\s*–\s*/u, '–')}`
}
