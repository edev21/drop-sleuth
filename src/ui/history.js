// Undo and redo for the player's marks: a list of snapshots of { entries, notes }, and where we are
// in it. Pure data and functions, like answers.js: each function returns a new history.
//
//   past     snapshots before the current one (oldest first)
//   present  what the board shows now
//   future   snapshots that redo would bring back (next one first)

const MAX_STEPS = 200 // older steps are dropped; nobody undoes 200 times

/** A history with nothing to undo or redo. */
export const startHistory = (present) => ({ past: [], present, future: [] })

/** A new step: `next` becomes the present. Anything that could be redone is gone. */
export function addStep(history, next) {
  const past = [...history.past, history.present].slice(-MAX_STEPS)
  return { past, present: next, future: [] }
}

export const canUndo = (history) => history.past.length > 0
export const canRedo = (history) => history.future.length > 0

/** One step back. Without anything to undo, returns the same history. */
export function undo(history) {
  if (!canUndo(history)) return history
  return {
    past: history.past.slice(0, -1),
    present: history.past.at(-1),
    future: [history.present, ...history.future],
  }
}

/** One step forward again. Without anything to redo, returns the same history. */
export function redo(history) {
  if (!canRedo(history)) return history
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
  }
}
