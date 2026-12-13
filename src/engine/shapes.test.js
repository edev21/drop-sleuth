import { describe, expect, it } from 'vitest'
import { SHAPES, buildLines, completesLine, directionOf, getLines, makeLineCheck, winDirections } from './shapes.js'

describe('buildLines', () => {
  it('finds every place a line of 3 fits on a 4x4 board', () => {
    // horizontal 2x4 + vertical 4x2 + diagonal up 2x2 + diagonal down 2x2
    expect(buildLines(4, 4, 'line3').lines).toHaveLength(24)
  })

  it('finds every place a line of 4 fits on a 4x4 board', () => {
    // 4 rows + 4 columns + 2 diagonals
    expect(buildLines(4, 4, 'line4').lines).toHaveLength(10)
  })

  it('finds every place a 2x2 square fits on a 4x4 board', () => {
    expect(buildLines(4, 4, 'square2x2').lines).toHaveLength(9)
  })

  it('throws for an unknown shape', () => {
    expect(() => buildLines(4, 4, 'triangle')).toThrow()
  })

  // Compare buildLines with the simple "try every cell, keep what fits" version.
  it('finds exactly the same lines as trying every cell', () => {
    for (const shape of Object.keys(SHAPES)) {
      for (const [width, height] of [[1, 1], [3, 3], [4, 4], [5, 5], [7, 6], [8, 8]]) {
        const bruteForce = []
        for (const pattern of SHAPES[shape]) {
          for (let col = 0; col < width; col++) {
            for (let row = 0; row < height; row++) {
              const cells = pattern.map(([dc, dr]) => [col + dc, row + dr])
              if (cells.every(([c, r]) => c >= 0 && c < width && r >= 0 && r < height)) bruteForce.push(cells)
            }
          }
        }
        const key = (cells) => JSON.stringify(cells)
        expect(buildLines(width, height, shape).lines.map(key).sort()).toEqual(bruteForce.map(key).sort())
      }
    }
  })
})

describe('getLines', () => {
  it('returns the same line set as buildLines', () => {
    expect(getLines(5, 5, 'line4')).toEqual(buildLines(5, 5, 'line4'))
  })

  it('builds each board size and shape only once', () => {
    expect(getLines(6, 6, 'line3')).toBe(getLines(6, 6, 'line3'))
    expect(getLines(6, 6, 'line3')).not.toBe(getLines(6, 6, 'line4'))
  })
})

describe('completesLine (line of 3, 4x4 board)', () => {
  const lines = buildLines(4, 4, 'line3')

  it('detects a horizontal line', () => {
    // A1 and B1 are Red, Red drops into C -> lands on C1
    expect(completesLine(lines, ['R', 'R', 'R', ''], [1, 1, 0, 0], 2, 'R')).toBe(true)
  })

  it('detects a vertical line', () => {
    expect(completesLine(lines, ['RRR', '', '', ''], [2, 0, 0, 0], 0, 'R')).toBe(true)
  })

  it('detects a diagonal going up', () => {
    // A1, B2 are Red; Red drops into C -> lands on C3
    expect(completesLine(lines, ['R', 'BR', 'BBR', ''], [1, 2, 2, 0], 2, 'R')).toBe(true)
  })

  it('detects a diagonal going down', () => {
    // A3, B2 are Red; Red drops into C -> lands on C1
    expect(completesLine(lines, ['BBR', 'BR', 'R', ''], [3, 2, 0, 0], 2, 'R')).toBe(true)
  })

  it("does not count the opponent's tokens", () => {
    expect(completesLine(lines, ['R', 'B', 'R', ''], [1, 1, 0, 0], 2, 'R')).toBe(false)
  })

  it('does not count tokens that have not been dropped yet', () => {
    // On the final board A1, B1, C1 are all Red, but B1 is not down yet
    expect(completesLine(lines, ['R', 'R', 'R', ''], [1, 0, 0, 0], 2, 'R')).toBe(false)
  })

  it('returns false for a full column', () => {
    expect(completesLine(lines, ['RBRB', '', '', ''], [4, 0, 0, 0], 0, 'R')).toBe(false)
  })

  it('works for a drop into a column that is empty on the final board', () => {
    // Hard mode asks "could this player have won here?" even in columns nobody used
    expect(completesLine(lines, ['R', 'R', '', ''], [1, 1, 0, 0], 2, 'R')).toBe(true)
  })
})

describe('directionOf', () => {
  it('names the direction of each line pattern', () => {
    const lines = buildLines(5, 5, 'line4').lines
    const names = new Set(lines.map(directionOf))
    expect([...names].sort()).toEqual(['D', 'H', 'V'])
    expect(directionOf([[0, 0], [1, 0], [2, 0], [3, 0]])).toBe('H')
    expect(directionOf([[2, 0], [2, 1], [2, 2], [2, 3]])).toBe('V')
    expect(directionOf([[0, 3], [1, 2], [2, 1], [3, 0]])).toBe('D')
  })
})

describe('winDirections', () => {
  const lineSet = buildLines(4, 4, 'line3')

  it('finds the line the last token completed', () => {
    // Red row along the bottom (A1 B1 C1), Blue on top of A and B
    expect([...winDirections(lineSet, ['RB', 'RB', 'R', ''], 2, 0)]).toEqual(['H'])
  })

  it('finds two directions when one drop finishes two lines', () => {
    // Red A1, B1 and C1-C2-C3: on the final board C1 is in both the bottom row and column C.
    const columns = ['R', 'R', 'RRR', '']
    expect([...winDirections(lineSet, columns, 2, 0)].sort()).toEqual(['H', 'V'])
  })
})

describe('makeLineCheck', () => {
  it('gives the same answer as completesLine for every position of a board, both colours', () => {
    const lineSet = buildLines(4, 4, 'line3')
    const columns = ['RRB', 'BRRR', '', 'BBRB']
    const completes = makeLineCheck(lineSet, columns)
    let wins = 0
    for (let a = 0; a <= 3; a++)
      for (let b = 0; b <= 4; b++)
        for (let d = 0; d <= 4; d++)
          for (let col = 0; col < 4; col++)
            for (const color of ['R', 'B']) {
              const heights = [a, b, 0, d]
              const expected = completesLine(lineSet, columns, heights, col, color)
              expect(completes(heights, col, color), `${heights} ${col} ${color}`).toBe(expected)
              if (expected) wins++
            }
    expect(wins).toBeGreaterThan(0)
  })
})
