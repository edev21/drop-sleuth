import { describe, expect, it } from 'vitest'
import { createRandom } from './random.js'

describe('createRandom', () => {
  it('gives the same sequence for the same seed', () => {
    const a = createRandom(42)
    const b = createRandom(42)
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next())
  })

  it('gives different sequences for different seeds', () => {
    const a = createRandom(1)
    const b = createRandom(2)
    const same = Array.from({ length: 20 }, () => a.next() === b.next()).filter(Boolean)
    expect(same.length).toBeLessThan(20)
  })

  it('next() stays in [0, 1)', () => {
    const r = createRandom(7)
    for (let i = 0; i < 1000; i++) {
      const x = r.next()
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    }
  })

  it('int(n) stays in 0..n-1 and reaches every value', () => {
    const r = createRandom(3)
    const seen = new Set()
    for (let i = 0; i < 1000; i++) {
      const x = r.int(5)
      expect(Number.isInteger(x)).toBe(true)
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(5)
      seen.add(x)
    }
    expect(seen.size).toBe(5)
  })

  it('pick(list) returns an item from the list', () => {
    const r = createRandom(9)
    const list = ['a', 'b', 'c']
    for (let i = 0; i < 50; i++) expect(list).toContain(r.pick(list))
  })

  it('rejects a seed that is not an integer', () => {
    expect(() => createRandom(1.5)).toThrow()
    expect(() => createRandom('abc')).toThrow()
  })
})
