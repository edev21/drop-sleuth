// Turns finished games into puzzles.
//
// 1. Pick this puzzle's target: a winning-line direction and a few extra tokens, with extra givens
//    to match (formulas in levels.js).
// 2. Get a game from the level's game source (gameSources.js) and check that it hits the target.
// 3. Cut-off: drop games that will almost surely need too many givens.
// 4. Add givens one at a time, always the one that leaves the fewest possible orders, until one
//    order is left. Too many givens needed? Drop the game.
// 5. Remove any given the puzzle doesn't need.
// 6. Game accepted? Look for an even smaller set of givens (fewestGivens.js).

import { estimateOrders } from './estimate.js'
import { fewestGivens } from './fewestGivens.js'
import { fitsTarget, gameSource } from './gameSources.js'
import { extraGivensFor, LEVELS } from './levels.js'
import { createRandom } from './random.js'
import { isUnique, MAX_POSITIONS, positionCountOf, turnCounts } from './solver.js'

/*
 * The cut-off: when is a game hopeless? Every given removes about a factor of 10 of the possible
 * orders. So if far more than 10^(givens still allowed) orders are left, the game won't make it.
 * Checked after the first exact count and after every given, the same for every board size.
 *
 * 1.05 decades (a factor of ~11) per given: kept 411 of the 412 good games in a test on 2,230 games
 * of 7×7 and 8×8 (BUILD_LOG, "One cut-off formula").
 */
const DECADES_PER_GIVEN = 1.05

/**
 * The most orders a game may have left when `givensLeft` more givens are allowed.
 * + 1 because the greedy step may use one spare given (see findGivens).
 */
export const maxOrdersFor = (givensLeft) => 10 ** (DECADES_PER_GIVEN * (givensLeft + 1))

const DIRECTIONS = ['H', 'V', 'D']

/**
 * This puzzle's target, picked at random (seeded). Levels without these fields (hand-made test
 * levels) get no extras and any direction.
 * @returns {{ direction: 'any'|'H'|'V'|'D', extraTokens: number, minTokens: number, maxGivens: number }}
 */
export function chooseTarget(level, random) {
  const extraTokens = random.int((level.maxExtraTokens ?? 0) + 1)
  const direction = level.pickDirection ? random.pick(DIRECTIONS) : 'any'
  return {
    direction,
    extraTokens,
    minTokens: level.minTokens + extraTokens,
    maxGivens: level.maxGivens + extraGivensFor(extraTokens, level.width, level.height),
  }
}

/**
 * Makes one puzzle for a level. The same level and seed always give the same puzzle.
 *
 * @param {{ level: string | object, seed: number, maxAttempts?: number }} options
 *   level: a name from LEVELS, or a level object with the same fields
 *   maxAttempts: throws after this many games. Only random games (4×4, 5×5) come anywhere near it:
 *     the most in 6,000 seeds per 5×5 level was 4,172.
 * @returns {{ puzzle: object, stats: { seed: number, attempts: number, rejected: object,
 *             tokens: number, ordersBefore: number, givens: number, target: object } }}
 *   rejected: dropped games by reason: draw, short, direction, tooBig (too many positions to solve),
 *     tooManyOrders (the first cut-off check), tooManyGivens (gave up while choosing givens)
 *   ordersBefore: orders without any givens; an estimate if the first givens came from samples
 *   target: see chooseTarget
 */
export function generatePuzzle({ level: levelOrName, seed, maxAttempts = 10_000 }) {
  const level = typeof levelOrName === 'string' ? LEVELS[levelOrName] : levelOrName
  if (!level) throw new Error(`Unknown level "${levelOrName}"`)
  const levelName = level.name

  const { width, height, shape, mods } = level
  const random = createRandom(seed)
  const target = chooseTarget(level, random)
  const { minTokens, maxGivens } = target
  const games = gameSource(level, random, target)
  const rejected = { draw: 0, short: 0, direction: 0, tooBig: 0, tooManyOrders: 0, tooManyGivens: 0 }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const game = games.next().value
    if (!game) {
      rejected.draw++
      continue
    }
    if (game.order.length < minTokens) {
      rejected.short++
      continue
    }
    // Search sources only hand out games that fit; random games are checked here.
    if (!fitsTarget(game, { width, height, shape, minTokens, direction: target.direction })) {
      rejected.direction++
      continue
    }

    if (positionCountOf(game.columns) > MAX_POSITIONS) {
      rejected.tooBig++
      continue
    }

    const base = { id: `${levelName}-${seed}`, width, height, shape, mods, columns: game.columns, givens: {} }

    // On big boards the first givens come from random samples.
    const sampled = firstGivens(base, game.order, random)
    const givensLeft = maxGivens - Object.keys(sampled.givens).length

    // One pass gives the cut-off check, the total, and the counts for choosing the next given.
    const first = turnCounts({ ...base, givens: sampled.givens }, { maxOrders: maxOrdersFor(givensLeft) })
    if (!first) {
      rejected.tooManyOrders++
      continue
    }
    if (first.total < 1) {
      // The real game is always a valid order, so the rules differ somewhere: a bug, not bad luck.
      throw new Error(`Simulator and solver disagree on ${base.id}, attempt ${attempt}`)
    }

    const greedy = findGivens(base, game.order, maxGivens, first, sampled.givens)
    if (!greedy) {
      rejected.tooManyGivens++
      continue
    }
    const givens = fewestGivens(base, game.order, greedy)

    return {
      puzzle: { ...base, givens, solution: game.order },
      stats: {
        seed,
        attempts: attempt,
        rejected,
        tokens: game.order.length,
        ordersBefore: sampled.orders ?? first.total,
        givens: Object.keys(givens).length,
        target,
      },
    }
  }
  throw new Error(`No ${levelName} puzzle found for seed ${seed} in ${maxAttempts} attempts`)
}

/*
 * Counting a big board exactly takes seconds at first, and each given roughly halves that, so
 * nearly all the time went into the first few givens. On boards with more possible positions than
 * SAMPLE_FROM_POSITIONS those come from random samples (estimate.js): just as good, and a 10×10
 * game is solved ~5× faster (BUILD_LOG, "Fewer givens on big boards"). On smaller boards sampling
 * only costs time.
 */
const SAMPLE_FROM_POSITIONS = 1_000_000
const SAMPLED_GIVENS = 4
const FEWEST_SAMPLES = 50 // with fewer, don't trust them: count exactly from here

/**
 * The first few givens of a big board, chosen from random samples. Same rule as chooseGivens: each
 * time the given that leaves the fewest orders.
 * @param {object} base  the puzzle without givens
 * @param {string[]} order  the real order
 * @returns {{ givens: Record<string, number>, orders?: number }}
 *   givens: empty on smaller boards.  orders: estimated orders without givens, if it sampled.
 */
export function firstGivens(base, order, random, { fromPositions = SAMPLE_FROM_POSITIONS } = {}) {
  const givens = {}
  if (positionCountOf(base.columns) < fromPositions) return { givens }
  let orders
  while (Object.keys(givens).length < SAMPLED_GIVENS) {
    const estimate = estimateOrders({ ...base, givens }, order, random)
    if (estimate.found < FEWEST_SAMPLES) break
    orders ??= 10 ** estimate.orders
    givens[estimate.bestGiven] = order.indexOf(estimate.bestGiven) + 1
  }
  return { givens, orders }
}

/**
 * Givens that make the real order the only answer, or null if that takes more than maxGivens.
 *
 * Greedy (chooseGivens) can pick a given that a later one makes unnecessary; the cleanup removes
 * it. So greedy may use ONE extra given, and the limit is checked after the cleanup. On 5×5 the
 * result was optimal in 42 of 50 games, and one given too many in the other 8.
 * @param {object} base  the puzzle without givens
 * @param {string[]} order  the real order
 * @param {number} maxGivens
 * @param {object} [first]  turnCounts of the base with startGivens, if the caller has it
 * @param {Record<string, number>} [startGivens]  givens that are already chosen (firstGivens)
 * @returns {Record<string, number> | null}
 */
export function findGivens(base, order, maxGivens, first = turnCounts(base), startGivens = {}) {
  const givens = chooseGivens(base, order, maxGivens, first, startGivens)
  if (givens) removeUnneededGivens(base, givens)
  if (!givens || Object.keys(givens).length > maxGivens) return null
  return givens
}

/**
 * Greedy: keep adding the given (a token pinned to its real turn) that leaves the fewest orders.
 * Returns at most maxGivens + 1 givens, or null once too many orders are left (maxOrdersFor).
 * Ties go to the token dropped earliest, so results are reproducible.
 *
 * Giving token X leaves the orders that already put X at its real turn. turnCounts knows that
 * number for every token at once.
 *
 * first: turnCounts with startGivens, for round 1.
 */
function chooseGivens(base, order, maxGivens, first, startGivens) {
  const givens = { ...startGivens }
  let { total: remaining, counts } = first

  while (remaining > 1) {
    const used = Object.keys(givens).length
    // Also stops at maxGivens + 1 givens: by then the limit is 10^0 = 1 order.
    if (remaining > maxOrdersFor(maxGivens - used)) return null

    counts ??= turnCounts({ ...base, givens }).counts
    let best = null
    let bestCount = Infinity
    order.forEach((label, i) => {
      if (label in givens) return
      // At least 1: the real order always fits.
      const count = counts[label][i + 1]
      if (count < bestCount) {
        best = { label, turn: i + 1 }
        bestCount = count
      }
    })
    givens[best.label] = best.turn
    remaining = bestCount
    counts = null // out of date now
  }
  return givens
}

/**
 * Removes every given the puzzle doesn't need to have one answer. Changes `givens` in place.
 * The LAST given added is skipped: without it there were several answers, and removing earlier
 * givens only allows more orders. So it is always needed.
 */
function removeUnneededGivens(base, givens) {
  for (const label of Object.keys(givens).slice(0, -1)) {
    const { [label]: _turn, ...rest } = givens
    if (isUnique({ ...base, givens: rest })) delete givens[label]
  }
}
