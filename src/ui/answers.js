// The player's progress on a puzzle, as plain data plus pure functions (no React here).
//
// entries: { [label]: turn }      turns the player has written in (pen)
// notes:   { [label]: number[] }  pencil marks: possible turns, sorted
//
// Functions return a NEW object instead of changing the old one, because React only re-renders
// when it gets a new one.

import { colorOfTurn, fromLabel, toLabel } from '../engine/board.js'
import { completeLines, getLines } from '../engine/shapes.js'

/** Every token on the board: { label, col, row, color, given (turn or null) }. */
export function tokensOf(puzzle) {
  const tokens = []
  puzzle.columns.forEach((column, col) => {
    for (let row = 0; row < column.length; row++) {
      const label = toLabel(col, row)
      tokens.push({ label, col, row, color: column[row], given: puzzle.givens[label] ?? null })
    }
  })
  return tokens
}

/** Red tokens can only take odd turns, Blue tokens only even turns. */
export function isTurnForToken(color, turn) {
  return colorOfTurn(turn) === color
}

/**
 * Writes `turn` on token `label`, or clears it if it already had that turn (tap again to undo).
 * Another token may have the same turn: the player may be trying ideas, and Check marks mistakes.
 */
export function setEntry(entries, label, turn) {
  const next = { ...entries }
  if (entries[label] === turn) delete next[label]
  else next[label] = turn
  return next
}

/** Adds `turn` to a token's pencil marks, or removes it if it's already there. */
export function toggleNote(notes, label, turn) {
  const current = notes[label] ?? []
  const updated = current.includes(turn)
    ? current.filter((t) => t !== turn)
    : [...current, turn].sort((a, b) => a - b)

  const next = { ...notes }
  if (updated.length > 0) next[label] = updated
  else delete next[label]
  return next
}

/** A copy of `object` without the key `label` (an entry or the pencil marks of one token). */
export function withoutLabel(object, label) {
  const { [label]: _removed, ...rest } = object
  return rest
}

/**
 * Chooses a token to reveal as a hint: the selected token if it isn't right yet, otherwise a random
 * token that isn't. Never a given or an already revealed token.
 *
 * @param {object} puzzle
 * @param {Record<string, number>} entries   the player's pen entries
 * @param {Record<string, number>} revealed  tokens already revealed by hints
 * @param {string|null} selectedLabel
 * @param {() => number} random  0 to 1; tests pass a fixed one
 * @returns {{ label: string, turn: number } | null}  null if everything is already right
 */
export function pickHint(puzzle, entries, revealed, selectedLabel, random = Math.random) {
  const turnOf = (label) => puzzle.solution.indexOf(label) + 1
  const needsHint = (label) =>
    !(label in puzzle.givens) && !(label in revealed) && entries[label] !== turnOf(label)

  if (selectedLabel && needsHint(selectedLabel)) return { label: selectedLabel, turn: turnOf(selectedLabel) }

  const candidates = puzzle.solution.filter(needsHint)
  if (candidates.length === 0) return null
  const label = candidates[Math.floor(random() * candidates.length)]
  return { label, turn: turnOf(label) }
}

/**
 * Compares the player's entries with the puzzle's solution.
 * @returns {{ filled: number, total: number, wrong: string[], solved: boolean }}
 *   filled counts givens too. wrong lists only tokens the player filled incorrectly.
 */
export function checkAnswer(puzzle, entries) {
  const correctTurn = Object.fromEntries(puzzle.solution.map((label, i) => [label, i + 1]))
  let filled = 0
  const wrong = []

  for (const { label, given } of tokensOf(puzzle)) {
    const turn = given ?? entries[label]
    if (turn === undefined) continue
    filled++
    if (turn !== correctTurn[label]) wrong.push(label)
  }

  const total = puzzle.solution.length
  return { filled, total, wrong, solved: filled === total && wrong.length === 0 }
}

/**
 * The rule checker: tokens whose number can't be right, judged by the rules alone (never by the
 * solution). Only numbers count: givens, revealed hints and pen entries. Pencil marks don't.
 *
 *   gravity     in one column, a token above another must have the higher turn
 *   duplicates  no two tokens share a turn
 *
 * Both tokens of a conflict are marked, except givens and revealed tokens: those are right.
 * @param {{ label: string, col: number, row: number, given: number|null }[]} tokens
 * @returns {Set<string>}  labels to mark
 */
export function ruleBreaks(tokens, entries) {
  const numbered = tokens
    .map((t) => ({ ...t, turn: t.given ?? entries[t.label] }))
    .filter((t) => t.turn !== undefined)
  const marked = new Set()
  const mark = (...pair) => pair.forEach((t) => t.given === null && marked.add(t.label))

  for (const [i, a] of numbered.entries()) {
    for (const b of numbered.slice(i + 1)) {
      const [low, high] = a.row < b.row ? [a, b] : [b, a]
      if (a.turn === b.turn || (a.col === b.col && low.turn > high.turn)) mark(a, b)
    }
  }
  return marked
}

/**
 * The tokens with a lower number than `label`: the ones dropped before it, as far as the player
 * has filled them in. Givens count, pencil marks don't.
 * @param {string|null} label  the selected token
 * @returns {Set<string>}  empty if that token has no number yet
 */
export function lowerTokens(tokens, entries, label) {
  const turnOf = (token) => token.given ?? entries[token.label]
  const selected = tokens.find((t) => t.label === label)
  const limit = selected && turnOf(selected)
  // without a number, limit is undefined, and `turn < undefined` is never true
  return new Set(tokens.filter((t) => turnOf(t) < limit).map((t) => t.label))
}

/**
 * The tokens of the line(s) that ended the game.
 * @returns {Set<string>}  labels, e.g. G4, G5, G6, G7
 */
export function winningCells(puzzle) {
  const { width, height, shape, columns, solution } = puzzle
  const { col, row } = fromLabel(solution.at(-1))
  const lines = completeLines(getLines(width, height, shape), columns, col, row)
  return new Set(lines.flat().map(([c, r]) => toLabel(c, r)))
}

/**
 * How many steps each cell is from one cell, counting a diagonal step as one. The winning line
 * lights up from the last token outwards in this order.
 * @param {string} from      e.g. 'D4'
 * @param {Iterable<string>} labels
 * @returns {Map<string, number>}  label → steps, e.g. D4 → 0, D3 → 1, D2 → 2
 */
export function stepsFrom(from, labels) {
  const start = fromLabel(from)
  return new Map(
    [...labels].map((label) => {
      const { col, row } = fromLabel(label)
      return [label, Math.max(Math.abs(col - start.col), Math.abs(row - start.row))]
    }),
  )
}
