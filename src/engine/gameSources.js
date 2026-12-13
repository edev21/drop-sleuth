// Game sources: where the generator gets the games it turns into puzzles.
//
// Playing a game is almost free; checking it (counting orders, choosing givens) is expensive. So on
// bigger boards it pays to play many games and check only the most promising ones. The guide is the
// merge count (logInterleavings): fewer ways to merge the column stacks means fewer orders, and so
// fewer givens.
//
//   random      every game as played, for small boards
//   bestFirst   grow a batch of games to the target, pick those with the lowest merge count, and
//               improve them by hill-climbing
//   bestOfPool  wraps a source: hands out the games with the fewest estimated orders
//
// Target: a minimum token count and a winning-line direction (chooseTarget in generator.js).
// bestFirst only hands out games that hit it; random games are checked by the generator.
//
// Every source is an endless generator function (function*): .next() gives the next game. All
// randomness comes from `random`, so a seed always gives the same games.

import { fromLabel, logInterleavings } from './board.js'
import { getLines, winDirections } from './shapes.js'
import { estimateOrders } from './estimate.js'
import { createTable, toGame } from './simulator.js'

// Inside this file games stay in the light form that createTable plays: { moves, heights,
// directions }. Only games that are handed out become { columns, order } (toGame).

/**
 * Does a finished game hit the target: no draw, enough tokens, won by a line in that direction?
 * @param {object | null} game
 * @param {{ width, height, shape, minTokens, direction }} settings
 */
export function fitsTarget(game, settings) {
  if (!game || game.order.length < settings.minTokens) return false
  if (settings.direction === 'any') return true
  const { col, row } = fromLabel(game.order[game.order.length - 1])
  return winDirections(getLines(settings.width, settings.height, settings.shape), game.columns, col, row).has(
    settings.direction,
  )
}

/** fitsTarget for a light game. */
const hitsTarget = (game, { minTokens, direction }) =>
  game !== null && game.moves.length >= minTokens && (direction === 'any' || game.directions.has(direction))

/** How close to the target: the token count (up to minTokens), + 1 for a hit. A draw scores -1. */
const progressOf = (game, settings) =>
  game ? Math.min(game.moves.length, settings.minTokens) + (hitsTarget(game, settings) ? 1 : 0) : -1

/** Plays `game` again, but its last `replay` moves are new random ones. */
const replayEnd = (table, game, replay, random) =>
  table.play(random, game.moves, Math.max(0, game.moves.length - replay))

/**
 * A game that hits the target, found by climbing toward it: replay the last 1..maxReplay moves with
 * new random ones, and keep the result if it got no further from the target. After `patience` steps
 * without getting closer, start over (a climb can get stuck).
 *
 * Why not play games until one fits? Long Hard games are too rare: of 340,000 random 10×10 games
 * only 4 had 50+ tokens. Climbing gets there in milliseconds, and every move still follows the rules.
 * @param {{ width, height, shape, mods, minTokens, direction }} settings
 * @param {object} random
 * @param {{ maxReplay?: number, patience?: number }} [options]
 */
export function growToTarget(settings, random, options) {
  return toGame(grow(createTable(settings), settings, random, options))
}

/** growToTarget on an existing table, returning a light game. */
function grow(table, settings, random, { maxReplay = 10, patience = 500 } = {}) {
  let game = null
  let progress = -1
  let stale = 0
  while (progress <= settings.minTokens) {
    const next = game ? replayEnd(table, game, 1 + random.int(maxReplay), random) : table.play(random)
    const nextProgress = progressOf(next, settings)
    if (nextProgress > progress) stale = 0
    else if (++stale > patience) {
      game = null
      progress = -1
      stale = 0
      continue
    }
    if (nextProgress >= progress) {
      game = next
      progress = nextProgress
    }
  }
  return game
}

/**
 * Every game as played. The generator rejects draws, short games and wrong directions.
 * @param {{ width, height, shape, mods, minTokens, direction }} settings
 */
export function* randomGames(settings, random) {
  const table = createTable(settings)
  for (;;) {
    const game = table.play(random)
    yield game && toGame(game)
  }
}

/**
 * Grows `candidates` games to the target and hands out the `check` ones with the lowest merge
 * count, each improved by `climbSteps` steps of climbing. Then the next batch.
 * The settings in use are at searchFor in levels.js.
 */
export function* bestFirstGames(settings, random, { candidates, check, climbSteps = 0, maxReplay = 10 }) {
  const table = createTable(settings)
  for (;;) {
    const batch = []
    for (let i = 0; i < candidates; i++) {
      const game = grow(table, settings, random)
      batch.push({ game, merges: logInterleavings(game.heights) })
    }
    batch.sort((a, b) => a.merges - b.merges)
    for (const { game } of batch.slice(0, check)) {
      yield toGame(climb(table, game, settings, random, climbSteps, maxReplay))
    }
  }
}

/**
 * Hill-climbing on the merge count: `steps` times, replay the last 1..maxReplay moves of `game`. A
 * replay takes its place if it hits the target and has no higher merge count. "No higher" (not just
 * "lower") lets the climb wander across equal boards instead of getting stuck.
 */
function climb(table, game, settings, random, steps, maxReplay) {
  let merges = logInterleavings(game.heights)
  for (let step = 0; step < steps; step++) {
    const next = replayEnd(table, game, 1 + random.int(maxReplay), random)
    if (!hitsTarget(next, settings)) continue
    const nextMerges = logInterleavings(next.heights)
    if (nextMerges <= merges) {
      game = next
      merges = nextMerges
    }
  }
  return game
}

/**
 * Takes `pool` games from another source, estimates how many orders each has left after one given
 * (estimate.js), and hands out the best `tries` of them, best first. Then the next pool.
 * Fewer orders left means fewer givens and a faster solve: that saves more than the estimates cost.
 * tries: when the generator rejects a game, the next best one is much cheaper than a new pool.
 * @param {Iterator<object>} games
 * @param {{ pool: number, tries?: number }} options
 */
export function* bestOfPool(games, { pool, tries = 1 }, settings, random) {
  for (;;) {
    const found = []
    for (let i = 0; i < pool; i++) {
      const game = games.next().value
      const puzzle = { ...settings, columns: game.columns, givens: {} }
      found.push({ game, left: estimateOrders(puzzle, game.order, random).afterOneGiven })
    }
    // Not `a.left - b.left`: that is NaN when neither has a usable estimate (Infinity).
    found.sort((a, b) => (a.left < b.left ? -1 : a.left > b.left ? 1 : 0))
    for (const { game } of found.slice(0, tries)) yield game
  }
}

/**
 * The game source for a level, from its `search` setting (see levels.js; none = random games).
 * @param {object} level
 * @param {object} random
 * @param {{ minTokens?: number, direction?: 'any'|'H'|'V'|'D' }} [target]
 */
export function gameSource(level, random, { minTokens = level.minTokens, direction = 'any' } = {}) {
  const { width, height, shape, mods, search } = level
  const settings = { width, height, shape, mods, minTokens, direction }
  switch (search?.method ?? 'random') {
    case 'random':
      return randomGames(settings, random)
    case 'bestFirst': {
      const games = bestFirstGames(settings, random, search)
      return search.pool > 1 ? bestOfPool(games, search, settings, random) : games
    }
    default:
      throw new Error(`Unknown search method "${search.method}"`)
  }
}
