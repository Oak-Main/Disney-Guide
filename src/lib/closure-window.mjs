/**
 * Dated closure windows are inclusive park-local calendar days.
 * Before the first day the row stays visible as scheduled. After the last day it drops.
 */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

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
  if (!ISO_DAY.test(formatted)) throw new TypeError(`Unexpected calendar date ${formatted}`)
  return formatted
}

/** Return the row to render, or null when its window has ended. Undated rows pass through. */
export function presentClosureItem (item, day) {
  if (!item) return null
  if (!item.closedFrom && !item.closedThrough) return item
  if (!ISO_DAY.test(item.closedFrom || '') || !ISO_DAY.test(item.closedThrough || '') || !ISO_DAY.test(day || '')) {
    throw new TypeError(`Closure window for ${item.name || 'item'} needs YYYY-MM-DD bounds and a park day`)
  }
  if (day > item.closedThrough) return null
  if (day < item.closedFrom) return { ...item, status: 'scheduled' }
  return { ...item, status: 'active-window' }
}
