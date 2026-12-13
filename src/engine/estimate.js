// Estimates how many drop orders fit a board, from random samples. Takes milliseconds where the
// exact count (solver.js) takes seconds on big boards, so the generator can compare many games and
// pick the first givens without counting.
//
// One sample: start at the final board and take tokens off, last turn first, until it is empty.
// That gives one valid order. A token picked with chance p stands for 1/p choices; multiplying all
// the 1/p gives the sample's weight = how many orders it stands for. The average weight (0 for a
// sample that gets stuck) is the number of orders.
//
// Why backwards? Going forward, most random orders break a rule or end on the wrong token.
// Backwards, the winning token comes off first and after that no line can be in the way.

import { fromLabel } from './board.js'
import { canDrop, lookAt, modsAllow, prepare } from './solver.js'

/**
 * @param {object} puzzle  a finished board; its givens are respected
 * @param {string[]} order  the real order of the game
 * @param {ReturnType<typeof import('./random.js').createRandom>} random
 * @param {{ samples?: number }} [options]  how many samples that work out to collect
 * @returns {{ orders: number, afterOneGiven: number, bestGiven: string | null, found: number }}
 *   orders: how many orders fit the puzzle, as log10
 *   afterOneGiven: how many are left after the best next given, as log10. Predicts the number of
 *     givens the puzzle will need better than `orders` does.
 *   bestGiven: that token (never one that is given already)
 *   found: how many samples worked out; with only a few, don't trust the rest. With none, both
 *     numbers are Infinity, so such a game is never picked as the best.
 */
export function estimateOrders(puzzle, order, random, { samples = 500 } = {}) {
  const ctx = prepare(puzzle)
  const { heights, tokenCount, givenTurn } = ctx
  const realCol = order.map((label) => fromLabel(label).col)
  const realRow = order.map((label) => fromLabel(label).row)

  const atRealTurn = Array(tokenCount).fill(0) // weight of the samples with this token at its real turn
  const pickedCol = Array(tokenCount).fill(0) // this sample's order, by turn - 1
  const pickedRow = Array(tokenCount).fill(0)
  let totalWeight = 0
  let found = 0
  let tries = 0

  while (found < samples && tries < samples * 20) {
    tries++
    const weight = sampleOrder()
    if (weight === 0) continue
    found++
    totalWeight += weight
    for (let i = 0; i < tokenCount; i++) {
      if (pickedCol[i] === realCol[i] && pickedRow[i] === realRow[i]) atRealTurn[i] += weight
    }
  }
  if (found === 0) return { orders: Infinity, afterOneGiven: Infinity, bestGiven: null, found }

  let best = -1
  order.forEach((label, i) => {
    if (!(label in puzzle.givens) && (best === -1 || atRealTurn[i] < atRealTurn[best])) best = i
  })

  // A token that no sample had at its real turn would look infinitely good. One average sample
  // extra for every token prevents that.
  const oneSample = totalWeight / found
  return {
    orders: Math.log10(totalWeight / tries),
    afterOneGiven: Math.log10((atRealTurn[best] + oneSample) / tries),
    bestGiven: order[best],
    found,
  }

  /**
   * How badly a column needs to be picked at `turn`: tokens to take off it / turns left for that.
   * A given further down is a deadline: everything above it must be off before its own turn.
   * More than 1 = impossible.
   */
  function pace(col, turn) {
    const top = heights[col] - 1
    for (let row = top; row >= 0; row--) {
      const given = givenTurn[col][row]
      if (given !== 0) return row === top ? 1 : (top - row) / (turn - given)
    }
    return heights[col] / turn
  }

  /** Takes all tokens off in a random valid way. Returns the weight, 0 if it got stuck. */
  function sampleOrder() {
    for (let col = 0; col < heights.length; col++) heights[col] = ctx.columns[col].length
    let weight = 1
    for (let turn = tokenCount; turn >= 1; turn--) {
      lookAt(ctx, turn)
      const options = []
      const paces = []
      let total = 0
      for (let col = 0; col < heights.length; col++) {
        if (heights[col] === 0) continue
        // Could this column's top token have been the one dropped at `turn`?
        heights[col]--
        const ok = canDrop(ctx, col) && modsAllow(ctx)
        heights[col]++
        if (!ok) continue
        options.push(col)
        paces.push(pace(col, turn))
        total += paces.at(-1)
      }
      if (options.length === 0) return 0

      // Pick a column with chance pace / total. That comes close to picking every order equally
      // often, which makes the average reliable.
      let left = random.next() * total
      let i = 0
      while (i < options.length - 1 && left >= paces[i]) left -= paces[i++]
      const col = options[i]
      weight *= total / paces[i]
      heights[col]--
      pickedCol[turn - 1] = col
      pickedRow[turn - 1] = heights[col]
    }
    return weight
  }
}
