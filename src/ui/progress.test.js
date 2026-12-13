import { describe, expect, it } from 'vitest'
import {
  addRandomSolved,
  formatTime,
  loadProgress,
  loadRandomSolved,
  recordResult,
  saveProgress,
  saveRandomSolved,
} from './progress.js'

/** A stand-in for window.localStorage. */
function fakeStorage(initial = {}) {
  const data = { ...initial }
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value)
    },
    data,
  }
}

describe('recordResult', () => {
  it('records the first finish of a stage', () => {
    expect(recordResult({}, 'normal-4x4-01', { timeMs: 65000, hints: 1 })).toEqual({
      'normal-4x4-01': { timeMs: 65000, hints: 1 },
    })
  })

  it('keeps the better run: fewer hints wins', () => {
    const before = { s: { timeMs: 30000, hints: 2 } }
    expect(recordResult(before, 's', { timeMs: 90000, hints: 0 }).s).toEqual({ timeMs: 90000, hints: 0 })
  })

  it('keeps the better run: same hints, faster wins', () => {
    const before = { s: { timeMs: 60000, hints: 1 } }
    expect(recordResult(before, 's', { timeMs: 50000, hints: 1 }).s).toEqual({ timeMs: 50000, hints: 1 })
    expect(recordResult(before, 's', { timeMs: 70000, hints: 1 }).s).toEqual({ timeMs: 60000, hints: 1 })
  })

  it('does not keep a worse run (more hints, even if faster)', () => {
    const before = { s: { timeMs: 60000, hints: 0 } }
    expect(recordResult(before, 's', { timeMs: 10000, hints: 1 }).s).toEqual({ timeMs: 60000, hints: 0 })
  })

  it('does not change the original object', () => {
    const before = {}
    recordResult(before, 's', { timeMs: 1, hints: 0 })
    expect(before).toEqual({})
  })
})

describe('loadProgress / saveProgress', () => {
  it('round-trips through storage', () => {
    const storage = fakeStorage()
    saveProgress({ a: { timeMs: 1000, hints: 0 } }, storage)
    expect(loadProgress(storage)).toEqual({ a: { timeMs: 1000, hints: 0 } })
  })

  it('returns empty progress when nothing is saved', () => {
    expect(loadProgress(fakeStorage())).toEqual({})
  })

  it('returns empty progress when the saved data is broken', () => {
    const storage = fakeStorage({ 'drop-order:progress:v3': '{not json' })
    expect(loadProgress(storage)).toEqual({})
  })

  it('works without storage at all (for example, blocked by the browser)', () => {
    expect(loadProgress(null)).toEqual({})
    expect(() => saveProgress({}, null)).not.toThrow()
  })
})

describe('solved random puzzles', () => {
  it('counts per pack, without changing the original object', () => {
    const before = { 'hard-4x4': 1 }
    expect(addRandomSolved(before, 'hard-4x4')).toEqual({ 'hard-4x4': 2 })
    expect(addRandomSolved(before, 'normal-5x5')).toEqual({ 'hard-4x4': 1, 'normal-5x5': 1 })
    expect(before).toEqual({ 'hard-4x4': 1 })
  })

  it('is saved apart from the stage progress', () => {
    const storage = fakeStorage()
    saveProgress({ a: { timeMs: 1000, hints: 0 } }, storage)
    saveRandomSolved({ 'hard-4x4': 3 }, storage)
    expect(loadRandomSolved(storage)).toEqual({ 'hard-4x4': 3 })
    expect(loadProgress(storage)).toEqual({ a: { timeMs: 1000, hints: 0 } })
  })

  it('starts at nothing when the saved data is missing or broken', () => {
    expect(loadRandomSolved(fakeStorage())).toEqual({})
    expect(loadRandomSolved(fakeStorage({ 'drop-order:random-solved:v1': '{not json' }))).toEqual({})
  })
})

describe('formatTime', () => {
  it('shows minutes and seconds', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(5000)).toBe('0:05')
    expect(formatTime(65999)).toBe('1:05')
    expect(formatTime(600000)).toBe('10:00')
  })

  it('shows hours when needed', () => {
    expect(formatTime(3723000)).toBe('1:02:03')
  })
})
