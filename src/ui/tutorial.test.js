import { describe, expect, it } from 'vitest'
import { findSolution, isUnique } from '../engine/solver.js'
import stages from '../puzzles/stages.json'
import { winningCells } from './answers.js'
import { FIRST_STAGE, firstVisitHash, isFirstVisit, LESSONS } from './tutorial.js'

describe('tutorial lessons', () => {
  for (const [i, { stage }] of LESSONS.entries()) {
    it(`lesson ${i + 1} is a finished game with exactly one answer`, () => {
      expect(isUnique(stage)).toBe(true)
      expect(findSolution(stage)).toEqual(stage.solution)
      expect(winningCells(stage).size).toBe(3)
    })
  }

  it('without its given, lesson 3 would have two answers (so the given matters)', () => {
    expect(isUnique({ ...LESSONS[2].stage, givens: {} })).toBe(false)
  })

  it('the last lesson leads to a stage that exists', () => {
    expect(stages.packs.flatMap((p) => p.stages).some((s) => s.id === FIRST_STAGE)).toBe(true)
  })
})

describe('isFirstVisit', () => {
  const done = { x: { timeMs: 1, hints: 0 } }

  it('only for players who never opened it and have played nothing', () => {
    expect(isFirstVisit({ tutorialSeen: false }, {}, {})).toBe(true)
    expect(isFirstVisit({ tutorialSeen: true }, {}, {})).toBe(false)
    expect(isFirstVisit({ tutorialSeen: false }, done, {})).toBe(false)
    expect(isFirstVisit({ tutorialSeen: false }, {}, done)).toBe(false)
  })
})

describe('firstVisitHash', () => {
  const storage = (saved = {}) => {
    const items = new Map(Object.entries(saved))
    return { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) }
  }

  it('opens the tutorial once, on the home screen of a new player', () => {
    const store = storage()
    expect(firstVisitHash(true, store)).toBe('#/tutorial/1')
    expect(JSON.parse(store.getItem('drop-order:settings:v1')).tutorialSeen).toBe(true)
    expect(firstVisitHash(true, store)).toBeNull()
  })

  it('not for a link to another screen, and not for players who have played', () => {
    expect(firstVisitHash(false, storage())).toBeNull()
    const played = storage({ 'drop-order:progress:v3': '{"normal-4x4-01":{"timeMs":1000,"hints":0}}' })
    expect(firstVisitHash(true, played)).toBeNull()
    expect(played.getItem('drop-order:settings:v1')).toBeNull() // nothing saved for them
  })
})
