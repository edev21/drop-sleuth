import { describe, expect, it } from 'vitest'
import { fromLabel, logInterleavings } from './board.js'
import { bestFirstGames, bestOfPool, fitsTarget, gameSource, growToTarget, randomGames } from './gameSources.js'
import { getLines, winDirections } from './shapes.js'
import { createRandom } from './random.js'
import { countSolutions, turnCounts } from './solver.js'

const hard6 = { width: 6, height: 6, shape: 'line4', mods: ['hard'], minTokens: 18, direction: 'any' }
const normal6 = { ...hard6, mods: [] }
const take = (source, n) => Array.from({ length: n }, () => source.next().value)
/** Climbing on its own: best-first with one candidate. */
const climbedGames = (settings, random, climbSteps) =>
  bestFirstGames(settings, random, { candidates: 1, check: 1, climbSteps, maxReplay: 10 })
const mergesOf = (game) => logInterleavings(game.columns.map((column) => column.length))

/** Is the real order a valid answer under the rules? Pins every token to its real turn. */
function isLegalGame(settings, game) {
  const givens = Object.fromEntries(game.order.map((label, i) => [label, i + 1]))
  const { width, height, shape, mods } = settings
  return countSolutions({ id: 't', width, height, shape, mods, columns: game.columns, givens }) === 1
}

describe('randomGames', () => {
  it('gives the same games for the same seed', () => {
    expect(take(randomGames(normal6, createRandom(1)), 5)).toEqual(take(randomGames(normal6, createRandom(1)), 5))
  })
})

describe('bestFirstGames', () => {
  const games = take(bestFirstGames(normal6, createRandom(2), { candidates: 200, check: 10 }), 10)

  it('hands out half-full games, lowest merge count first', () => {
    const merges = games.map(mergesOf)
    for (const game of games) expect(game.order.length).toBeGreaterThanOrEqual(18)
    expect(merges).toEqual([...merges].sort((a, b) => a - b))
  })

  it('beats random half-full games on merge count', () => {
    const random = take(randomGames(normal6, createRandom(2)), 2000).filter((g) => g && g.order.length >= 18)
    const average = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
    expect(average(games.map(mergesOf))).toBeLessThan(average(random.map(mergesOf)))
  })

  it('is reproducible', () => {
    expect(take(bestFirstGames(normal6, createRandom(2), { candidates: 200, check: 10 }), 10)).toEqual(games)
  })
})

describe('bestFirstGames with climbing', () => {
  const options = { candidates: 200, check: 10, climbSteps: 100, maxReplay: 10 }
  const climbed = take(bestFirstGames(normal6, createRandom(2), options), 10)
  const plain = take(bestFirstGames(normal6, createRandom(2), { candidates: 200, check: 10 }), 10)

  it('hands out legal half-full games', () => {
    for (const game of climbed) {
      expect(game.order.length).toBeGreaterThanOrEqual(18)
      expect(isLegalGame(normal6, game)).toBe(true)
    }
  })

  it('climbing each pick lowers the merge count further', () => {
    const sum = (gs) => gs.reduce((total, g) => total + mergesOf(g), 0)
    expect(sum(climbed)).toBeLessThan(sum(plain))
  })

  it('is reproducible', () => {
    expect(take(bestFirstGames(normal6, createRandom(2), options), 10)).toEqual(climbed)
  })
})

describe('climbing without best-first', () => {
  const games = take(climbedGames(hard6, createRandom(3), 100), 8)

  it('hands out half-full games', () => {
    for (const game of games) expect(game.order.length).toBeGreaterThanOrEqual(18)
  })

  it('replayed games are still legal Hard games (players never miss a win)', () => {
    for (const game of games) expect(isLegalGame(hard6, game)).toBe(true)
  })

  it('climbing lowers the merge count compared with no climbing', () => {
    const flat = take(climbedGames(hard6, createRandom(3), 0), 8)
    const sum = (gs) => gs.reduce((total, g) => total + mergesOf(g), 0)
    expect(sum(games)).toBeLessThan(sum(flat))
  })

  it('is reproducible', () => {
    expect(take(climbedGames(hard6, createRandom(3), 100), 8)).toEqual(games)
  })
})

describe('growToTarget', () => {
  // Random play finds about 1 such game in thousands.
  const hard8 = { width: 8, height: 8, shape: 'line4', mods: ['hard'], minTokens: 40, direction: 'V' }
  const lineSet = getLines(8, 8, 'line4')

  it('reaches a target that random play almost never hits, with a legal game', () => {
    const random = createRandom(9)
    for (let i = 0; i < 3; i++) {
      const game = growToTarget(hard8, random)
      expect(fitsTarget(game, hard8)).toBe(true)
      expect(isLegalGame(hard8, game)).toBe(true)
    }
  })

  it('wins in the target direction', () => {
    const game = growToTarget(hard8, createRandom(10))
    const { col, row } = fromLabel(game.order.at(-1))
    expect(winDirections(lineSet, game.columns, col, row).has('V')).toBe(true)
  })

  it('is reproducible', () => {
    expect(growToTarget(hard8, createRandom(11))).toEqual(growToTarget(hard8, createRandom(11)))
  })
})

describe('targets', () => {
  const lineSet = getLines(6, 6, 'line4')
  const directionsOf = (game) => {
    const { col, row } = fromLabel(game.order.at(-1))
    return winDirections(lineSet, game.columns, col, row)
  }

  for (const direction of ['H', 'V', 'D']) {
    it(`climbing and best-first only hand out games won by a ${direction} line`, () => {
      const climbed = take(climbedGames({ ...hard6, direction }, createRandom(5), 50), 4)
      const best = take(bestFirstGames({ ...normal6, direction }, createRandom(5), { candidates: 50, check: 4, climbSteps: 20 }), 4)
      for (const game of [...climbed, ...best]) expect(directionsOf(game).has(direction)).toBe(true)
    })
  }

  it('a higher token target gives bigger games', () => {
    const games = take(climbedGames({ ...hard6, minTokens: 20 }, createRandom(6), 50), 4)
    for (const game of games) expect(game.order.length).toBeGreaterThanOrEqual(20)
  })

  it('fitsTarget rejects draws, short games and wrong directions', () => {
    const game = take(climbedGames({ ...hard6, direction: 'V' }, createRandom(7), 10), 1)[0]
    expect(fitsTarget(game, { ...hard6, direction: 'V' })).toBe(true)
    expect(fitsTarget(null, hard6)).toBe(false)
    expect(fitsTarget(game, { ...hard6, minTokens: game.order.length + 1 })).toBe(false)
    const other = directionsOf(game).has('H') ? 'D' : 'H'
    if (!directionsOf(game).has(other)) expect(fitsTarget(game, { ...hard6, direction: other })).toBe(false)
  })

  it('gameSource passes the target on', () => {
    const level = { ...hard6, search: { method: 'bestFirst', candidates: 1, check: 1, climbSteps: 20 } }
    const games = take(gameSource(level, createRandom(8), { minTokens: 19, direction: 'D' }), 3)
    for (const game of games) {
      expect(game.order.length).toBeGreaterThanOrEqual(19)
      expect(directionsOf(game).has('D')).toBe(true)
    }
  })
})

describe('gameSource', () => {
  it('picks the source from the level search setting', () => {
    const level = { ...normal6, search: { method: 'bestFirst', candidates: 50, check: 5 } }
    expect(take(gameSource(level, createRandom(4)), 5)).toEqual(take(bestFirstGames(normal6, createRandom(4), level.search), 5))
  })

  it('uses random games without a search setting', () => {
    expect(take(gameSource(normal6, createRandom(4)), 5)).toEqual(take(randomGames(normal6, createRandom(4)), 5))
  })

  it('throws for an unknown method', () => {
    expect(() => gameSource({ ...normal6, search: { method: 'magic' } }, createRandom(1))).toThrow(/magic/)
  })
})

describe('bestOfPool', () => {
  it('hands out the game with the fewest orders left after one given', () => {
    const settings = { width: 6, height: 6, shape: 'line4', mods: ['hard'], minTokens: 18, direction: 'any' }
    const random = createRandom(3)
    const pool = Array.from({ length: 5 }, () => growToTarget(settings, random))
    const leftAfterOne = ({ columns, order }) => {
      const { counts } = turnCounts({ ...settings, columns, givens: {} })
      return Math.min(...order.map((label, i) => counts[label][i + 1]))
    }
    const picked = bestOfPool(pool.values(), { pool: 5 }, settings, random).next().value
    // The estimate may mix up two games that are nearly equal, so: at most 2× the real best
    expect(leftAfterOne(picked)).toBeLessThanOrEqual(2 * Math.min(...pool.map(leftAfterOne)))
  })

  it('hands out the next best games of a pool before it starts a new one', () => {
    const settings = { width: 6, height: 6, shape: 'line4', mods: [], minTokens: 18, direction: 'any' }
    const random = createRandom(4)
    let asked = 0
    const games = { next: () => ({ value: growToTarget(settings, random), asked: asked++ }) }
    const source = bestOfPool(games, { pool: 4, tries: 2 }, settings, random)
    const [first, second] = take(source, 2)
    expect(asked).toBe(4) // both from the first pool
    expect(first).not.toEqual(second)
    take(source, 1)
    expect(asked).toBe(8)
  })
})
