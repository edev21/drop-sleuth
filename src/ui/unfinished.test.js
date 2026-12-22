import { describe, expect, it } from 'vitest'
import { isStarted, loadUnfinished, saveUnfinished } from './unfinished.js'

/** A stand-in for window.localStorage. */
function fakeStorage(data = {}) {
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
    removeItem: (key) => {
      delete data[key]
    },
    data,
  }
}

// Lesson 1 of the tutorial with one given: A = Red, Blue; B = Red, Blue; C = Red
const puzzle = {
  id: 'p1',
  width: 3,
  height: 3,
  columns: ['RB', 'RB', 'R'],
  givens: { A1: 1 },
  solution: ['A1', 'A2', 'B1', 'B2', 'C1'],
}
const marks = { entries: { A2: 4, C1: 3 }, notes: { C1: [3, 5], B1: [3] }, revealed: { B2: 4 }, timeMs: 61_000 }

describe('saveUnfinished / loadUnfinished', () => {
  it('gives back the pen and pencil marks, the hints and the time', () => {
    const storage = fakeStorage()
    saveUnfinished('p1', puzzle, marks, storage)
    expect(loadUnfinished('p1', puzzle, storage)).toEqual(marks)
  })

  it('also keeps a stage that was only opened', () => {
    const storage = fakeStorage()
    const opened = { entries: {}, notes: {}, revealed: {}, timeMs: 5000 }
    saveUnfinished('p1', puzzle, opened, storage)
    expect(loadUnfinished('p1', puzzle, storage)).toEqual(opened)
  })

  it('gives null when nothing is saved', () => {
    expect(loadUnfinished('p1', puzzle, fakeStorage())).toBeNull()
  })

  it('null marks remove the save, and only that one', () => {
    const storage = fakeStorage()
    const other = { ...puzzle, id: 'p2' }
    saveUnfinished('p1', puzzle, marks, storage)
    saveUnfinished('p2', other, marks, storage)
    saveUnfinished('p1', puzzle, null, storage)
    expect(loadUnfinished('p1', puzzle, storage)).toBeNull()
    expect(loadUnfinished('p2', other, storage)).toEqual(marks)
    expect(Object.keys(storage.data)).toEqual(['drop-order:unfinished:v1:p2'])
  })

  it('ignores the save of another puzzle in the same slot (yesterday’s daily puzzle)', () => {
    const storage = fakeStorage()
    saveUnfinished('daily', { ...puzzle, id: 'daily-2026-12-20' }, marks, storage)
    expect(loadUnfinished('daily', { ...puzzle, id: 'daily-2026-12-21' }, storage)).toBeNull()
  })

  it('works without storage at all', () => {
    expect(loadUnfinished('p1', puzzle, null)).toBeNull()
    expect(() => saveUnfinished('p1', puzzle, marks, null)).not.toThrow()
    expect(() => saveUnfinished('p1', puzzle, null, null)).not.toThrow()
  })

  it.each([
    ['an unknown token', { entries: { C3: 3 } }],
    ['a number on a given', { entries: { A1: 1 } }],
    ['a number on a revealed token', { entries: { B2: 2 } }],
    ['a turn of the other colour', { entries: { C1: 2 } }],
    ['a turn past the end', { entries: { C1: 7 } }],
    ['text for a turn', { entries: { C1: '3' } }],
    ['no entries', { entries: null }],
    ['a list for the entries', { entries: [] }],
    ['a pencil mark of the other colour', { notes: { C1: [2] } }],
    ['pencil marks that are no list', { notes: { C1: 3 } }],
    ['a wrong revealed turn', { revealed: { B2: 2 } }],
    ['no hints', { revealed: undefined }],
    ['a negative time', { timeMs: -1 }],
    ['no time', { timeMs: undefined }],
  ])('drops a broken save: %s', (_, broken) => {
    const storage = fakeStorage()
    saveUnfinished('p1', puzzle, { ...marks, ...broken }, storage)
    expect(loadUnfinished('p1', puzzle, storage)).toBeNull()
  })

  it.each(['{not json', 'null', '5', '[]'])('drops a save that is no object: %s', (text) => {
    expect(loadUnfinished('p1', puzzle, fakeStorage({ 'drop-order:unfinished:v1:p1': text }))).toBeNull()
  })
})

describe('isStarted', () => {
  it('says whether this puzzle is saved in the slot, without needing its board', () => {
    const storage = fakeStorage()
    saveUnfinished('daily', { ...puzzle, id: 'daily-2026-12-21' }, marks, storage)
    expect(isStarted('daily', 'daily-2026-12-21', storage)).toBe(true)
    expect(isStarted('daily', 'daily-2026-12-22', storage)).toBe(false)
    expect(isStarted('p1', 'p1', storage)).toBe(false)
    expect(isStarted('p1', 'p1', null)).toBe(false)
  })
})
