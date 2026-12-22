// Unfinished stages, saved in the browser (localStorage), so a stage opens again as it was left.
//
// One storage key per slot: a stage's slot is its id, the daily puzzle's is 'daily' (only today's
// can be played, so an older one is simply overwritten). Each save is small that way, and two tabs
// on different stages can't overwrite each other.
//
// Saved: { id, entries, notes, revealed, timeMs }
//   id                 the puzzle these marks belong to
//   entries, notes     pen and pencil, see answers.js
//   revealed           tokens shown by hints: { label: turn }
//   timeMs             the timer when the player left
// The undo steps are not saved.

import { isTurnForToken, tokensOf } from './answers.js'
import { load, remove, save } from './progress.js'

const STORAGE_KEY = 'drop-order:unfinished:v1:' // + slot; bump it when a stage id gets another board

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Do these marks fit this puzzle's board? */
function fitsPuzzle(puzzle, { entries, notes, revealed, timeMs }) {
  if (![entries, notes, revealed].every(isObject) || !Number.isFinite(timeMs) || timeMs < 0) return false

  // Every token the player can write on, with its colour
  const free = new Map(
    tokensOf(puzzle)
      .filter((token) => token.given === null && !(token.label in revealed))
      .map((token) => [token.label, token.color]),
  )
  const fits = (label, turn) =>
    free.has(label) &&
    Number.isInteger(turn) &&
    turn >= 1 &&
    turn <= puzzle.solution.length &&
    isTurnForToken(free.get(label), turn)

  return (
    Object.entries(revealed).every(
      ([label, turn]) => !(label in puzzle.givens) && puzzle.solution[turn - 1] === label,
    ) &&
    Object.entries(entries).every(([label, turn]) => fits(label, turn)) &&
    Object.entries(notes).every(
      ([label, turns]) => Array.isArray(turns) && turns.every((turn) => fits(label, turn)),
    )
  )
}

/**
 * The marks saved for this puzzle, or null if there are none. Never throws: a save that is broken
 * or doesn't fit the board counts as none.
 * @returns {{ entries: object, notes: object, revealed: object, timeMs: number } | null}
 */
export function loadUnfinished(slot, puzzle, storage) {
  const saved = load(STORAGE_KEY + slot, storage)
  if (saved?.id !== puzzle.id || !fitsPuzzle(puzzle, saved)) return null
  const { entries, notes, revealed, timeMs } = saved
  return { entries, notes, revealed, timeMs }
}

/** Saves the marks. `marks` = null removes the save: the puzzle is finished. */
export function saveUnfinished(slot, puzzle, marks, storage) {
  if (marks === null) remove(STORAGE_KEY + slot, storage)
  else save(STORAGE_KEY + slot, { id: puzzle.id, ...marks }, storage)
}

/** Is there a save of this puzzle? Only needs its id, for the stage list and the daily card. */
export const isStarted = (slot, puzzleId, storage) => load(STORAGE_KEY + slot, storage)?.id === puzzleId
