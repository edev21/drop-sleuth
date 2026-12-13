import { describe, expect, it } from 'vitest'
import { closestWrongOrder, fewestGivens } from './fewestGivens.js'
import { findGivens, generatePuzzle } from './generator.js'
import { makeLevel } from './levels.js'
import { findSolution, isUnique, turnCounts } from './solver.js'

/** A finished game for this level, with no limit on givens: { base, order }. */
function gameFor(mode, size, seed) {
  const { puzzle } = generatePuzzle({ level: { ...makeLevel(mode, size), maxGivens: Infinity }, seed })
  return { base: { ...puzzle, givens: {} }, order: puzzle.solution }
}

const turnsOf = (order) => Object.fromEntries(order.map((label, i) => [label, i + 1]))

/** Every way to pick `size` of the labels. */
function* picks(labels, size, from = 0) {
  if (size === 0) yield []
  else for (let i = from; i <= labels.length - size; i++) for (const rest of picks(labels, size - 1, i + 1)) yield [labels[i], ...rest]
}

/** The slow, simple way: try every set of 0 givens, then 1, then 2... */
function fewestByTrying(base, order) {
  const turns = turnsOf(order)
  for (let size = 0; ; size++) {
    for (const labels of picks(order, size)) {
      if (isUnique({ ...base, givens: Object.fromEntries(labels.map((l) => [l, turns[l]])) })) return size
    }
  }
}

describe('closestWrongOrder', () => {
  it('gives tokens that can really be at another turn, or null when there is one answer', () => {
    for (const mode of ['normal', 'hard', 'expert']) {
      const { base, order } = gameFor(mode, 5, 1)
      const turns = turnsOf(order)
      const { total, counts } = turnCounts(base)
      const wrong = closestWrongOrder(base, turns)
      expect(wrong.length).toBeGreaterThanOrEqual(2) // one token alone can't move: its turn belongs to another
      for (const label of wrong) expect(counts[label][turns[label]]).toBeLessThan(total)
      expect(closestWrongOrder({ ...base, givens: turns }, turns)).toBe(null)
    }
  })

  it('giving one of its tokens rules that order out', () => {
    const { base, order } = gameFor('normal', 5, 2)
    const turns = turnsOf(order)
    const [first] = closestWrongOrder(base, turns)
    expect(closestWrongOrder({ ...base, givens: { [first]: turns[first] } }, turns)).not.toContain(first)
  })
})

describe('fewestGivens', () => {
  it('finds as few givens as trying every set', () => {
    for (const mode of ['normal', 'hard', 'expert']) {
      for (let seed = 1; seed <= 8; seed++) {
        const { base, order } = gameFor(mode, 4, seed)
        const givens = fewestGivens(base, order, findGivens(base, order, Infinity))
        expect(Object.keys(givens)).toHaveLength(fewestByTrying(base, order))
        expect(findSolution({ ...base, givens })).toEqual(order)
        expect(isUnique({ ...base, givens })).toBe(true)
      }
    }
  })

  it('beats the greedy choice where that is not the best', () => {
    // OR-Tools proved that 7 is the minimum here
    const { base, order } = gameFor('normal', 5, 2)
    const greedy = findGivens(base, order, Infinity)
    expect(Object.keys(greedy)).toHaveLength(9)
    const givens = fewestGivens(base, order, greedy)
    expect(Object.keys(givens)).toHaveLength(7)
    expect(isUnique({ ...base, givens })).toBe(true)
  })

  it('keeps the givens it got when there is nothing better, or no work left', () => {
    const { base, order } = gameFor('normal', 5, 2)
    const greedy = findGivens(base, order, Infinity)
    const fewest = fewestGivens(base, order, greedy)
    expect(fewestGivens(base, order, fewest)).toBe(fewest)
    expect(fewestGivens(base, order, greedy, { maxSteps: 0 })).toBe(greedy)
    expect(fewestGivens(base, order, {})).toEqual({})
  })
})
