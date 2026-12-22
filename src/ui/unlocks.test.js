import { describe, expect, it } from 'vitest'
import { finishedIn, packLock, timedLock, UNLOCK_AFTER } from './unlocks.js'

/** A pack with `count` stages, ids like normal-5x5-001. */
const pack = (id, appMode, count = 8) => ({
  id,
  appMode,
  stages: Array.from({ length: count }, (_, i) => ({ id: `${id}-${String(i + 1).padStart(3, '0')}` })),
})

const packs = [
  pack('normal-4x4', 'easy'),
  pack('expert-4x4', 'easy'),
  pack('normal-4x4-square', 'easy'),
  pack('normal-5x5', 'normal'),
  pack('normal-6x6', 'normal'),
  pack('normal-7x7', 'normal'),
  pack('expert-5x5', 'smart'),
  pack('expert-6x6', 'smart'),
]
const byId = (id) => packs.find((p) => p.id === id)

/** Progress with the first `count` stages of a pack finished. */
const finished = (id, count) =>
  Object.fromEntries(byId(id).stages.slice(0, count).map((s) => [s.id, { timeMs: 1000, hints: 0 }]))

describe('finishedIn', () => {
  it('counts the finished stages of one pack only', () => {
    const progress = { ...finished('normal-5x5', 3), ...finished('normal-6x6', 1) }
    expect(finishedIn(byId('normal-5x5'), progress)).toBe(3)
    expect(finishedIn(byId('normal-7x7'), progress)).toBe(0)
  })
})

describe('packLock', () => {
  it('keeps every Easy pack open', () => {
    for (const id of ['normal-4x4', 'expert-4x4', 'normal-4x4-square']) expect(packLock(byId(id), packs, {})).toBeNull()
  })

  it('keeps the first size of Normal and Smart players open', () => {
    expect(packLock(byId('normal-5x5'), packs, {})).toBeNull()
    expect(packLock(byId('expert-5x5'), packs, {})).toBeNull()
  })

  it('locks the next size until enough stages of the size before are finished', () => {
    const lock = packLock(byId('normal-6x6'), packs, finished('normal-5x5', 2))
    expect(lock).toEqual({ previous: byId('normal-5x5'), finished: 2, needed: UNLOCK_AFTER })
    expect(packLock(byId('normal-6x6'), packs, finished('normal-5x5', UNLOCK_AFTER))).toBeNull()
  })

  it('looks only at the size just before, in the same mode', () => {
    // Smart 5×5 finished does not open Normal 6×6, and 5×5 alone does not open 7×7
    expect(packLock(byId('normal-6x6'), packs, finished('expert-5x5', 8))).not.toBeNull()
    expect(packLock(byId('normal-7x7'), packs, finished('normal-5x5', 8)).previous.id).toBe('normal-6x6')
  })
})

describe('timed mode', () => {
  it('opens after enough finished stages of the pack itself', () => {
    expect(timedLock(byId('normal-5x5'), finished('normal-5x5', 4))).toEqual({ finished: 4, needed: UNLOCK_AFTER })
    expect(timedLock(byId('normal-5x5'), finished('normal-5x5', 5))).toBeNull()
  })
})
