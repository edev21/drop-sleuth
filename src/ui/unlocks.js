// What a player has opened. Nothing extra is saved: it all follows from the finished stages
// (progress.js), so players who finished stages before this existed keep what they opened.
//
// Sizes: in Normal and Smart players, the first pack (5×5) is open, and every next pack opens
// after UNLOCK_AFTER finished stages of the pack before it. Easy is always fully open.
// Timed mode of a pack opens after UNLOCK_AFTER finished stages of that pack itself.

export const UNLOCK_AFTER = 5

/** App modes whose sizes open one by one. */
const STEP_BY_STEP = new Set(['normal', 'smart'])

/** How many stages of the pack are finished. */
export const finishedIn = (pack, progress) => pack.stages.filter((stage) => progress[stage.id]).length

/**
 * Whether a pack is locked, and why.
 * @param pack      one pack (with `id`, `appMode`, `stages`)
 * @param packs     every pack, in menu order
 * @param progress  { [stageId]: record }
 * @returns {null | { previous, finished, needed }}  null when open; else the pack to finish
 *          stages in, how many are finished there and how many are needed
 */
export function packLock(pack, packs, progress) {
  if (!STEP_BY_STEP.has(pack.appMode)) return null
  const sameMode = packs.filter((p) => p.appMode === pack.appMode)
  const index = sameMode.findIndex((p) => p.id === pack.id)
  if (index <= 0) return null // the first size is always open
  const previous = sameMode[index - 1]
  const finished = finishedIn(previous, progress)
  return finished >= UNLOCK_AFTER ? null : { previous, finished, needed: UNLOCK_AFTER }
}

/**
 * Whether the timed mode of a pack is locked.
 * @returns {null | { finished, needed }}  null when open
 */
export function timedLock(pack, progress) {
  const finished = finishedIn(pack, progress)
  return finished >= UNLOCK_AFTER ? null : { finished, needed: UNLOCK_AFTER }
}
