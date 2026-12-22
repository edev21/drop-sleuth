import { describe, expect, it } from 'vitest'
import { loadTimed, recordTimed, saveTimed, timeLimit } from './timed.js'

const pack = (appMode, size) => ({ appMode, stages: [{ width: size, height: size }] })

describe('timeLimit', () => {
  it('gives Easy 2 minutes', () => {
    expect(timeLimit(pack('easy', 4))).toBe(120_000)
  })

  it('gives 5×5 3 minutes and one more per size', () => {
    expect(timeLimit(pack('normal', 5))).toBe(180_000)
    expect(timeLimit(pack('smart', 7))).toBe(300_000)
    expect(timeLimit(pack('normal', 10))).toBe(480_000)
  })
})

describe('recordTimed', () => {
  it('keeps the higher score', () => {
    expect(recordTimed({}, 'p', 3)).toEqual({ p: 3 })
    expect(recordTimed({ p: 3 }, 'p', 5)).toEqual({ p: 5 })
    expect(recordTimed({ p: 5 }, 'p', 4)).toEqual({ p: 5 })
  })

  it('does not save a run with nothing solved', () => {
    expect(recordTimed({}, 'p', 0)).toEqual({})
  })
})

describe('loadTimed / saveTimed', () => {
  const fakeStorage = (data = {}) => ({
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
  })

  it('round-trips through storage', () => {
    const storage = fakeStorage()
    saveTimed({ 'normal-5x5': 4 }, storage)
    expect(loadTimed(storage)).toEqual({ 'normal-5x5': 4 })
  })

  it('drops broken values and survives broken or missing storage', () => {
    const storage = fakeStorage({ 'drop-order:timed:v1': '{"a": 2, "b": "x", "c": -1, "d": 1.5}' })
    expect(loadTimed(storage)).toEqual({ a: 2 })
    expect(loadTimed(fakeStorage({ 'drop-order:timed:v1': '{oops' }))).toEqual({})
    expect(loadTimed(null)).toEqual({})
  })
})
