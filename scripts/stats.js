// Generates puzzles for every level and prints statistics.
//
//   npm run stats          100 puzzles per level
//   npm run stats -- 20    20 puzzles per level

import { generatePuzzle } from '../src/engine/generator.js'
import { LEVELS } from '../src/engine/levels.js'

const perLevel = Number(process.argv[2] ?? 100)

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}
const average = (values) => values.reduce((sum, v) => sum + v, 0) / values.length
const percent = (part, whole) => `${Math.round((100 * part) / whole)}%`

const rows = []
for (const level of Object.values(LEVELS)) {
  const results = []
  const started = performance.now()
  for (let seed = 1; seed <= perLevel; seed++) results.push(generatePuzzle({ level: level.name, seed }))
  const ms = (performance.now() - started) / perLevel

  const stats = results.map((r) => r.stats)
  const sum = (key) => stats.reduce((total, s) => total + s.rejected[key], 0)
  // Not level.maxGivens: puzzles with extra tokens may have more givens
  const givenCounts = Array(Math.max(...stats.map((s) => s.givens)) + 1).fill(0)
  for (const s of stats) givenCounts[s.givens]++

  rows.push({
    level: level.name,
    board: `${level.width}x${level.height} ${level.shape}${level.mods.length ? ' + ' + level.mods.join('+') : ''}`,
    'games played': stats.reduce((total, s) => total + s.attempts, 0),
    'rejected draw / short / direction / orders / givens': `${sum('draw')} / ${sum('short')} / ${sum('direction')} / ${sum('tooManyOrders')} / ${sum('tooManyGivens')}`,
    'avg tokens': average(stats.map((s) => s.tokens)).toFixed(1),
    'board full': percent(average(stats.map((s) => s.tokens)), level.width * level.height),
    'puzzles by givens (0,1,2..)': givenCounts.join(' / '),
    'median orders': median(stats.map((s) => s.ordersBefore)),
    'ms per puzzle': ms.toFixed(1),
  })
}

console.log(`\n${perLevel} puzzles per level\n`)
console.table(rows)
