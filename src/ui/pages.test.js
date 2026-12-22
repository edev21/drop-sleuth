import { describe, expect, it } from 'vitest'
import { PAGE_SIZE, pageCount, pageOf, stagesOnPage } from './pages.js'

const stages = (n) => Array.from({ length: n }, (_, i) => `stage ${i + 1}`)

describe('pages of stages', () => {
  it('20 stages per page', () => {
    expect(PAGE_SIZE).toBe(20)
    expect([1, 20, 21, 60].map(pageCount)).toEqual([1, 1, 2, 3])
  })

  it('finds the page of a stage number (1-based)', () => {
    expect([1, 20, 21, 40, 41, 60].map(pageOf)).toEqual([1, 1, 2, 2, 3, 3])
  })

  it('gives the stages of one page with their numbers', () => {
    expect(stagesOnPage(stages(60), 2)[0]).toEqual({ stage: 'stage 21', number: 21 })
    expect(stagesOnPage(stages(60), 3)).toHaveLength(20)
    expect(stagesOnPage(stages(45), 3).map((s) => s.number)).toEqual([41, 42, 43, 44, 45])
  })
})
