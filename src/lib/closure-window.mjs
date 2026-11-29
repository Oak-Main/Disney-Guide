/**
 * Dated closure windows are inclusive park-local calendar days.
 * A scheduled row drops after the last day. A scheduled-window row retains its dates.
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

export function scheduledClosureLabel (item) {
  if (item.status !== 'scheduled-window') return ''
  const range = closureDateFormat.formatRange(new Date(item.closedFrom), new Date(item.closedThrough))
  return `Scheduled closure: ${range.replace(/\s*–\s*/u, '–')}`
}
