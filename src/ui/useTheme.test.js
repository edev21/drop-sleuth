import { describe, expect, it } from 'vitest'
import { resolveTheme } from './useTheme.js'

describe('resolveTheme', () => {
  it('Device follows the phone, Light and Dark ignore it', () => {
    expect(resolveTheme('device', true)).toBe('dark')
    expect(resolveTheme('device', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})
