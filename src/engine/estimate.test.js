import { describe, expect, it } from 'vitest'
import { estimateOrders } from './estimate.js'
import { growToTarget } from './gameSources.js'
import { createRandom } from './random.js'
import { turnCounts } from './solver.js'

/** The exact numbers the estimate should come close to. */
function exact(puzzle, order) {
  const { total, counts } = turnCounts(puzzle)
  return {
    orders: Math.log10(total),
    afterOneGiven: Math.log10(Math.min(...order.map((label, i) => counts[label][i + 1]))),
  }
}

describe('estimateOrders', () => {
  for (const mods of [[], ['hard'], ['hard', 'block']]) {
    it(`comes close to the exact counts on 6x6 games (mods: ${mods.join('+') || 'none'})`, () => {
      const random = createRandom(7)
      const board = { width: 6, height: 6, shape: 'line4', mods }
      for (let i = 0; i < 5; i++) {
        const { columns, order } = growToTarget({ ...board, minTokens: 20, direction: 'any' }, random)
        const puzzle = { ...board, columns, givens: {} }
        const guess = estimateOrders(puzzle, order, random, { samples: 5000 })
        const real = exact(puzzle, order)
        // Within a factor of 2 (0.3 decades); these games have millions of orders
        expect(Math.abs(guess.orders - real.orders)).toBeLessThan(0.3)
        expect(Math.abs(guess.afterOneGiven - real.afterOneGiven)).toBeLessThan(0.3)
      }
    })
  }

  it('is exact when only one order is possible', () => {
    // One column: the tokens can only have dropped bottom to top. 3 in a row ends the game.
    const puzzle = { width: 2, height: 5, shape: 'line3', mods: [], columns: ['RRR', 'BB'], givens: {} }
    const order = ['A1', 'B1', 'A2', 'B2', 'A3']
    expect(estimateOrders(puzzle, order, createRandom(1)).orders).toBeCloseTo(0)
  })

  it('says Infinity, not "very few orders", when no sample works out', () => {
    // Nobody completes a line, so no order is valid
    const puzzle = { width: 2, height: 4, shape: 'line3', mods: [], columns: ['R', 'B'], givens: {} }
    expect(estimateOrders(puzzle, ['A1', 'B1'], createRandom(1))).toEqual({ orders: Infinity, afterOneGiven: Infinity, bestGiven: null, found: 0 })
  })

  it('respects givens, and never suggests a token that is given already', () => {
    const random = createRandom(11)
    const board = { width: 6, height: 6, shape: 'line4', mods: ['hard'] }
    for (let i = 0; i < 5; i++) {
      const { columns, order } = growToTarget({ ...board, minTokens: 20, direction: 'any' }, random)
      const givens = {}
      for (let round = 0; round < 3; round++) {
        const puzzle = { ...board, columns, givens: { ...givens } }
        const guess = estimateOrders(puzzle, order, random, { samples: 5000 })
        if (guess.found < 1000) break
        expect(Math.abs(guess.orders - Math.log10(turnCounts(puzzle).total))).toBeLessThan(0.3)
        expect(givens).not.toHaveProperty(guess.bestGiven)
        givens[guess.bestGiven] = order.indexOf(guess.bestGiven) + 1
      }
      expect(Object.keys(givens).length).toBeGreaterThan(0)
    }
  })
})
