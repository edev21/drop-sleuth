// Timed mode: solve as many new boards of one pack as you can before the time runs out.
// No hints, skipping is free. The best score per pack is saved in the browser:
//
// best: { [packId]: solved }   the most boards solved in one run

import { load, save } from './progress.js'

const STORAGE_KEY = 'drop-order:timed:v1'

const MINUTE = 60_000

/** How long a run lasts, in ms: Easy 2 min, 5×5 3 min, one minute more per size (10×10: 8 min). */
export function timeLimit(pack) {
  if (pack.appMode === 'easy') return 2 * MINUTE
  return (pack.stages[0].width - 2) * MINUTE
}

/** Returns new best scores with this run recorded (only if it beats the stored one). */
export function recordTimed(best, packId, solved) {
  if (solved <= (best[packId] ?? 0)) return best
  return { ...best, [packId]: solved }
}

/** Reads the best scores. Anything that isn't a whole number of 1 or more is dropped. */
export function loadTimed(storage) {
  const saved = load(STORAGE_KEY, storage)
  return Object.fromEntries(Object.entries(saved).filter(([, n]) => Number.isInteger(n) && n > 0))
}

export const saveTimed = (best, storage) => save(STORAGE_KEY, best, storage)

/** A new random seed for the generator, so every board of every run is different. */
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31)
