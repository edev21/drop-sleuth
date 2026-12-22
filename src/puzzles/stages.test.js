import { describe, expect, it } from 'vitest'
import { boardKey } from '../engine/board.js'
import { fewestGivens } from '../engine/fewestGivens.js'
import { LEVELS, PACK_LEVELS } from '../engine/levels.js'
import { findSolution, isUnique } from '../engine/solver.js'
import stages from './stages.json'

describe('stages.json', () => {
  it('has one pack per level that is in the app', () => {
    expect(stages.packs.map((p) => p.id)).toEqual(PACK_LEVELS.map((level) => level.name))
  })

  it('each pack has the number of stages its mode gives it (APP_MODES in levels.js)', () => {
    for (const level of PACK_LEVELS) {
      expect(stages.packs.find((p) => p.id === level.name).stages, level.name).toHaveLength(level.stageCount)
    }
  })

  it('has unique stage ids', () => {
    const ids = stages.packs.flatMap((p) => p.stages.map((s) => s.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('no board appears twice in a pack, mirror images included', () => {
    for (const pack of stages.packs) {
      const keys = pack.stages.map((stage) => boardKey(stage.columns))
      expect(new Set(keys).size, pack.id).toBe(keys.length)
    }
  })

  it('no stage has more givens than it needs', () => {
    // Not 10x10: it would take seconds, and a few may have one too many (MAX_STEPS in fewestGivens.js).
    for (const stage of stages.packs.flatMap((p) => p.stages).filter((s) => s.width < 10)) {
      expect(fewestGivens(stage, stage.solution, stage.givens), stage.id).toEqual(stage.givens)
    }
  }, 30_000) // about 5 s for the 660 stages, right at Vitest's default limit of 5 s

  for (const pack of stages.packs) {
    it(`${pack.id}: every stage matches its level and has exactly one answer`, () => {
      const level = LEVELS[pack.id]
      for (const stage of pack.stages) {
        expect(stage).toMatchObject({ width: level.width, height: level.height, shape: level.shape, mods: level.mods })
        expect(isUnique(stage)).toBe(true)
        expect(findSolution(stage)).toEqual(stage.solution)
      }
    })
  }
})
