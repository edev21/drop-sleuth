import { describe, expect, it } from 'vitest'
import {
  APP_MODES,
  extraGivensFor,
  LEVELS,
  makeLevel,
  maxExtraTokensFor,
  minTokensFor,
  PACK_LEVELS,
  SEARCH_FROM_SIZE,
  searchFor,
} from './levels.js'

describe('size formulas', () => {
  it('minimum tokens: half the board, rounded up', () => {
    expect([4, 5, 6, 7, 8, 9, 10].map((n) => minTokensFor(n, n))).toEqual([8, 13, 18, 25, 32, 41, 50])
  })

  it('extra tokens: about 12% of the board, growing with size', () => {
    expect([4, 5, 6, 7, 8, 9, 10, 12].map((n) => maxExtraTokensFor(n, n))).toEqual([2, 3, 4, 6, 8, 10, 12, 18])
  })

  it('extra givens: extra tokens × size / 15, rounded up', () => {
    expect([0, 1, 2].map((e) => extraGivensFor(e, 7, 7))).toEqual([0, 1, 1])
    expect([0, 1, 2, 3, 8].map((e) => extraGivensFor(e, 8, 8))).toEqual([0, 1, 2, 2, 5])
    expect(extraGivensFor(5, 10, 10)).toBe(4) // a future size: ceil(5 × 10 / 15)
  })

  it('makeLevel fills in the variety settings', () => {
    expect(makeLevel('hard', 8)).toMatchObject({ maxExtraTokens: 8, pickDirection: true })
    expect(makeLevel('normal', 4)).toMatchObject({ maxExtraTokens: 2, pickDirection: true })
    expect(makeLevel('normal', 10)).toMatchObject({ minTokens: 50, maxExtraTokens: 12, pickDirection: true })
  })
})

describe('givens caps', () => {
  const caps = (mode) => [4, 5, 6, 7, 8, 9, 10].map((size) => makeLevel(mode, size).maxGivens)

  it('grow with the board, and Normal gets a few more on 9x9 and 10x10', () => {
    expect(caps('hard')).toEqual([2, 3, 4, 7, 10, 14, 19])
    expect(caps('expert')).toEqual(caps('hard'))
    expect(caps('normal')).toEqual([2, 3, 4, 7, 10, 15, 22])
  })
})

describe('what is in the app', () => {
  const packs = (appMode) => PACK_LEVELS.filter((level) => level.appMode === appMode)

  it('three modes: Easy, Normal and Smart players', () => {
    expect(Object.keys(APP_MODES)).toEqual(['easy', 'normal', 'smart'])
  })

  it('Easy: 20 stages each of 4x4 with random players, smart players, and the 2x2 square', () => {
    expect(packs('easy').map((level) => [level.name, level.shape, level.stageCount])).toEqual([
      ['normal-4x4', 'line3', 20],
      ['expert-4x4', 'line3', 20],
      ['normal-4x4-square', 'square2x2', 20],
    ])
  })

  it('Normal and Smart players: 60 stages each of 5x5 to 10x10', () => {
    const sizes = [5, 6, 7, 8, 9, 10]
    expect(packs('normal').map((level) => level.name)).toEqual(sizes.map((n) => `normal-${n}x${n}`))
    expect(packs('smart').map((level) => level.name)).toEqual(sizes.map((n) => `expert-${n}x${n}`))
    for (const level of [...packs('normal'), ...packs('smart')]) expect(level.stageCount, level.name).toBe(60)
  })

  it('Hard only exists in the engine', () => {
    expect(PACK_LEVELS.some((level) => level.mode === 'hard')).toBe(false)
    expect(LEVELS['hard-5x5'].mods).toEqual(['hard'])
  })
})

describe('levels with another win shape', () => {
  it('the 2x2 square on 4x4 gets its own name and no line direction', () => {
    expect(LEVELS['normal-4x4-square']).toMatchObject({ mode: 'normal', width: 4, shape: 'square2x2', pickDirection: false })
  })
})

describe('searchFor', () => {
  it('random games below SEARCH_FROM_SIZE, a search from it up', () => {
    expect(searchFor(SEARCH_FROM_SIZE - 1)).toBeUndefined()
    expect(searchFor(SEARCH_FROM_SIZE)).toMatchObject({ method: 'bestFirst' })
  })

  it('one setting for every size and mode', () => {
    for (const size of [6, 7, 8, 9, 10, 12]) expect(searchFor(size)).toEqual(searchFor(SEARCH_FROM_SIZE))
    expect(makeLevel('hard', 9).search).toEqual(makeLevel('normal', 9).search)
  })
})

describe('modes', () => {
  it('each mode adds one rule to the one before', () => {
    expect(makeLevel('normal', 5).mods).toEqual([])
    expect(makeLevel('hard', 5).mods).toEqual(['hard'])
    expect(makeLevel('expert', 5).mods).toEqual(['hard', 'block'])
  })
})
