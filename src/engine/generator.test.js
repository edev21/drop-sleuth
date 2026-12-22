import { describe, expect, it } from 'vitest'
import { fromLabel } from './board.js'
import { chooseTarget, findGivens, firstGivens, generatePuzzle, maxOrdersFor } from './generator.js'
import { growToTarget } from './gameSources.js'
import { extraGivensFor, LEVELS, makeLevel } from './levels.js'
import { createRandom } from './random.js'
import { getLines, winDirections } from './shapes.js'
import { countSolutions, findSolution, isUnique } from './solver.js'

// Puzzles per level, by board size. 8×8 and up take too long here; stages.test.js checks those.
const SEEDS_PER_SIZE = { 4: 20, 5: 8, 6: 3, 7: 2 }

describe('generatePuzzle', () => {
  for (const level of Object.values(LEVELS).filter((l) => l.width in SEEDS_PER_SIZE)) {
    describe(level.name, () => {
      const results = []
      for (let seed = 1; seed <= SEEDS_PER_SIZE[level.width]; seed++) {
        results.push(generatePuzzle({ level: level.name, seed }))
      }

      it('uses the level settings', () => {
        for (const { puzzle } of results) {
          expect(puzzle.width).toBe(level.width)
          expect(puzzle.height).toBe(level.height)
          expect(puzzle.shape).toBe(level.shape)
          expect(puzzle.mods).toEqual(level.mods)
        }
      })

      it("respects the puzzle's target: min tokens and max givens", () => {
        for (const { puzzle, stats } of results) {
          expect(puzzle.solution.length).toBeGreaterThanOrEqual(stats.target.minTokens)
          expect(Object.keys(puzzle.givens).length).toBeLessThanOrEqual(stats.target.maxGivens)
        }
      })

      it('ends on a win, in the target direction if the shape has directions', () => {
        const lineSet = getLines(level.width, level.height, level.shape)
        for (const { puzzle, stats } of results) {
          const { col, row } = fromLabel(puzzle.solution.at(-1))
          const directions = winDirections(lineSet, puzzle.columns, col, row)
          // 'any': shapes without a direction, like the 2×2 square
          if (stats.target.direction === 'any') expect(directions.size).toBeGreaterThan(0)
          else expect(directions.has(stats.target.direction)).toBe(true)
        }
      })

      it('only keeps games under the cut-off', () => {
        for (const { stats } of results) {
          expect(stats.ordersBefore).toBeLessThanOrEqual(maxOrdersFor(stats.target.maxGivens))
        }
      })

      it('has exactly one answer, and it is the stored solution', () => {
        for (const { puzzle } of results) {
          expect(isUnique(puzzle)).toBe(true)
          expect(findSolution(puzzle)).toEqual(puzzle.solution)
        }
      })

      it('every given matches the real game', () => {
        for (const { puzzle } of results) {
          for (const [label, turn] of Object.entries(puzzle.givens)) {
            expect(puzzle.solution.indexOf(label) + 1).toBe(turn)
          }
        }
      })

      it('every given is needed: removing any one breaks uniqueness', () => {
        for (const { puzzle } of results) {
          for (const label of Object.keys(puzzle.givens)) {
            const { [label]: _removed, ...rest } = puzzle.givens
            expect(countSolutions({ ...puzzle, givens: rest }, { cap: 2 })).toBe(2)
          }
        }
      })

      it('reports stats that match the puzzle', () => {
        for (const { puzzle, stats } of results) {
          expect(stats.tokens).toBe(puzzle.solution.length)
          expect(stats.givens).toBe(Object.keys(puzzle.givens).length)
          expect(stats.ordersBefore).toBe(countSolutions({ ...puzzle, givens: {} }))
          expect(stats.attempts).toBeGreaterThanOrEqual(1)
        }
      })
    })
  }

  it('uses the fewest givens possible', () => {
    // Without that step this game got 9 givens (see fewestGivens.test.js)
    const { puzzle, stats } = generatePuzzle({ level: { ...LEVELS['normal-5x5'], maxGivens: Infinity }, seed: 2 })
    expect(Object.keys(puzzle.givens)).toHaveLength(7)
    expect(stats.givens).toBe(7)
  })

  it('makes the same puzzle for the same seed', () => {
    expect(generatePuzzle({ level: 'normal-4x4', seed: 77 })).toEqual(generatePuzzle({ level: 'normal-4x4', seed: 77 }))
  })

  it('makes different puzzles for different seeds', () => {
    const a = generatePuzzle({ level: 'normal-4x4', seed: 1 }).puzzle
    const b = generatePuzzle({ level: 'normal-4x4', seed: 2 }).puzzle
    expect(a.columns).not.toEqual(b.columns)
  })

  it('throws for an unknown level', () => {
    expect(() => generatePuzzle({ level: 'impossible', seed: 1 })).toThrow(/level/)
  })
})

describe('chooseTarget', () => {
  it('picks extra tokens in range, matching extra givens, and a direction', () => {
    const level = makeLevel('normal', 8) // up to 8 extra tokens
    const random = createRandom(1)
    const seen = { extra: new Set(), direction: new Set() }
    for (let i = 0; i < 300; i++) {
      const target = chooseTarget(level, random)
      expect(target.extraTokens).toBeGreaterThanOrEqual(0)
      expect(target.extraTokens).toBeLessThanOrEqual(level.maxExtraTokens)
      expect(target.minTokens).toBe(level.minTokens + target.extraTokens)
      expect(target.maxGivens).toBe(level.maxGivens + extraGivensFor(target.extraTokens, 8, 8))
      seen.extra.add(target.extraTokens)
      seen.direction.add(target.direction)
    }
    expect([...seen.extra].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect([...seen.direction].sort()).toEqual(['D', 'H', 'V'])
  })

  it('gives no extras and any direction to a level without those fields', () => {
    const level = { name: 'plain', width: 5, height: 5, minTokens: 13, maxGivens: 3 }
    expect(chooseTarget(level, createRandom(1))).toEqual({ direction: 'any', extraTokens: 0, minTokens: 13, maxGivens: 3 })
  })

  it('stats report the target the puzzle was made for', () => {
    const { stats } = generatePuzzle({ level: 'normal-5x5', seed: 4 })
    expect(stats.target).toEqual(chooseTarget(LEVELS['normal-5x5'], createRandom(4)))
  })
})

describe('unlucky seeds', () => {
  // These need 2225 to 4172 games, the most in 6,000 seeds per level.
  for (const [level, seed] of [['normal-5x5', 101], ['expert-5x5', 496], ['expert-5x5', 1998]]) {
    it(`${level} seed ${seed} still gets a puzzle`, () => {
      const { puzzle } = generatePuzzle({ level, seed })
      expect(isUnique(puzzle)).toBe(true)
    })
  }
})

describe('cut-off', () => {
  it('each given still allowed multiplies the limit by the same factor', () => {
    const factor = maxOrdersFor(1) / maxOrdersFor(0)
    expect(factor).toBeGreaterThan(10)
    for (const givens of [2, 7, 16, 30]) expect(maxOrdersFor(givens) / maxOrdersFor(givens - 1)).toBeCloseTo(factor, 6)
  })

  it('allows for the one spare given that the cleanup may remove', () => {
    expect(maxOrdersFor(0)).toBeCloseTo(maxOrdersFor(1) / maxOrdersFor(0), 6)
  })

  it('findGivens gives up on a game with far too many orders, but not when the limit is generous', () => {
    const { puzzle } = generatePuzzle({ level: 'normal-5x5', seed: 1 })
    const base = { ...puzzle, givens: {} }
    expect(findGivens(base, puzzle.solution, 0)).toBeNull()
    expect(findGivens(base, puzzle.solution, Infinity)).not.toBeNull()
  })

  it('skips games with too many orders before choosing givens', () => {
    // maxGivens 1 -> cut-off at about 10^2 orders: most 5x5 games start far above that
    const level = { name: 'tiny-limit', width: 5, height: 5, shape: 'line4', mods: [], minTokens: 13, maxGivens: 1 }
    const { stats } = generatePuzzle({ level, seed: 1, maxAttempts: 20000 })
    expect(stats.rejected.tooManyOrders).toBeGreaterThan(0)
    expect(stats.ordersBefore).toBeLessThanOrEqual(maxOrdersFor(1))
  })
})

describe('generatePuzzle with a level object', () => {
  it('gives the same puzzle as the level name', () => {
    expect(generatePuzzle({ level: LEVELS['normal-4x4'], seed: 5 })).toEqual(generatePuzzle({ level: 'normal-4x4', seed: 5 }))
  })

  it('works with a search level (hill-climbing)', () => {
    const level = { name: 'test-climb-6x6', width: 6, height: 6, shape: 'line4', mods: ['hard'], minTokens: 18, maxGivens: 6, search: { method: 'bestFirst', candidates: 1, check: 1, climbSteps: 50 } }
    const { puzzle, stats } = generatePuzzle({ level, seed: 3 })
    expect(stats.tokens).toBeGreaterThanOrEqual(18)
    expect(Object.keys(puzzle.givens).length).toBeLessThanOrEqual(6)
    expect(isUnique(puzzle)).toBe(true)
    expect(findSolution(puzzle)).toEqual(puzzle.solution)
    expect(generatePuzzle({ level, seed: 3 })).toEqual({ puzzle, stats }) // still reproducible
  })

  it('works for a board size that has no pack', () => {
    const level = { name: 'test-6x6', width: 6, height: 6, shape: 'line4', mods: [], minTokens: 14, maxGivens: 6 }
    const { puzzle } = generatePuzzle({ level, seed: 1 })
    expect(puzzle.width).toBe(6)
    expect(isUnique(puzzle)).toBe(true)
  })
})

describe('firstGivens', () => {
  const board = { width: 6, height: 6, shape: 'line4', mods: ['hard'] }
  const random = createRandom(5)
  const { columns, order } = growToTarget({ ...board, minTokens: 24, direction: 'any' }, random)
  const base = { ...board, columns, givens: {} }

  it('chooses nothing on small boards: those are counted exactly', () => {
    expect(firstGivens(base, order, random)).toEqual({ givens: {} })
  })

  it('on big boards, gives a few tokens their real turn, and findGivens finishes the job', () => {
    const { givens, orders } = firstGivens(base, order, random, { fromPositions: 0 })
    expect(Object.keys(givens).length).toBeGreaterThan(0)
    for (const [label, turn] of Object.entries(givens)) expect(order[turn - 1]).toBe(label)
    expect(Math.abs(Math.log10(orders / countSolutions(base)))).toBeLessThan(0.5)

    const all = findGivens(base, order, Infinity, undefined, givens)
    expect(isUnique({ ...base, givens: all })).toBe(true)
  })

  it('makes valid 9x9 puzzles with it', () => {
    const { puzzle, stats } = generatePuzzle({ level: makeLevel('expert', 9), seed: 3 })
    expect(isUnique(puzzle)).toBe(true)
    expect(findSolution(puzzle)).toEqual(puzzle.solution)
    expect(stats.givens).toBeLessThanOrEqual(stats.target.maxGivens)
  })
})
