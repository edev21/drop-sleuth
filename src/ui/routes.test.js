import { describe, expect, it } from 'vitest'
import { readRoute, stagesHash } from './routes.js'

const HOME = { screen: 'home' }

describe('readRoute', () => {
  it('reads every screen', () => {
    expect(readRoute('#/mode/smart')).toEqual({ screen: 'mode', mode: 'smart' })
    expect(readRoute('#/stages/expert-7x7')).toEqual({ screen: 'stages', packId: 'expert-7x7', page: 1 })
    expect(readRoute('#/stage/expert-7x7-003')).toEqual({ screen: 'stage', stageId: 'expert-7x7-003' })
    expect(readRoute('#/timed/normal-5x5')).toEqual({ screen: 'timed', packId: 'normal-5x5' })
    expect(readRoute('#/settings')).toEqual({ screen: 'settings' })
    expect(readRoute('#/about')).toEqual({ screen: 'about' })
    expect(readRoute('#/daily')).toEqual({ screen: 'daily' })
    expect(readRoute('#/tutorial/3')).toEqual({ screen: 'tutorial', lesson: 3 })
    expect(readRoute('#/tutorial')).toEqual({ screen: 'tutorial', lesson: 1 })
    expect(readRoute('#/tutorial/9')).toEqual({ screen: 'tutorial', lesson: 1 })
  })

  it('reads the page of a stage list', () => {
    expect(readRoute('#/stages/expert-7x7/3')).toEqual({ screen: 'stages', packId: 'expert-7x7', page: 3 })
  })

  it('shows page 1 for a page the pack does not have', () => {
    // expert-7x7 has 60 stages (3 pages), normal-4x4 has 20 (1 page)
    for (const hash of ['#/stages/expert-7x7/4', '#/stages/expert-7x7/0', '#/stages/expert-7x7/x', '#/stages/normal-4x4/2']) {
      expect(readRoute(hash).page, hash).toBe(1)
    }
  })

  it('goes home for an empty or unknown address', () => {
    for (const hash of ['', '#/', '#/nope/expert', '#/mode/expert', '#/stages/expert-3x3', '#/mode/toString', '#/timed/nope']) {
      expect(readRoute(hash), hash).toEqual(HOME)
    }
  })

  it('goes home for old addresses: Hard, and random stages (no longer in the app)', () => {
    for (const hash of ['#/mode/hard', '#/stages/hard-7x7', '#/random/expert-7x7/42']) {
      expect(readRoute(hash), hash).toEqual(HOME)
    }
  })
})

describe('stagesHash', () => {
  it('leaves out page 1', () => {
    expect(stagesHash('normal-5x5')).toBe('#/stages/normal-5x5')
    expect(stagesHash('normal-5x5', 1)).toBe('#/stages/normal-5x5')
    expect(stagesHash('normal-5x5', 2)).toBe('#/stages/normal-5x5/2')
  })
})
