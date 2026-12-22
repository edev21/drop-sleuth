import { describe, expect, it } from 'vitest'
import samples from '../puzzles/samples.json'
import {
  checkAnswer,
  isTurnForToken,
  lowerTokens,
  pickHint,
  ruleBreaks,
  setEntry,
  stepsFrom,
  toggleNote,
  tokensOf,
  winningCells,
  withoutLabel,
} from './answers.js'

const puzzle = samples.find((p) => p.id === 'line3-1') // columns RBB, B, BRBR, RRR; given A3 = 4

describe('tokensOf', () => {
  it('lists every token with its label, colour and given turn', () => {
    const tokens = tokensOf(puzzle)
    expect(tokens).toHaveLength(11)
    expect(tokens.find((t) => t.label === 'A1')).toEqual({ label: 'A1', col: 0, row: 0, color: 'R', given: null })
    expect(tokens.find((t) => t.label === 'A3')).toMatchObject({ color: 'B', given: 4 })
  })
})

describe('isTurnForToken', () => {
  it('allows odd turns for Red and even turns for Blue', () => {
    expect(isTurnForToken('R', 3)).toBe(true)
    expect(isTurnForToken('R', 4)).toBe(false)
    expect(isTurnForToken('B', 4)).toBe(true)
  })
})

describe('setEntry', () => {
  it('gives a turn to a token without changing the original object', () => {
    const before = {}
    const after = setEntry(before, 'A1', 1)
    expect(after).toEqual({ A1: 1 })
    expect(before).toEqual({})
  })

  it('lets two tokens have the same turn (the other token keeps it)', () => {
    expect(setEntry({ A1: 1 }, 'D1', 1)).toEqual({ A1: 1, D1: 1 })
  })

  it("replaces the token's previous turn", () => {
    expect(setEntry({ A1: 1 }, 'A1', 3)).toEqual({ A1: 3 })
  })

  it('clears the turn when the same turn is set again', () => {
    expect(setEntry({ A1: 1, D1: 3 }, 'A1', 1)).toEqual({ D1: 3 })
  })
})

describe('toggleNote', () => {
  it('adds notes in sorted order', () => {
    let notes = toggleNote({}, 'A1', 5)
    notes = toggleNote(notes, 'A1', 1)
    notes = toggleNote(notes, 'A1', 3)
    expect(notes).toEqual({ A1: [1, 3, 5] })
  })

  it('removes a note that is already there, and drops empty lists', () => {
    expect(toggleNote({ A1: [1, 3] }, 'A1', 3)).toEqual({ A1: [1] })
    expect(toggleNote({ A1: [1] }, 'A1', 1)).toEqual({})
  })

  it('does not change the original object', () => {
    const before = { A1: [1] }
    toggleNote(before, 'A1', 3)
    expect(before).toEqual({ A1: [1] })
  })
})

describe('pickHint', () => {
  // line3-1 solution: A1 A2 D1 A3 D2 C1 C2 C3 C4 B1 D3 (A3 is given)

  it('reveals the selected token if it is not already right', () => {
    expect(pickHint(puzzle, {}, {}, 'C2')).toEqual({ label: 'C2', turn: 7 })
  })

  // random: () => 0 picks the first candidate (in solution order), () => 0.99 the last
  const first = () => 0
  const last = () => 0.99

  it('reveals a random token not yet right when nothing useful is selected', () => {
    expect(pickHint(puzzle, {}, {}, null, first)).toEqual({ label: 'A1', turn: 1 })
    expect(pickHint(puzzle, {}, {}, null, last)).toEqual({ label: 'D3', turn: 11 })
    // A1 is right, A2 is wrong -> A2 is the first candidate
    expect(pickHint(puzzle, { A1: 1, A2: 6 }, {}, null, first)).toEqual({ label: 'A2', turn: 2 })
  })

  it('picks among every token not yet right', () => {
    const picked = new Set()
    for (let i = 0; i < 10; i++) picked.add(pickHint(puzzle, {}, {}, null, () => i / 10).label)
    // 10 candidates (11 tokens minus the given A3), each picked once
    expect(picked).toEqual(new Set(puzzle.solution.filter((label) => label !== 'A3')))
  })

  it('skips givens, already revealed tokens, and a selected token that is already right', () => {
    expect(pickHint(puzzle, { A1: 1 }, { A2: 2 }, 'A1', first)).toEqual({ label: 'D1', turn: 3 })
    expect(pickHint(puzzle, {}, {}, 'A3', first)).toEqual({ label: 'A1', turn: 1 }) // A3 is a given
    expect(pickHint(puzzle, {}, { D3: 11 }, null, last)).toEqual({ label: 'B1', turn: 10 })
  })

  it('returns null when every token is already right', () => {
    const allRight = Object.fromEntries(puzzle.solution.map((label, i) => [label, i + 1]))
    expect(pickHint(puzzle, allRight, {}, null)).toBeNull()
  })
})

describe('ruleBreaks', () => {
  // line3-1: columns A = RBB, B = B, C = BRBR, D = RRR; A3 is given turn 4
  const tokens = tokensOf(puzzle)

  it('marks nothing on a board that follows the rules', () => {
    expect(ruleBreaks(tokens, {})).toEqual(new Set())
    expect(ruleBreaks(tokens, { A1: 1, A2: 2, C1: 3 })).toEqual(new Set())
  })

  it('marks a token under a lower number in its column, also with a gap between them', () => {
    expect(ruleBreaks(tokens, { C1: 5, C2: 2 })).toEqual(new Set(['C1', 'C2']))
    expect(ruleBreaks(tokens, { C1: 7, C3: 3 })).toEqual(new Set(['C1', 'C3'])) // C2 empty
  })

  it('never marks a given, only the token in conflict with it', () => {
    expect(ruleBreaks(tokens, { A1: 5 })).toEqual(new Set(['A1'])) // under the given A3 = 4
  })

  it('marks two tokens with the same turn, in any column', () => {
    expect(ruleBreaks(tokens, { B1: 6, D1: 6 })).toEqual(new Set(['B1', 'D1']))
  })

  it('compares order only within a column', () => {
    expect(ruleBreaks(tokens, { C1: 9, D3: 2 })).toEqual(new Set())
  })
})

describe('withoutLabel', () => {
  it('removes one key and leaves the original alone', () => {
    const before = { A1: 1, B2: 4 }
    expect(withoutLabel(before, 'A1')).toEqual({ B2: 4 })
    expect(withoutLabel(before, 'C3')).toEqual({ A1: 1, B2: 4 })
    expect(before).toEqual({ A1: 1, B2: 4 })
  })
})

describe('checkAnswer', () => {
  const solutionEntries = Object.fromEntries(puzzle.solution.map((label, i) => [label, i + 1]))
  delete solutionEntries.A3 // the given is not an entry

  it('reports solved when every token has its correct turn', () => {
    expect(checkAnswer(puzzle, solutionEntries)).toEqual({ filled: 11, total: 11, wrong: [], solved: true })
  })

  it('counts filled tokens including givens, and is not solved while incomplete', () => {
    const result = checkAnswer(puzzle, { A1: 1 })
    expect(result.filled).toBe(2) // A1 + the given A3
    expect(result.solved).toBe(false)
    expect(result.wrong).toEqual([])
  })

  it('lists tokens with a wrong turn', () => {
    const entries = { ...solutionEntries, A1: 3, D1: 1 } // swapped
    const result = checkAnswer(puzzle, entries)
    expect(result.wrong.sort()).toEqual(['A1', 'D1'])
    expect(result.solved).toBe(false)
  })
})

describe('winningCells', () => {
  it('finds the line the last token completed', () => {
    // A vertical line of blue in column D, finished by D4. The three reds are not a line.
    const puzzle = { width: 4, height: 4, shape: 'line3', columns: ['RR', 'R', '', 'RBBB'], solution: ['A1', 'D4'] }
    expect(winningCells(puzzle)).toEqual(new Set(['D2', 'D3', 'D4']))
  })

  it('finds both lines when the last token completed two', () => {
    // A3 completes column A and row 3 at the same time
    const puzzle = { width: 4, height: 4, shape: 'line3', columns: ['RRR', 'BBR', 'BBR', ''], solution: ['B1', 'A3'] }
    expect(winningCells(puzzle)).toEqual(new Set(['A1', 'A2', 'A3', 'B3', 'C3']))
  })
})

describe('stepsFrom', () => {
  it('counts the steps from one cell, a diagonal step as one', () => {
    expect(stepsFrom('A3', ['A1', 'A2', 'A3', 'B3', 'C3'])).toEqual(
      new Map([
        ['A1', 2],
        ['A2', 1],
        ['A3', 0],
        ['B3', 1],
        ['C3', 2],
      ]),
    )
    expect(stepsFrom('B2', ['A1', 'B2', 'D4'])).toEqual(
      new Map([
        ['A1', 1],
        ['B2', 0],
        ['D4', 2],
      ]),
    )
  })
})

describe('lowerTokens', () => {
  // line3-1: A3 is given, turn 4
  const tokens = tokensOf(puzzle)

  it('finds every token with a lower number, pen or given, in both colours', () => {
    const entries = { A1: 1, A2: 2, D2: 5, C1: 6 }
    expect(lowerTokens(tokens, entries, 'D2')).toEqual(new Set(['A1', 'A2', 'A3']))
  })

  it('works from a given too', () => {
    expect(lowerTokens(tokens, { A1: 1, D2: 5 }, 'A3')).toEqual(new Set(['A1']))
  })

  it('leaves out another token with the same number', () => {
    expect(lowerTokens(tokens, { A1: 3, D1: 3 }, 'D1')).toEqual(new Set())
  })

  it('is empty when the token has no number, or nothing is selected', () => {
    expect(lowerTokens(tokens, { A1: 1 }, 'D2')).toEqual(new Set())
    expect(lowerTokens(tokens, { A1: 1 }, null)).toEqual(new Set())
  })
})
