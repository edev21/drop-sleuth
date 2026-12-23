// What the player finished, saved in the browser (localStorage) or in the Android app (appStorage.js).
//
// progress: { [stageId]: { timeMs, hints } }  the best run per finished stage
//
// "Best" = fewest hints first, then fastest time.

const STORAGE_KEY = 'drop-order:progress:v3' // bump when the format changes or a stage id gets another board

const isBetter = (run, old) => run.hints < old.hints || (run.hints === old.hints && run.timeMs < old.timeMs)

/** Returns new progress with this run recorded (only if it beats the stored one). */
export function recordResult(progress, stageId, run) {
  const old = progress[stageId]
  if (old && !isBetter(run, old)) return progress
  return { ...progress, [stageId]: { timeMs: run.timeMs, hints: run.hints } }
}

/**
 * What another tab may have saved since this one loaded, added to what this tab has. Call it before
 * saving, or the last tab to finish something would erase the results of the others. The saved run
 * wins: this tab saves every result at once, so what is saved is never older. `current` still counts
 * when storage is blocked and nothing was saved. Also used for the daily and timed results.
 */
export const withSaved = (current, saved) => ({ ...current, ...saved })

/**
 * window.localStorage, or null when the browser blocks it (site data off, a restricted frame). Then
 * even READING window.localStorage throws, so always get it from here. load and save accept null:
 * the game works, but forgets everything on a reload.
 */
export function browserStorage(from = window) {
  try {
    return from.localStorage
  } catch {
    return null
  }
}

/**
 * Reads a saved object. Never throws: broken or missing data just means "nothing finished yet".
 * `storage` comes from browserStorage or openAppStorage, or is a stand-in in tests. Also used by timed.js,
 * daily.js and unfinished.js.
 */
export function load(key, storage) {
  try {
    const saved = storage?.getItem(key)
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}

/** Saves an object. Does nothing if storage is unavailable (private mode, blocked, full). */
export function save(key, value, storage) {
  try {
    storage?.setItem(key, JSON.stringify(value))
  } catch {
    // not saving is better than crashing the game
  }
}

/** Removes a saved object. Does nothing if storage is unavailable. */
export function remove(key, storage) {
  try {
    storage?.removeItem(key)
  } catch {
    // the same as in save
  }
}

export const loadProgress = (storage) => load(STORAGE_KEY, storage)
export const saveProgress = (progress, storage) => save(STORAGE_KEY, progress, storage)

/** 65000 -> '1:05', 3723000 -> '1:02:03' */
export function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}
