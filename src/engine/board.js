// Board basics: labels, turn colours, and checking that a puzzle is well-formed.
//
// Conventions (same as the docs):
// - Columns are A, B, C... from the left. In code they are 0, 1, 2...
// - Rows count from the BOTTOM. Label row 1 = code row 0.
// - Each column is stored as a string from bottom to top, e.g. 'RBB'.
// - Red moves on odd turns, Blue on even turns. Turns start at 1.

import { SHAPES } from './shapes.js'

/** Column names, from the left. */
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** (2, 1) -> 'C2' */
export function toLabel(col, row) {
  return `${LETTERS[col]}${row + 1}`
}

/** 'C2' -> { col: 2, row: 1 } */
export function fromLabel(label) {
  const match = /^([A-Z])([1-9]\d*)$/.exec(label)
  if (!match) throw new Error(`Bad cell label "${label}" (expected something like "C2")`)
  return { col: LETTERS.indexOf(match[1]), row: Number(match[2]) - 1 }
}

/** Red ('R') on odd turns, Blue ('B') on even turns. */
export function colorOfTurn(turn) {
  return turn % 2 === 1 ? 'R' : 'B'
}

/**
 * Checks a puzzle and returns a clean copy with defaults filled in.
 * Throws an Error with a readable message if anything is wrong.
 *
 * @param {object} raw  a puzzle as stored in JSON
 * @returns {{ id: string, width: number, height: number, shape: string, mods: string[],
 *             columns: string[], givens: Record<string, number>, solution?: string[],
 *             tokenCount: number }}
 */
export function parsePuzzle(raw) {
  const { id = 'unnamed', width, height, shape, mods = [], columns, givens = {}, solution } = raw
  const fail = (msg) => {
    throw new Error(`Puzzle "${id}": ${msg}`)
  }

  if (!Number.isInteger(width) || width < 1 || width > LETTERS.length) fail(`bad width ${width}`)
  if (!Number.isInteger(height) || height < 1) fail(`bad height ${height}`)
  if (!SHAPES[shape]) fail(`unknown win shape "${shape}"`)
  if (!Array.isArray(mods)) fail('mods must be a list')
  if (!Array.isArray(columns) || columns.length !== width) {
    fail(`expected ${width} columns, got ${columns?.length}`)
  }

  let red = 0
  let blue = 0
  columns.forEach((column, col) => {
    if (column.length > height) fail(`column ${LETTERS[col]} is taller than the board`)
    for (const token of column) {
      if (token === 'R') red++
      else if (token === 'B') blue++
      else fail(`column ${LETTERS[col]} has "${token}"; tokens must be R or B`)
    }
  })
  // Red moves first, so Red has as many tokens as Blue, or one more.
  if (red !== blue && red !== blue + 1) {
    fail(`has ${red} Red and ${blue} Blue tokens; Red must equal Blue or be one more`)
  }
  const tokenCount = red + blue

  const usedTurns = new Map()
  for (const [label, turn] of Object.entries(givens)) {
    const { col, row } = fromLabel(label)
    const token = columns[col]?.[row]
    if (!token) fail(`given ${label} points at a cell with no token`)
    if (!Number.isInteger(turn) || turn < 1 || turn > tokenCount) {
      fail(`given ${label} has turn ${turn}; it must be between 1 and ${tokenCount}`)
    }
    if (colorOfTurn(turn) !== token) {
      fail(`given ${label} is ${token} but turn ${turn} belongs to the other colour`)
    }
    if (usedTurns.has(turn)) fail(`givens ${usedTurns.get(turn)} and ${label} have the same turn ${turn}`)
    usedTurns.set(turn, label)
  }

  return { id, width, height, shape, mods: [...mods], columns: [...columns], givens: { ...givens }, solution, tokenCount }
}

const logFactorials = [0, 0] // log10(0!), log10(1!), ... filled in as needed

/** log10(k!) */
function logFactorial(k) {
  for (let i = logFactorials.length; i <= k; i++) logFactorials.push(logFactorials[i - 1] + Math.log10(i))
  return logFactorials[k]
}

/**
 * log10 of tokens! / (h1! × h2! × ...): the ways to merge the column stacks, colours ignored.
 * Only needs the column heights. Example: two columns of 5 -> log10(252).
 * @param {number[]} heights
 */
export function logInterleavings(heights) {
  const tokens = heights.reduce((sum, h) => sum + h, 0)
  return logFactorial(tokens) - heights.reduce((sum, h) => sum + logFactorial(h), 0)
}

/**
 * A key for a final board, the same for its mirror image: for a player that is the same puzzle.
 * Givens are left out on purpose: the same board with other givens also looks the same.
 * @param {string[]} columns  each column bottom-to-top
 */
export function boardKey(columns) {
  const key = columns.join('|')
  const mirrored = [...columns].reverse().join('|')
  return key < mirrored ? key : mirrored
}
