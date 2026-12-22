import { describe, expect, it } from 'vitest'
import { dailyAppMode, dailyLevel, dailyStats, dateOfDay, dayName, dayNumber, loadDaily, recordDaily, saveDaily, todayKey } from './daily.js'

describe('dates', () => {
  it('todayKey gives the local date', () => {
    expect(todayKey(new Date(2026, 11, 19, 23, 59))).toBe('2026-12-19')
    expect(todayKey(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01')
  })

  it('dayNumber and dateOfDay go both ways, across months and years', () => {
    expect(dayNumber('1970-01-02')).toBe(1)
    expect(dateOfDay(dayNumber('2026-12-31') + 1)).toBe('2027-01-01')
    expect(dateOfDay(dayNumber('2028-02-28') + 1)).toBe('2028-02-29')
  })

  it('dayName', () => {
    expect(dayName('2026-12-19')).toBe('Saturday 19 Dec')
    expect(dayName('2026-12-19', 'short')).toBe('Sat 19 Dec')
  })
})

describe('dailyLevel', () => {
  it('grows over the week, each size once with random and once with smart players', () => {
    const week = ['15', '16', '17', '18', '19', '20'].map((d) => dailyLevel(`2026-12-${d}`))
    expect(week).toEqual(['normal-6x6', 'expert-6x6', 'normal-7x7', 'expert-7x7', 'normal-8x8', 'expert-8x8'])
  })

  it('takes the colours of its players', () => {
    expect(dailyAppMode('expert-6x6')).toBe('smart')
    expect(dailyAppMode('normal-8x8')).toBe('normal')
  })

  it('Monday is 5×5, with players that swap every week', () => {
    expect(dailyLevel('2026-12-14')).toMatch(/-5x5$/)
    expect(dailyLevel('2026-12-21')).toMatch(/-5x5$/)
    expect(dailyLevel('2026-12-14')).not.toBe(dailyLevel('2026-12-21'))
    expect(dailyLevel('2026-12-14')).toBe(dailyLevel('2026-12-28'))
  })
})

describe('dailyStats', () => {
  const solved = (...dates) => Object.fromEntries(dates.map((d) => [d, { timeMs: 1000, hints: 0 }]))

  it('is all zero with nothing solved', () => {
    expect(dailyStats({}, '2026-12-19')).toEqual({ current: 0, best: 0, total: 0 })
  })

  it('counts the days in a row up to today', () => {
    expect(dailyStats(solved('2026-12-17', '2026-12-18', '2026-12-19'), '2026-12-19').current).toBe(3)
  })

  it('keeps the streak alive while today is not solved yet', () => {
    expect(dailyStats(solved('2026-12-17', '2026-12-18'), '2026-12-19').current).toBe(2)
  })

  it('a missed day ends the streak, but best and total remember', () => {
    const results = solved('2026-12-10', '2026-12-11', '2026-12-12', '2026-12-17')
    expect(dailyStats(results, '2026-12-19')).toEqual({ current: 0, best: 3, total: 4 })
    expect(dailyStats(results, '2026-12-18')).toEqual({ current: 1, best: 3, total: 4 })
  })

  it('runs across the new year', () => {
    expect(dailyStats(solved('2026-12-31', '2027-01-01'), '2027-01-01').current).toBe(2)
  })
})

describe('results', () => {
  it('recordDaily keeps the best run of a date', () => {
    const once = recordDaily({}, '2026-12-19', { timeMs: 5000, hints: 1 })
    expect(recordDaily(once, '2026-12-19', { timeMs: 9000, hints: 0 })).toEqual({ '2026-12-19': { timeMs: 9000, hints: 0 } })
    expect(recordDaily(once, '2026-12-19', { timeMs: 9000, hints: 2 })).toBe(once)
  })

  it('loads what was saved and drops anything broken', () => {
    const storage = new Map()
    const stand = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) }
    saveDaily({ '2026-12-19': { timeMs: 1000, hints: 0 }, nope: { timeMs: 1, hints: 0 }, '2026-12-18': 5 }, stand)
    expect(loadDaily(stand)).toEqual({ '2026-12-19': { timeMs: 1000, hints: 0 } })
    stand.setItem('drop-order:daily:v1', '{broken')
    expect(loadDaily(stand)).toEqual({})
  })
})
