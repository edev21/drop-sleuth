import { describe, expect, it } from 'vitest'
import { getMods } from './rules.js'
import { buildLines, completesLine } from './shapes.js'

/** The ctx a mod gets from the solver, for a position written out as a board. */
const ctxFor = ({ lineSet, columns, heights, color, isLastTurn }) => ({
  width: lineSet.width,
  color,
  isLastTurn,
  canWin: (col, c) => completesLine(lineSet, columns, heights, col, c),
})

describe('getMods', () => {
  it('returns no mods for Normal rules', () => {
    expect(getMods([])).toEqual([])
  })

  it('returns the hard mod by name', () => {
    const [hard] = getMods(['hard'])
    expect(hard.name).toBe('hard')
    expect(typeof hard.checkTurn).toBe('function')
  })

  it('throws for an unknown mod', () => {
    expect(() => getMods(['jetpack'])).toThrow(/mod/)
  })
})

describe('hard mod: players never miss a winning move', () => {
  const [hard] = getMods(['hard'])
  const lineSet = buildLines(4, 4, 'line3')
  // A1 and B1 are Red. Red could win by dropping into C (empty on the final board).
  const columns = ['R', 'R', '', 'B']
  const base = { lineSet, columns, heights: [1, 1, 0, 0] }

  it('rejects a turn where the player to move had a winning drop', () => {
    expect(hard.checkTurn(ctxFor({ ...base, color: 'R', isLastTurn: false }))).toBe(false)
  })

  it('allows the turn when the player to move had no winning drop', () => {
    // It is Blue's turn: Blue has no line to complete
    expect(hard.checkTurn(ctxFor({ ...base, color: 'B', isLastTurn: false }))).toBe(true)
  })

  it('always allows the last turn (that is the winning move itself)', () => {
    expect(hard.checkTurn(ctxFor({ ...base, color: 'R', isLastTurn: true }))).toBe(true)
  })

  it('ignores full columns', () => {
    const full = buildLines(3, 1, 'line3')
    // 3x1 board: A1 and B1 Red, C already full -> no drop possible
    expect(
      hard.checkTurn(ctxFor({ lineSet: full, columns: ['R', 'R', 'B'], heights: [1, 1, 1], color: 'R', isLastTurn: false })),
    ).toBe(true)
  })
})

describe('block mod: players block when the opponent could win next', () => {
  const [block] = getMods(['block'])
  const lineSet = buildLines(4, 4, 'line3')
  // A1 and B1 are Red, so Red threatens C1. D1 is Blue. Blue to move.
  const oneThreat = { lineSet, columns: ['R', 'R', 'B', 'B'], heights: [1, 1, 0, 1], color: 'B', isLastTurn: false }

  it('only allows the blocking column when there is a threat', () => {
    expect([0, 1, 2, 3].filter((col) => block.isLegalMove(ctxFor(oneThreat), col))).toEqual([2])
  })

  it('allows every column when there is no threat', () => {
    const calm = { ...oneThreat, heights: [1, 0, 0, 1] }
    expect([0, 1, 2, 3].filter((col) => block.isLegalMove(ctxFor(calm), col))).toEqual([0, 1, 2, 3])
  })

  it('with two threats, either one may be blocked (the other one then wins)', () => {
    // B1 and C1 are Red: Red threatens both A1 and D1
    const fork = { ...oneThreat, columns: ['B', 'R', 'R', ''], heights: [0, 1, 1, 0] }
    expect([0, 1, 2, 3].filter((col) => block.isLegalMove(ctxFor(fork), col))).toEqual([0, 3])
  })

  it('winning comes before blocking: the last move may go anywhere', () => {
    expect(block.isLegalMove(ctxFor({ ...oneThreat, isLastTurn: true }), 0)).toBe(true)
  })
})
