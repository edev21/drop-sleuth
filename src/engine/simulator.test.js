import { describe, expect, it } from 'vitest'
import { colorOfTurn, fromLabel, parsePuzzle } from './board.js'
import { LEVELS } from './levels.js'
import { createRandom } from './random.js'
import { buildLines, completesLine } from './shapes.js'
import { playGame } from './simulator.js'
import { countSolutions } from './solver.js'

const settingsOf = ({ width, height, shape, mods }) => ({ width, height, shape, mods })

/** Plays games for seeds 1..count and returns the ones that ended with a win. */
function finishedGames(level, count) {
  const games = []
  for (let seed = 1; seed <= count; seed++) {
    const game = playGame({ ...settingsOf(level), random: createRandom(seed) })
    if (game) games.push(game)
  }
  return games
}

describe('playGame', () => {
  for (const level of Object.values(LEVELS)) {
    describe(`${level.name} settings`, () => {
      const games = finishedGames(level, 40)

      it('plays at least some games to a win', () => {
        expect(games.length).toBeGreaterThan(0)
      })

      it('replaying the order rebuilds the board, alternating colours from Red', () => {
        for (const game of games) {
          const heights = Array(level.width).fill(0)
          game.order.forEach((label, i) => {
            const { col, row } = fromLabel(label)
            expect(row).toBe(heights[col]) // gravity: lands on the lowest empty cell
            expect(game.columns[col][row]).toBe(colorOfTurn(i + 1))
            heights[col]++
          })
          expect(heights).toEqual(game.columns.map((c) => c.length))
        }
      })

      it('ends on the first move that completes a line', () => {
        const lineSet = buildLines(level.width, level.height, level.shape)
        for (const game of games) {
          const heights = Array(level.width).fill(0)
          game.order.forEach((label, i) => {
            const { col } = fromLabel(label)
            const isLast = i === game.order.length - 1
            expect(completesLine(lineSet, game.columns, heights, col, colorOfTurn(i + 1))).toBe(isLast)
            heights[col]++
          })
        }
      })

      it('produces boards that pass parsePuzzle', () => {
        for (const game of games) {
          expect(() => parsePuzzle({ ...settingsOf(level), columns: game.columns })).not.toThrow()
        }
      })

      // The solver must agree that the real game is a valid order: pinning every token to its real
      // turn leaves exactly that one.
      it('the solver accepts the real order as valid', () => {
        for (const game of games) {
          const givens = Object.fromEntries(game.order.map((label, i) => [label, i + 1]))
          expect(countSolutions({ ...settingsOf(level), columns: game.columns, givens })).toBe(1)
        }
      })
    })
  }

  it('Hard-mode games never miss a win (the solver checks the Hard rule)', () => {
    // Under ['hard'], a game where a player skipped a winning drop would count as 0.
    const level = LEVELS['hard-5x5']
    for (const game of finishedGames(level, 40)) {
      const givens = Object.fromEntries(game.order.map((label, i) => [label, i + 1]))
      expect(countSolutions({ ...settingsOf(level), columns: game.columns, givens })).toBe(1)
    }
  })

  it('returns null for a draw', () => {
    // No line of 3 fits on a 2x2 board, so every game is a draw
    const game = playGame({ width: 2, height: 2, shape: 'line3', mods: [], random: createRandom(1) })
    expect(game).toBeNull()
  })

  it('plays the same game for the same seed', () => {
    const settings = settingsOf(LEVELS['normal-4x4'])
    const a = playGame({ ...settings, random: createRandom(123) })
    const b = playGame({ ...settings, random: createRandom(123) })
    expect(a).toEqual(b)
  })
})

describe('playGame with a prefix', () => {
  const level = LEVELS['hard-5x5']
  const columnsOf = (game) => game.order.map((label) => fromLabel(label).col)

  it('replays the prefix moves first, then plays on', () => {
    const game = playGame({ ...settingsOf(level), random: createRandom(11) })
    const prefix = columnsOf(game).slice(0, 6)
    const replayed = playGame({ ...settingsOf(level), prefix, random: createRandom(999) })
    expect(replayed.order.slice(0, 6)).toEqual(game.order.slice(0, 6))
  })

  it('a prefix of the whole game but the last move gives back a finished game', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const game = playGame({ ...settingsOf(level), random: createRandom(seed) })
      if (!game) continue
      const prefix = columnsOf(game).slice(0, -1)
      const replayed = playGame({ ...settingsOf(level), prefix, random: createRandom(seed + 100) })
      expect(replayed.order.slice(0, -1)).toEqual(game.order.slice(0, -1))
      expect(replayed.order.length).toBeGreaterThanOrEqual(game.order.length)
    }
  })

  it('no prefix plays exactly as before (same seed, same game)', () => {
    const a = playGame({ ...settingsOf(level), random: createRandom(5) })
    const b = playGame({ ...settingsOf(level), prefix: [], random: createRandom(5) })
    expect(b).toEqual(a)
  })
})
