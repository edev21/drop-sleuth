// Benchmark for big boards. Fixed seeds, so runs before and after a change can be compared.
//
//   npm run bench            boards 6, 7, 8
//   npm run bench -- 6 7     only 6x6 and 7x7
//
// Per board size and mode, over the same 3 finished games:
//   - one full count (no givens): time, positions visited
//   - one round of choosing a given: "per token" (one count per token) against "turnCounts" (all
//     tokens at once, what the generator does)
// and then the full generator on seeds 1..3.

import { generatePuzzle } from '../src/engine/generator.js'
import { makeLevel, MODES } from '../src/engine/levels.js'
import { createRandom } from '../src/engine/random.js'
import { playGame } from '../src/engine/simulator.js'
import { countSolutions, solverStats, turnCounts } from '../src/engine/solver.js'

const sizes = process.argv.slice(2).map(Number)
if (sizes.length === 0) sizes.push(6, 7, 8)
const GAMES = 3

const time = (fn) => {
  const started = performance.now()
  const result = fn()
  return { result, ms: performance.now() - started }
}
const fmt = (ms) => (ms < 1000 ? `${ms.toFixed(0)} ms` : `${(ms / 1000).toFixed(1)} s`)
const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length

const rows = []
for (const n of sizes) {
  for (const mode of Object.keys(MODES)) {
    const level = makeLevel(mode, n)

    // Games of a size the generator really uses: random Expert games can nearly fill the board, and
    // then one count takes many seconds.
    const maxTokens = level.minTokens + level.maxExtraTokens
    const random = createRandom(2026)
    const games = []
    while (games.length < GAMES) {
      const game = playGame({ ...level, random })
      if (game && game.order.length >= level.minTokens && game.order.length <= maxTokens) games.push(game)
    }

    const count = [], perToken = [], forwardBackward = [], positions = [], tokens = []
    for (const game of games) {
      const base = { ...level, columns: game.columns, givens: {} }
      tokens.push(game.order.length)
      const stats = time(() => solverStats(base))
      count.push(stats.ms)
      positions.push(stats.result.positions)
      perToken.push(
        time(() => game.order.forEach((label, i) => countSolutions({ ...base, givens: { [label]: i + 1 } }))).ms,
      )
      forwardBackward.push(time(() => turnCounts(base)).ms)
    }

    const generate = []
    for (let seed = 1; seed <= 3; seed++) generate.push(time(() => generatePuzzle({ level, seed })).ms)

    rows.push({
      board: level.name,
      'tokens (3 games)': tokens.join('/'),
      'positions (avg)': Math.round(avg(positions)),
      'one count': fmt(avg(count)),
      'given round: per token': fmt(avg(perToken)),
      'given round: turnCounts': fmt(avg(forwardBackward)),
      speedup: `${(avg(perToken) / avg(forwardBackward)).toFixed(1)}×`,
      'generate (seeds 1-3)': generate.map(fmt).join(' / '),
    })
    console.log(`done ${level.name}`)
  }
}
console.table(rows)
