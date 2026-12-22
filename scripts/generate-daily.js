// Makes the daily puzzles into src/puzzles/daily.json, one per date from FIRST to LAST.
// Which level a date gets: dailyLevel in src/ui/daily.js (Mon 5×5 … Sat–Sun 8×8).
//
//   npm run generate-daily
//
// Days already in the file are kept as they are and never made again, so a better generator can't
// change the puzzle of a date players may have played. To add days, move LAST and run it again.
//
// The seed is the date as a number (2026-12-19 -> 20261219). A board that is already a stage, or was
// an earlier day (mirror images included), is skipped for the next seed.

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { boardKey } from '../src/engine/board.js'
import { generatePuzzle } from '../src/engine/generator.js'
import { dailyId, dailyLevel, dateOfDay, dayNumber } from '../src/ui/daily.js'

const FIRST = '2026-12-14' // a Monday, a week before the daily puzzle went online
const LAST = '2027-12-31'

const outFile = new URL('../src/puzzles/daily.json', import.meta.url)
const stagesFile = new URL('../src/puzzles/stages.json', import.meta.url)

const kept = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')).days : []
const byDate = new Map(kept.map((day) => [day.date, day]))
const seen = new Set(
  [...JSON.parse(readFileSync(stagesFile, 'utf8')).packs.flatMap((p) => p.stages), ...kept].map((s) =>
    boardKey(s.columns),
  ),
)

const times = {} // level -> ms of each puzzle made now
const days = []
for (let n = dayNumber(FIRST); n <= dayNumber(LAST); n++) {
  const date = dateOfDay(n)
  if (byDate.has(date)) {
    days.push(byDate.get(date))
    continue
  }
  const level = dailyLevel(date)
  const started = performance.now()
  let seed = Number(date.replaceAll('-', ''))
  let puzzle
  for (;;) {
    puzzle = generatePuzzle({ level, seed }).puzzle
    const key = boardKey(puzzle.columns)
    if (!seen.has(key)) {
      seen.add(key)
      break
    }
    seed++
  }
  const ms = performance.now() - started
  ;(times[level] ??= []).push(ms)
  console.log(`${date}  ${level}  ${(ms / 1000).toFixed(2)} s  seed ${seed}, ${puzzle.solution.length} tokens`)
  // the generator names the puzzle after its level and seed; the id stays first in the line
  days.push({ ...puzzle, id: dailyId(date), date, level })
}

// One line per day, like stages.json: a diff shows exactly which days were added.
writeFileSync(outFile, `{"version":1,"days":[\n${days.map((day) => JSON.stringify(day)).join(',\n')}\n]}\n`)

console.table(
  Object.entries(times).map(([level, ms]) => ({
    level,
    made: ms.length,
    'average s': Number((ms.reduce((a, b) => a + b, 0) / ms.length / 1000).toFixed(2)),
    'longest s': Number((Math.max(...ms) / 1000).toFixed(2)),
  })),
)
console.log(`${days.length} days, ${days.length - kept.length} new. Last day: ${days.at(-1).date}`)
