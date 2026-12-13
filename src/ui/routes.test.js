import { describe, expect, it } from 'vitest'
import { randomSeed, readRoute } from './routes.js'

const HOME = { screen: 'home' }

describe('readRoute', () => {
  it('reads every screen', () => {
    expect(readRoute('#/mode/expert')).toEqual({ screen: 'mode', mode: 'expert' })
    expect(readRoute('#/stages/expert-7x7')).toEqual({ screen: 'stages', packId: 'expert-7x7' })
    expect(readRoute('#/stage/expert-7x7-03')).toEqual({ screen: 'stage', stageId: 'expert-7x7-03' })
    expect(readRoute('#/random/expert-10x10/42')).toEqual({ screen: 'random', packId: 'expert-10x10', seed: 42 })
  })

  it('goes home for an empty or unknown address', () => {
    for (const hash of ['', '#/', '#/nope/expert', '#/mode/easy', '#/stages/expert-3x3', '#/mode/toString']) {
      expect(readRoute(hash), hash).toEqual(HOME)
    }
  })

  it('goes home for a mode that is not in the app (Hard), so old links still open something', () => {
    for (const hash of ['#/mode/hard', '#/stages/hard-7x7', '#/random/hard-7x7/42']) {
      expect(readRoute(hash), hash).toEqual(HOME)
    }
  })

  it('goes home for a random stage without a usable seed', () => {
    for (const seed of ['', 'abc', '-1', '1.5', '4294967296']) {
      expect(readRoute(`#/random/expert-7x7/${seed}`), seed).toEqual(HOME)
    }
  })
})

describe('randomSeed', () => {
  it('always gives a seed that readRoute accepts', () => {
    for (const value of [0, 0.5, 1 - Number.EPSILON]) {
      const seed = randomSeed(() => value)
      expect(readRoute(`#/random/expert-7x7/${seed}`).seed).toBe(seed)
    }
  })
})
