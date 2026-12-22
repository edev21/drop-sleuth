import { describe, expect, it } from 'vitest'
import { browserStorage, formatTime, loadProgress, recordResult, saveProgress, withSaved } from './progress.js'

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

describe('browserStorage', () => {
  it('returns the storage of the window', () => {
    const storage = fakeStorage()
    expect(browserStorage({ localStorage: storage })).toBe(storage)
  })

  it('returns null when the browser blocks storage: then even reading window.localStorage throws', () => {
    const blocked = {
      get localStorage() {
        throw new Error('Access is denied for this document.')
      },
    }
    expect(browserStorage(blocked)).toBeNull()
  })
})

describe('withSaved', () => {
  const run = (timeMs) => ({ timeMs, hints: 0 })

  it('adds what another tab saved meanwhile', () => {
    expect(withSaved({ a: run(1000) }, { b: run(2000) })).toEqual({ a: run(1000), b: run(2000) })
  })

  it('takes the saved one when both have it: another tab may have improved it', () => {
    expect(withSaved({ a: run(5000) }, { a: run(3000) })).toEqual({ a: run(3000) })
  })

  it('keeps what this tab has when nothing can be saved', () => {
    expect(withSaved({ a: run(1000) }, loadProgress(null))).toEqual({ a: run(1000) })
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
