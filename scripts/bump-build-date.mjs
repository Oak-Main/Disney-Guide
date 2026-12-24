#!/usr/bin/env node
/**
 * Moves BUILD_DATE and BUILD_MONTH in src/lib/staleness.mjs to a given day, today by default.
 *
 * The constants exist so that one commit always builds the same pages. That stays true: this script
 * edits the file, and the change reaches the sites as a commit. What it removes is the need for a
 * person to remember it, which is how the closures pages came to describe July in December.
 *
 * By default it does nothing unless the new day changes a page: a new month, a dated closure that starts
 * or ends in between, or a visit note that expires. Every commit to main publishes all three sites, so a daily commit that
 * changes nothing is a daily release that changes nothing.
 *
 *   node scripts/bump-build-date.mjs               today in Los Angeles, only if a page would change
 *   node scripts/bump-build-date.mjs 2027-01-04    a given day, only if a page would change
 *   node scripts/bump-build-date.mjs --force       today, regardless
 */

import { readFile, readdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isCalendarDay, parkCalendarDate } from '../src/lib/closure-window.mjs'
import { BUILD_DATE } from '../src/lib/staleness.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const STALENESS = join(ROOT, 'src', 'lib', 'staleness.mjs')

/** The day after, as YYYY-MM-DD. */
function nextDay (day) {
  return new Date(Date.parse(`${day}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)
}

/**
 * Why moving from one build day to another changes a page. Empty means it does not.
 * A closure changes the page on its first day and on the day after its last.
 */
export function reasonsToBump (from, to, closures) {
  if (to <= from) return []
  const reasons = []
  if (to.slice(0, 7) !== from.slice(0, 7)) reasons.push(`the month is now ${to.slice(0, 7)}`)
  for (const item of closures) {
    const { name, closedFrom, closedThrough } = item
    if (closedFrom && closedFrom > from && closedFrom <= to) reasons.push(`${name} closes on ${closedFrom}`)
    if (closedThrough) {
      const over = nextDay(closedThrough)
      if (over > from && over <= to) reasons.push(`${name} ended on ${closedThrough}`)
    }
  }
  return reasons
}

/** The file with both constants moved. Throws rather than writing half a change. */
export function withBuildDate (source, day) {
  if (!isCalendarDay(day)) throw new Error(`Not a real calendar day: ${day}`)
  const month = /^export const BUILD_MONTH = '\d{4}-\d{2}'$/m
  const date = /^export const BUILD_DATE = '\d{4}-\d{2}-\d{2}'$/m
  if (!month.test(source) || !date.test(source)) throw new Error('BUILD_MONTH or BUILD_DATE not found in staleness.mjs')
  return source
    .replace(month, `export const BUILD_MONTH = '${day.slice(0, 7)}'`)
    .replace(date, `export const BUILD_DATE = '${day}'`)
}

async function readJsonDir (dir) {
  if (!existsSync(dir)) return []
  const files = (await readdir(dir)).filter((name) => name.endsWith('.json')).sort()
  return Promise.all(files.map(async (file) => JSON.parse(await readFile(join(dir, file), 'utf8'))))
}

/** Everything the build shows or hides by day: dated closures, and visit notes with a last day. */
async function datedItems () {
  const operators = JSON.parse(await readFile(join(ROOT, 'data', 'operators.json'), 'utf8'))
  const items = []
  for (const { slug } of operators.operators) {
    const seasonal = join(ROOT, 'data', slug, 'seasonal')
    for (const tracker of await readJsonDir(join(seasonal, 'closures'))) {
      items.push(...(tracker.items || []).filter((item) => item.closedFrom))
    }
    for (const note of (await readJsonDir(join(seasonal, 'visit-notes'))).flat()) {
      if (note.until) items.push({ name: note.name, closedThrough: note.until })
    }
  }
  return items
}

async function main (args) {
  const force = args.includes('--force')
  const day = args.find((arg) => !arg.startsWith('--')) || parkCalendarDate(new Date(), 'America/Los_Angeles')
  if (!isCalendarDay(day)) throw new Error(`Not a real calendar day: ${day}`)
  if (day < BUILD_DATE) throw new Error(`${day} is before the current build date, ${BUILD_DATE}`)
  const reasons = reasonsToBump(BUILD_DATE, day, await datedItems())
  if (day === BUILD_DATE || (!reasons.length && !force)) {
    console.log(`Build date stays ${BUILD_DATE}. Moving it to ${day} would not change a page.`)
    return
  }
  await writeFile(STALENESS, withBuildDate(await readFile(STALENESS, 'utf8'), day))
  // The workflow uses this output as its commit message.
  console.log([`Move the build date to ${day}`, '', ...reasons.map((reason) => `- ${reason}`)].join('\n').trimEnd())
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2))
