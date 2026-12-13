// Plays token-dropping games with random players. The final board becomes a puzzle, and the real
// order its solution.
//
// The generator plays hundreds of thousands of games per puzzle, so this code has to be fast.
// createTable is the fast version, for gameSources.js; playGame wraps it for a single normal game.

import { toLabel } from './board.js'
import { getMods } from './rules.js'
import { directionOf, getLines } from './shapes.js'

// Colours as bits, so one number can say "Red", "Blue" or "both" (3).
const RED = 1
const BLUE = 2

/**
 * A game table that can play many games after each other without setting up again.
 *
 * It is fast because it never searches for lines. It keeps the number of Red and Blue tokens per
 * line. Once a line has all but one cell in one colour and the last cell is empty, that cell is
 * marked in `winsAt`, so "can Red win in column C?" is one lookup.
 *
 * @param {{ width: number, height: number, shape: string, mods?: string[] }} settings
 */
export function createTable({ width, height, shape, mods = [] }) {
  const { lineCells, linesThrough, lines } = getLines(width, height, shape)
  const takeWins = getMods(mods).some((mod) => mod.playersTakeWins)
  const block = getMods(mods).some((mod) => mod.playersBlock)

  // Cells are numbered col * height + row.
  const board = new Uint8Array(width * height) // 0 = empty, or RED / BLUE
  const winsAt = new Uint8Array(width * height) // which colours would win by dropping here
  const redIn = new Uint8Array(lines.length) // Red tokens per line
  const blueIn = new Uint8Array(lines.length)
  const heights = new Uint8Array(width)

  function drop(col, color) {
    const cell = col * height + heights[col]
    board[cell] = color
    heights[col]++
    const mine = color === RED ? redIn : blueIn
    const theirs = color === RED ? blueIn : redIn
    for (const line of linesThrough[cell]) {
      mine[line]++
      const cells = lineCells[line]
      if (mine[line] === cells.length - 1 && theirs[line] === 0) {
        for (const c of cells) if (board[c] === 0) winsAt[c] |= color // the one empty cell left
      }
    }
  }

  /** Columns that still have room, where `color` would win right now ('any' = all open ones). */
  function openColumns(color) {
    const found = []
    for (let col = 0; col < width; col++) {
      if (heights[col] < height && (color === 'any' || winsAt[col * height + heights[col]] & color)) found.push(col)
    }
    return found
  }

  /** Where the player to move may drop, following the mods' playing style. */
  function choices(color) {
    if (takeWins) {
      const wins = openColumns(color)
      if (wins.length > 0) return wins
    }
    if (block) {
      const threats = openColumns(color === RED ? BLUE : RED)
      if (threats.length > 0) return threats
    }
    return openColumns('any')
  }

  /** Directions ('H', 'V', 'D') of the lines completed by the token on top of column `col`. */
  function wonDirections(col) {
    const cell = col * height + heights[col] - 1
    const mine = board[cell] === RED ? redIn : blueIn
    return new Set(linesThrough[cell].filter((l) => mine[l] === lineCells[l].length).map((l) => directionOf(lines[l])))
  }

  /**
   * Plays one game until someone completes a line.
   * @param {ReturnType<typeof import('./random.js').createRandom>} random
   * @param {number[]} [prefix]  moves to replay first, see playGame
   * @param {number} [prefixLength]  use only the first moves of `prefix`
   * @returns {{ moves: number[], heights: number[], directions: Set<string> } | null}
   *   moves: the column of every drop. null if the game is a draw.
   */
  function play(random, prefix = [], prefixLength = prefix.length) {
    board.fill(0)
    winsAt.fill(0)
    redIn.fill(0)
    blueIn.fill(0)
    heights.fill(0)

    const moves = prefix.slice(0, prefixLength)
    moves.forEach((col, i) => drop(col, i % 2 === 0 ? RED : BLUE))

    for (let turn = moves.length + 1; ; turn++) {
      if (turn > width * height) return null // board full, no winner: a draw
      const color = turn % 2 === 1 ? RED : BLUE
      const col = random.pick(choices(color))
      const isWin = (winsAt[col * height + heights[col]] & color) !== 0
      drop(col, color)
      moves.push(col)
      if (isWin) return { moves, heights: [...heights], directions: wonDirections(col) }
    }
  }

  return { play }
}

/**
 * A game from createTable as { columns, order }: the final board and the labels in drop order.
 * @param {{ moves: number[], heights: number[] }} played
 * @returns {{ columns: string[], order: string[] }}
 */
export function toGame({ moves, heights }) {
  const columns = heights.map(() => '') // grows as tokens drop, bottom to top
  const order = moves.map((col, i) => {
    const label = toLabel(col, columns[col].length)
    columns[col] += i % 2 === 0 ? 'R' : 'B'
    return label
  })
  return { columns, order }
}

/**
 * Plays one game until someone completes a line. Players pick a random column, unless a mod makes
 * them take a win or block.
 *
 * prefix: columns of moves to replay before the random ones start. They must come from a legal game
 * that had not ended yet.
 *
 * @param {{ width: number, height: number, shape: string, mods: string[], prefix?: number[],
 *           random: ReturnType<import('./random.js').createRandom> }} settings
 * @returns {{ columns: string[], order: string[] } | null}  null if the game is a draw
 */
export function playGame({ prefix = [], random, ...settings }) {
  const played = createTable(settings).play(random, prefix)
  return played && toGame(played)
}
