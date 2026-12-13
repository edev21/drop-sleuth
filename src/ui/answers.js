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

/**
 * Chooses a token to reveal as a hint: the selected token if it isn't right yet, otherwise the
 * earliest token in the real order that isn't. Never a given or an already revealed token.
 *
 * @param {object} puzzle
 * @param {Record<string, number>} entries   the player's pen entries
 * @param {Record<string, number>} revealed  tokens already revealed by hints
 * @param {string|null} selectedLabel
 * @returns {{ label: string, turn: number } | null}  null if everything is already right
 */
export function pickHint(puzzle, entries, revealed, selectedLabel) {
  const needsHint = (label, turn) =>
    !(label in puzzle.givens) && !(label in revealed) && entries[label] !== turn

  const turnOf = (label) => puzzle.solution.indexOf(label) + 1
  if (selectedLabel && needsHint(selectedLabel, turnOf(selectedLabel))) {
    return { label: selectedLabel, turn: turnOf(selectedLabel) }
  }

  const index = puzzle.solution.findIndex((label, i) => needsHint(label, i + 1))
  return index === -1 ? null : { label: puzzle.solution[index], turn: index + 1 }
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
