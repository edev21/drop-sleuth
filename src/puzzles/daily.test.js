import { describe, expect, it } from 'vitest'
import { boardKey } from '../engine/board.js'
import { LEVELS } from '../engine/levels.js'
import { findSolution, isUnique } from '../engine/solver.js'
import { dailyLevel, dateOfDay, dayNumber } from '../ui/daily.js'
import daily from './daily.json'
import stages from './stages.json'

const { days } = daily

describe('daily.json', () => {
  it('has one puzzle per date, with no gaps', () => {
    const first = dayNumber(days[0].date)
    expect(days.map((day) => day.date)).toEqual(days.map((_, i) => dateOfDay(first + i)))
  })

  it('reaches at least the end of 2027 (move LAST in generate-daily.js to add days)', () => {
    expect(days.at(-1).date >= '2027-12-31').toBe(true)
  })

  it('ids are daily-<date>', () => {
    for (const day of days) expect(day.id).toBe(`daily-${day.date}`)
  })

  it('no board is a stage or another day, mirror images included', () => {
    const stageKeys = new Set(stages.packs.flatMap((p) => p.stages).map((s) => boardKey(s.columns)))
    const keys = days.map((day) => boardKey(day.columns))
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.filter((key) => stageKeys.has(key))).toEqual([])
  })

  it('every day has the level its weekday gives, and exactly one answer', () => {
    for (const day of days) {
      expect(day.level, day.date).toBe(dailyLevel(day.date))
      const level = LEVELS[day.level]
      expect(day).toMatchObject({ width: level.width, height: level.height, shape: level.shape, mods: level.mods })
      expect(isUnique(day), day.date).toBe(true)
      expect(findSolution(day)).toEqual(day.solution)
    }
  }, 60_000)
})
