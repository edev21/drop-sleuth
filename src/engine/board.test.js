import { describe, expect, it } from 'vitest'
import { boardKey, colorOfTurn, fromLabel, logInterleavings, parsePuzzle, toLabel } from './board.js'

const valid = {
  id: 'test',
  width: 3,
  height: 3,
  shape: 'line3',
  mods: [],
  columns: ['RB', 'R', 'B'],
  givens: { A1: 1 },
}

describe('labels', () => {
  it('converts column/row to a label (rows count from the bottom, 1-based)', () => {
    expect(toLabel(0, 0)).toBe('A1')
    expect(toLabel(2, 1)).toBe('C2')
  })

  it('converts a label back to column/row', () => {
    expect(fromLabel('A1')).toEqual({ col: 0, row: 0 })
    expect(fromLabel('C2')).toEqual({ col: 2, row: 1 })
    expect(fromLabel('E12')).toEqual({ col: 4, row: 11 })
  })

  it('round-trips', () => {
    for (let col = 0; col < 6; col++) {
      for (let row = 0; row < 6; row++) {
        expect(fromLabel(toLabel(col, row))).toEqual({ col, row })
      }
    }
  })

  it('rejects bad labels', () => {
    expect(() => fromLabel('a1')).toThrow()
    expect(() => fromLabel('A0')).toThrow()
    expect(() => fromLabel('1A')).toThrow()
    expect(() => fromLabel('')).toThrow()
  })
})

describe('colorOfTurn', () => {
  it('gives Red on odd turns and Blue on even turns', () => {
    expect(colorOfTurn(1)).toBe('R')
    expect(colorOfTurn(2)).toBe('B')
    expect(colorOfTurn(11)).toBe('R')
    expect(colorOfTurn(12)).toBe('B')
  })
})

describe('parsePuzzle', () => {
  it('accepts a valid puzzle and counts its tokens', () => {
    const p = parsePuzzle(valid)
    expect(p.tokenCount).toBe(4)
    expect(p.columns).toEqual(['RB', 'R', 'B'])
    expect(p.givens).toEqual({ A1: 1 })
  })

  it('fills in defaults for mods and givens', () => {
    const p = parsePuzzle({ ...valid, mods: undefined, givens: undefined })
    expect(p.mods).toEqual([])
    expect(p.givens).toEqual({})
  })

  it('rejects a column taller than the board', () => {
    expect(() => parsePuzzle({ ...valid, columns: ['RBRB', 'B', ''] })).toThrow(/taller/)
  })

  it('rejects the wrong number of columns', () => {
    expect(() => parsePuzzle({ ...valid, columns: ['RB', 'RB'] })).toThrow(/columns/)
  })

  it('rejects characters other than R and B', () => {
    expect(() => parsePuzzle({ ...valid, columns: ['RX', 'R', 'B'] })).toThrow(/R or B/)
  })

  it('rejects impossible colour counts (Red must equal Blue or be one more)', () => {
    expect(() => parsePuzzle({ ...valid, columns: ['BB', 'R', 'B'], givens: {} })).toThrow(/Red/)
    expect(() => parsePuzzle({ ...valid, columns: ['RR', 'R', 'B'], givens: {} })).toThrow(/Red/)
  })

  it('rejects an unknown win shape', () => {
    expect(() => parsePuzzle({ ...valid, shape: 'triangle' })).toThrow(/shape/)
  })

  it('rejects a given on a cell with no token', () => {
    expect(() => parsePuzzle({ ...valid, givens: { C2: 2 } })).toThrow(/no token/)
  })

  it('rejects a given whose turn has the wrong colour', () => {
    // A1 is Red, so it can only be on an odd turn
    expect(() => parsePuzzle({ ...valid, givens: { A1: 2 } })).toThrow(/colour/)
  })

  it('rejects a given turn outside 1..tokenCount', () => {
    expect(() => parsePuzzle({ ...valid, givens: { A1: 5 } })).toThrow(/turn/)
    expect(() => parsePuzzle({ ...valid, givens: { A1: 0 } })).toThrow(/turn/)
  })

  it('rejects two givens with the same turn', () => {
    expect(() => parsePuzzle({ ...valid, givens: { A1: 1, B1: 1 } })).toThrow(/same turn/)
  })
})

describe('logInterleavings', () => {
  it('counts the ways to merge column stacks', () => {
    expect(10 ** logInterleavings([5, 5])).toBeCloseTo(252) // 10! / (5! 5!)
    expect(10 ** logInterleavings([9, 1])).toBeCloseTo(10)
    expect(10 ** logInterleavings([2, 1, 1])).toBeCloseTo(12) // 4! / 2!
  })

  it('is 1 way (log 0) for one column or an empty board', () => {
    expect(logInterleavings([4, 0, 0])).toBe(0)
    expect(logInterleavings([0, 0])).toBe(0)
  })
})

describe('boardKey', () => {
  it('is the same for a board and its mirror image', () => {
    expect(boardKey(['RB', 'R', '', 'B'])).toBe(boardKey(['B', '', 'R', 'RB']))
  })

  it('differs for different boards', () => {
    expect(boardKey(['RB', 'R', '', 'B'])).not.toBe(boardKey(['BR', 'R', '', 'B']))
    expect(boardKey(['R', 'B'])).not.toBe(boardKey(['RB', '']))
  })

  it('works for a symmetric board', () => {
    expect(boardKey(['R', 'BB', 'R'])).toBe('R|BB|R')
  })
})
