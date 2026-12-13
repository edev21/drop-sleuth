import { describe, expect, it } from 'vitest'
import samples from '../puzzles/samples.json'
import { growToTarget } from './gameSources.js'
import { createRandom } from './random.js'
import { playGame } from './simulator.js'
import {
  countSolutions,
  findSolution,
  isUnique,
  makeMapMemo,
  makeMemo,
  MAX_POSITIONS,
  positionCountOf,
  solverStats,
  turnCounts,
} from './solver.js'

const byId = Object.fromEntries(samples.map((p) => [p.id, p]))

describe('every sample puzzle', () => {
  for (const puzzle of samples) {
    it(`${puzzle.id} has exactly one answer, matching its stored solution`, () => {
      expect(countSolutions(puzzle)).toBe(1)
      expect(isUnique(puzzle)).toBe(true)
      expect(findSolution(puzzle)).toEqual(puzzle.solution)
    })
  }
})

// First found by separate Python scripts during planning, so two implementations agree on them.
describe('counts found during planning', () => {
  const noGivens = (p) => ({ ...p, givens: {} })
  const normal = (p) => ({ ...p, mods: [] })

  it('line3-1: 78 orders without its given', () => {
    expect(countSolutions(noGivens(byId['line3-1']))).toBe(78)
  })

  it('line3-2: 2 orders under Normal rules (1 under Hard)', () => {
    expect(countSolutions(normal(byId['line3-2']))).toBe(2)
  })

  it('line3-3: 17 orders under Normal rules (1 under Hard)', () => {
    expect(countSolutions(normal(byId['line3-3']))).toBe(17)
  })

  it('line3-4: 730 orders without its givens', () => {
    expect(countSolutions(noGivens(byId['line3-4']))).toBe(730)
  })

  it('square-1: 68 orders without its given', () => {
    expect(countSolutions(noGivens(byId['square-1']))).toBe(68)
  })

  it('square-2: 1144 orders without its givens', () => {
    expect(countSolutions(noGivens(byId['square-2']))).toBe(1144)
  })

  it('square-3: 5 orders under Normal rules (1 under Hard)', () => {
    expect(countSolutions(normal(byId['square-3']))).toBe(5)
  })

  it('square-4: 9 orders under Normal rules (1 under Hard)', () => {
    expect(countSolutions(normal(byId['square-4']))).toBe(9)
  })
})

describe('cap', () => {
  it('stops counting at the cap', () => {
    expect(countSolutions({ ...byId['line3-4'], givens: {} }, { cap: 2 })).toBe(2)
  })

  it('isUnique is false when there are several answers', () => {
    expect(isUnique({ ...byId['line3-1'], givens: {} })).toBe(false)
  })
})

describe('impossible boards', () => {
  const base = { id: 'x', width: 3, height: 3, shape: 'line3', mods: [], givens: {} }

  it('has 0 orders when the board has no winning line', () => {
    const p = { ...base, columns: ['RB', 'BR', ''] }
    expect(countSolutions(p)).toBe(0)
    expect(isUnique(p)).toBe(false)
    expect(findSolution(p)).toBeNull()
  })

  it('has 0 orders when a line already existed before the final move', () => {
    // Red's line A1-A2-A3 must be finished on turn 5, before Blue's final move
    const p = { ...base, columns: ['RRR', 'BBB', ''] }
    expect(countSolutions(p)).toBe(0)
  })

  it('has 0 orders when a given contradicts everything else', () => {
    // line3-1 with A1 forced to turn 3 instead of turn 1
    expect(countSolutions({ ...byId['line3-1'], givens: { A3: 4, A1: 3 } })).toBe(0)
  })
})

describe('turnCounts (forward-backward)', () => {
  // The slow but obvious way: pin the token to that turn and count again. Impossible pins (wrong
  // colour, turn already taken) are 0; parsePuzzle would reject them.
  const pinnedCount = (puzzle, label, turn) => {
    const { col, row } = { col: label.charCodeAt(0) - 65, row: Number(label.slice(1)) - 1 }
    const isRed = puzzle.columns[col][row] === 'R'
    if (isRed !== (turn % 2 === 1)) return 0
    const takenBy = Object.entries(puzzle.givens).find(([other, t]) => t === turn && other !== label)
    if (takenBy) return 0
    if (label in puzzle.givens && puzzle.givens[label] !== turn) return 0 // already pinned elsewhere
    return countSolutions({ ...puzzle, givens: { ...puzzle.givens, [label]: turn } })
  }

  it('matches "pin the token to that turn and count" for every token and turn', () => {
    for (const id of ['line3-1', 'line3-4', 'square-2']) {
      const puzzle = { ...byId[id], givens: {} } // without givens there are many orders
      const { total, counts } = turnCounts(puzzle)
      expect(total).toBe(countSolutions(puzzle))
      for (const label of puzzle.solution) {
        for (let turn = 1; turn <= puzzle.solution.length; turn++) {
          expect(counts[label][turn], `${id} ${label} turn ${turn}`).toBe(pinnedCount(puzzle, label, turn))
        }
      }
    }
  })

  it('respects givens and mods', () => {
    const puzzle = { ...byId['line3-4'], givens: { [byId['line3-4'].solution[4]]: 5 } }
    const { counts } = turnCounts(puzzle)
    for (const label of puzzle.solution) {
      expect(counts[label][3]).toBe(pinnedCount(puzzle, label, 3))
    }
    const hard = { ...byId['line3-3'], givens: {}, mods: ['hard'] }
    const { counts: hardCounts } = turnCounts(hard)
    for (const label of hard.solution) expect(hardCounts[label][1]).toBe(pinnedCount(hard, label, 1))
  })

  it('each token sits at exactly one turn in every order, so its counts add up to the total', () => {
    const puzzle = { ...byId['line3-4'], givens: {} }
    const total = countSolutions(puzzle) // 730
    for (const perTurn of Object.values(turnCounts(puzzle).counts)) {
      expect(perTurn.reduce((a, b) => a + b, 0)).toBe(total)
    }
  })

  it('with maxOrders: null above the limit, the exact same counts at or below it', () => {
    for (const mods of [[], ['hard']]) {
      const puzzle = { ...byId['line3-3'], givens: {}, mods }
      const total = countSolutions(puzzle)
      expect(total).toBeGreaterThan(1)
      expect(turnCounts(puzzle, { maxOrders: total - 1 })).toBeNull()
      expect(turnCounts(puzzle, { maxOrders: total })).toEqual(turnCounts(puzzle))
    }
  })

  it('maxOrders also works above 2^53, where adding 1 to a number changes nothing', () => {
    const settings = { width: 8, height: 8, shape: 'line4', mods: [], minTokens: 42, direction: 'any' }
    const { columns } = growToTarget(settings, createRandom(1))
    const puzzle = { width: 8, height: 8, shape: 'line4', mods: [], columns, givens: {} }
    const total = countSolutions(puzzle)
    const limit = 2 ** 54
    expect(total).toBeGreaterThan(limit)
    expect(turnCounts(puzzle, { maxOrders: limit })).toBeNull()
  })

  it('a puzzle with one answer has a single non-zero turn per token: the real one', () => {
    const puzzle = byId['line3-1']
    const { total, counts } = turnCounts(puzzle)
    expect(total).toBe(1)
    puzzle.solution.forEach((label, i) => {
      expect(counts[label][i + 1]).toBe(1)
      expect(counts[label].filter((c) => c > 0)).toHaveLength(1)
    })
  })

  it('is all zeros for an impossible puzzle', () => {
    const { total, counts } = turnCounts({ ...byId['line3-1'], givens: { A3: 4, A1: 3 } })
    expect(total).toBe(0)
    expect(Object.values(counts).flat().every((c) => c === 0)).toBe(true)
  })
})

describe('solverStats', () => {
  // Pinned from the first, simpler solver. If two positions ever shared a memo entry, or one were
  // split in two, these numbers would change.
  const expected = {
    'line3-1': [78, 62, 24],
    'line3-2': [1, 17, 17],
    'line3-3': [13, 96, 39],
    'line3-4': [730, 157, 19],
    'square-1': [68, 75, 27],
    'square-2': [1144, 172, 52],
    'square-3': [1, 23, 23],
    'square-4': [27, 76, 40],
  }
  for (const [id, [orders, positions, positionsWithGivens]] of Object.entries(expected)) {
    it(`${id}: ${orders} orders over ${positions} positions without givens`, () => {
      expect(solverStats({ ...byId[id], givens: {} })).toEqual({ orders, positions })
      expect(solverStats(byId[id])).toEqual({ orders: 1, positions: positionsWithGivens })
    })
  }
})

describe('Expert rules (hard + block) against brute force', () => {
  // Deliberately shares no code with the engine. board[col] = colours from the bottom up.
  const SIZE = 4
  const LINE = 3
  const makesLine = (board, col, color) => {
    const row = board[col].length
    const run = (dc, dr) => {
      let n = 0
      while (board[col + (n + 1) * dc]?.[row + (n + 1) * dr] === color) n++
      return n
    }
    return [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dc, dr]) => 1 + run(dc, dr) + run(-dc, -dr) >= LINE)
  }
  const bruteForce = (final) => {
    const total = final.join('').length
    const board = final.map(() => [])
    const countFrom = (turn) => {
      const [me, opponent] = turn % 2 === 1 ? ['R', 'B'] : ['B', 'R']
      const open = [0, 1, 2, 3].filter((col) => board[col].length < SIZE)
      const wins = open.filter((col) => makesLine(board, col, me))
      if (wins.length > 0 !== (turn === total)) return 0 // someone missed a win, or the end is not a win
      const threats = open.filter((col) => makesLine(board, col, opponent))
      const choices = wins.length > 0 ? wins : threats.length > 0 ? threats : open
      let count = 0
      for (const col of choices) {
        if (final[col][board[col].length] !== me) continue
        if (turn === total) {
          count++
          continue
        }
        board[col].push(me)
        count += countFrom(turn + 1)
        board[col].pop()
      }
      return count
    }
    return countFrom(1)
  }

  it('counts the same orders on 200 real games, and the rule does change some counts', () => {
    const random = createRandom(1)
    const settings = { width: SIZE, height: SIZE, shape: 'line3', givens: {} }
    let checked = 0
    let changedByBlocking = 0
    while (checked < 200) {
      const game = playGame({ ...settings, mods: ['hard', 'block'], random })
      if (!game) continue
      const count = countSolutions({ ...settings, columns: game.columns, mods: ['hard', 'block'] })
      expect(count, game.columns.join(' ')).toBe(bruteForce(game.columns))
      if (count < countSolutions({ ...settings, columns: game.columns, mods: ['hard'] })) changedByBlocking++
      checked++
    }
    expect(changedByBlocking).toBeGreaterThan(0)
  })
})

describe.each([
  ['makeMemo', makeMemo],
  ['makeMapMemo', makeMapMemo],
])('%s', (_, make) => {
  it('remembers counts and the order positions were added', () => {
    const memo = make(10_000)
    expect(memo.get(7)).toBe(-1) // not counted yet
    expect(memo.numberOf(7)).toBe(0)

    // 3000 positions: enough to outgrow the first lists twice
    for (let i = 1; i <= 3000; i++) memo.add(9999 - i * 3, i % 5)
    expect(memo.size).toBe(3000)
    for (let i = 1; i <= 3000; i++) {
      const key = 9999 - i * 3
      expect([memo.get(key), memo.numberOf(key), memo.keyAt(i), memo.countAt(i)]).toEqual([i % 5, i, key, i % 5])
    }
    expect(memo.get(9999)).toBe(-1) // still unknown
  })
})

describe('boards too big for the normal memo', () => {
  // 12×12, 660 million possible positions
  const order = (
    'D1 J1 I1 K1 D2 D3 I2 I3 I4 B1 H1 J2 J3 E1 F1 D4 J4 A1 A2 G1 B2 D5 C1 F2 F3 B3 D6 J5 B4 J6 L1 E2 B5 H2 A3 L2 ' +
    'I5 B6 J7 J8 F4 J9 F5 F6 A4 B7 H3 B8 B9 B10 B11 D7 F7 B12 J10 J11 I6 A5 F8 F9 F10 J12 D8 I7 D9 I8 L3 A6 F11 I9 D10 I10'
  ).split(' ')
  const given = 'C1 I4 I7 D6 L2 D3 D7 A2 K1 I5 I6 H3 A6 B3 L1 G1 E1 A3 B7 B6 F7 L3 J6 D8 D4 F1 B1 B2 J10 I1 A5 F11 D5 E2'.split(' ')
  const givensFor = (labels) => Object.fromEntries(labels.map((label) => [label, order.indexOf(label) + 1]))
  const puzzle = {
    id: 'big-12x12',
    width: 12,
    height: 12,
    shape: 'line4',
    mods: [],
    columns: ['BRRRBB', 'BRBRRBBBRBRB', 'R', 'RRBBBRBRRR', 'BB', 'RBRRRBRRBRR', 'B', 'RBR', 'RRBRRRBBBB', 'BBRRBBRBBRBB', 'B', 'RBR'],
    givens: givensFor(given),
  }

  it('are solved with a Map', () => {
    expect(positionCountOf(puzzle.columns)).toBeGreaterThan(MAX_POSITIONS)
    expect(isUnique(puzzle)).toBe(true)
    expect(findSolution(puzzle)).toEqual(order)
    // E2 was chosen last, so it is needed
    expect(isUnique({ ...puzzle, givens: givensFor(given.slice(0, -1)) })).toBe(false)
  })

  it('makeMemo refuses them instead of eating all memory', () => {
    expect(() => makeMemo(MAX_POSITIONS + 1)).toThrow(RangeError)
  })

  it('makeMapMemo gives up after too many positions', () => {
    const memo = makeMapMemo(10_000, 3)
    for (const key of [10, 20, 30]) memo.add(key, 1)
    expect(() => memo.add(40, 1)).toThrow(RangeError)
  })

  it('makeMapMemo refuses boards where two positions could get the same key', () => {
    expect(() => makeMapMemo(Number.MAX_SAFE_INTEGER)).not.toThrow()
    expect(() => makeMapMemo(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError)
  })
})

describe('positionCountOf', () => {
  it('multiplies (tokens + 1) over the columns', () => {
    expect(positionCountOf(['RRB', '', 'BR'])).toBe(4 * 1 * 3)
  })
})
