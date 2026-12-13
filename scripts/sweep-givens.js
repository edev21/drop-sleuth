// Experiment: what would a lower or higher givens limit (maxGivens) do to a level?
//
//   npm run sweep-givens            boards 6, 7, 8
//   npm run sweep-givens -- 8       only 8x8 (a few minutes per size)
//
// Takes the real levels from levels.js and changes only maxGivens. For each limit it makes puzzles
// from seeds 1, 2, 3... until it has PUZZLES of them or TIME_BUDGET_MS is over.
//
// A higher limit rejects fewer games, so it is faster, but the puzzles get more givens. Puzzles can
// have more givens than the limit, because extra tokens bring extra givens (see levels.js).

import { generatePuzzle } from '../src/engine/generator.js'
import { makeLevel, MODES } from '../src/engine/levels.js'

const sizes = process.argv.slice(2).map(Number)
if (sizes.length === 0) sizes.push(6, 7, 8)
const CHANGES = [-3, -2, -1, 0, 1, 2, 3, Infinity] // added to the level's own limit
const PUZZLES = 8
const TIME_BUDGET_MS = 30_000
// Games per seed on searched boards, which normally need 1 to 25. Without this, a limit that is far
// too low would keep one seed busy for minutes.
const MAX_SEARCHED_GAMES = 50

const average = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length

/** One table row: puzzles for this level, made with another limit. */
function tryLimit(level, maxGivens) {
  const started = performance.now()
  const found = []
  let failed = 0
  for (let seed = 1; found.length < PUZZLES && performance.now() - started < TIME_BUDGET_MS; seed++) {
    try {
      const maxAttempts = level.search ? MAX_SEARCHED_GAMES : undefined
      found.push(generatePuzzle({ level: { ...level, maxGivens }, seed, maxAttempts }).stats)
    } catch {
      failed++ // no puzzle within maxAttempts
    }
  }
  const seconds = (performance.now() - started) / 1000

  const row = {
    'max givens': maxGivens === Infinity ? 'none' : `${maxGivens}${maxGivens === level.maxGivens ? ' (now)' : ''}`,
    puzzles: `${found.length}/${PUZZLES}`,
    'failed seeds': failed,
  }
  if (found.length === 0) return row
  const givens = found.map((s) => s.givens)
  return {
    ...row,
    's per puzzle': (seconds / found.length).toFixed(2), // failed seeds included
    'games per puzzle': average(found.map((s) => s.attempts)).toFixed(1),
    'givens (avg)': average(givens).toFixed(1),
    'givens (max)': Math.max(...givens),
    'tokens (avg)': average(found.map((s) => s.tokens)).toFixed(1),
  }
}

for (const size of sizes) {
  for (const mode of Object.keys(MODES)) {
    const level = makeLevel(mode, size)
    const limits = CHANGES.map((change) => level.maxGivens + change).filter((limit) => limit >= 0)
    console.log(`\n${level.name}`)
    console.table(limits.map((limit) => tryLimit(level, limit)))
  }
}
