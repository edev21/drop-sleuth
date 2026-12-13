// What the player finished, saved in the browser (localStorage).
//
// progress:     { [stageId]: { timeMs, hints } }  the best run per finished stage
// randomSolved: { [packId]: number }              random puzzles solved per mode and size
//
// "Best" = fewest hints first, then fastest time.

const STORAGE_KEY = 'drop-order:progress:v3' // bump when the format changes or a stage id gets another board
// Its own key, so a new stage set doesn't reset these counts.
const RANDOM_KEY = 'drop-order:random-solved:v1'

const isBetter = (run, old) => run.hints < old.hints || (run.hints === old.hints && run.timeMs < old.timeMs)

/** Returns new progress with this run recorded (only if it beats the stored one). */
export function recordResult(progress, stageId, run) {
  const old = progress[stageId]
  if (old && !isBetter(run, old)) return progress
  return { ...progress, [stageId]: { timeMs: run.timeMs, hints: run.hints } }
}

/** Returns new counts with one more random puzzle solved for this pack. */
export function addRandomSolved(randomSolved, packId) {
  return { ...randomSolved, [packId]: (randomSolved[packId] ?? 0) + 1 }
}

/**
 * Reads a saved object. Never throws: broken or missing data just means "nothing finished yet".
 * `storage` is window.localStorage, or a stand-in in tests.
 */
function load(key, storage) {
  try {
    const saved = storage?.getItem(key)
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}

/** Saves an object. Does nothing if storage is unavailable (private mode, blocked, full). */
function save(key, value, storage) {
  try {
    storage?.setItem(key, JSON.stringify(value))
  } catch {
    // not saving is better than crashing the game
  }
}

export const loadProgress = (storage) => load(STORAGE_KEY, storage)
export const saveProgress = (progress, storage) => save(STORAGE_KEY, progress, storage)
export const loadRandomSolved = (storage) => load(RANDOM_KEY, storage)
export const saveRandomSolved = (randomSolved, storage) => save(RANDOM_KEY, randomSolved, storage)

/** 65000 -> '1:05', 3723000 -> '1:02:03' */
export function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}
