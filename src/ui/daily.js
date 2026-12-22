// The daily puzzle: one puzzle per date, made ahead of time by scripts/generate-daily.js into
// src/puzzles/daily.json. This file says which level each date gets (the script uses it too, so the
// file and the app always agree) and keeps the player's results:
//
// results: { ['2026-12-19']: { timeMs, hints } }   the best run per solved date
//
// Dates are text ('2026-12-19'). Day arithmetic is done in UTC on that text, so a clock change
// (summer time) can never move a date. Only todayKey looks at the player's clock.

import { load, recordResult, save } from './progress.js'

const STORAGE_KEY = 'drop-order:daily:v1'
const DAY_MS = 86_400_000

/** The player's local date, e.g. '2026-12-19'. A new day starts at the player's own midnight. */
export function todayKey(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** The id of a date's puzzle in daily.json. */
export const dailyId = (key) => `daily-${key}`

/** '1970-01-01' -> 0, '1970-01-02' -> 1 … */
export function dayNumber(key) {
  const [year, month, day] = key.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

/** The other way round: 0 -> '1970-01-01'. */
export const dateOfDay = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10)

/** 0 = Sunday … 6 = Saturday */
const weekday = (key) => new Date(dayNumber(key) * DAY_MS).getUTCDay()

// Board size per weekday: Mon 5×5, Tue–Wed 6×6, Thu–Fri 7×7, Sat–Sun 8×8.
const SIZE = [8, 5, 6, 6, 7, 7, 8]
// Players: the first day of each size has random players, the second smart ones, so each size comes
// once of each. Monday (the only 5×5) swaps every week.
const SMART = [true, null, false, true, false, true, false]

/**
 * The level of a date's puzzle, e.g. 'expert-6x6' (smart players) or 'normal-6x6' (random players).
 * Both are levels in levels.js.
 */
export function dailyLevel(key) {
  const day = weekday(key)
  // 1970-01-05 (day 4) was a Monday: weeks are counted from there.
  const smart = SMART[day] ?? Math.floor((dayNumber(key) - 4) / 7) % 2 === 1
  const size = SIZE[day]
  return `${smart ? 'expert' : 'normal'}-${size}x${size}`
}

/** The app mode whose colours the day's puzzle takes: smart players (expert rules) or random players. */
export const dailyAppMode = (level) => (level.startsWith('expert-') ? 'smart' : 'normal')

/** 'Saturday 19 Dec', or 'Sat 19 Dec' with weekday 'short'. */
export const dayName = (key, weekday = 'long') =>
  new Date(dayNumber(key) * DAY_MS).toLocaleDateString('en-GB', { weekday, day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Records a run of a date's puzzle (only if it beats the stored one: fewer hints, then faster). */
export const recordDaily = (results, key, run) => recordResult(results, key, run)

/**
 * Streak and total, worked out from the solved dates (nothing else is saved).
 * current: solved days in a row ending today, or ending yesterday while today isn't solved yet
 *   (the streak stays alive until the day is over).
 * best: the longest run of days ever. total: days solved.
 */
export function dailyStats(results, today) {
  const days = new Set(Object.keys(results).map(dayNumber))
  let best = 0
  for (const day of days) {
    if (days.has(day - 1)) continue // not the start of a run
    let length = 1
    while (days.has(day + length)) length++
    best = Math.max(best, length)
  }
  let from = dayNumber(today)
  if (!days.has(from)) from-- // today not solved yet: count from yesterday
  let current = 0
  while (days.has(from - current)) current++
  return { current, best, total: days.size }
}

/** Reads the results. Anything that isn't { date: { timeMs, hints } } is dropped. */
export function loadDaily(storage) {
  const saved = load(STORAGE_KEY, storage)
  const isRun = (run) => Number.isFinite(run?.timeMs) && Number.isInteger(run?.hints)
  return Object.fromEntries(
    Object.entries(saved).filter(([key, run]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && isRun(run)),
  )
}

export const saveDaily = (results, storage) => save(STORAGE_KEY, results, storage)
