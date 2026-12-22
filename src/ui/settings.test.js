import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings.js'

/** A stand-in for window.localStorage. */
function fakeStorage(items = {}) {
  return {
    getItem: (key) => items[key] ?? null,
    setItem: (key, value) => {
      items[key] = value
    },
  }
}

describe('settings', () => {
  it('starts at half volume, the device theme, the rule checker on and the tutorial not seen', () => {
    expect(DEFAULT_SETTINGS).toEqual({ volume: 0.5, theme: 'device', ruleCheck: true, tutorialSeen: false })
    expect(loadSettings(fakeStorage())).toEqual(DEFAULT_SETTINGS)
  })

  it('saves and loads', () => {
    const storage = fakeStorage()
    saveSettings({ volume: 0.2, theme: 'dark', ruleCheck: false, tutorialSeen: true }, storage)
    expect(loadSettings(storage)).toEqual({ volume: 0.2, theme: 'dark', ruleCheck: false, tutorialSeen: true })
  })

  it('uses the default for a broken or unknown value, and keeps the others', () => {
    const load = (saved) => loadSettings(fakeStorage({ 'drop-order:settings:v1': saved }))
    expect(load('{not json')).toEqual(DEFAULT_SETTINGS)
    expect(load('{"volume":0.3,"theme":"purple"}')).toEqual({ volume: 0.3, theme: 'device', ruleCheck: true, tutorialSeen: false })
    expect(load('{"volume":"loud","theme":"light"}')).toEqual({ volume: 0.5, theme: 'light', ruleCheck: true, tutorialSeen: false })
    expect(load('{"volume":7}').volume).toBe(1)
    expect(load('{"volume":-1}').volume).toBe(0)
    expect(load('{"ruleCheck":"no"}').ruleCheck).toBe(true)
  })

  it('reads settings saved before the rule checker and the tutorial existed', () => {
    const old = loadSettings(fakeStorage({ 'drop-order:settings:v1': '{"volume":0.8,"theme":"dark"}' }))
    expect(old).toEqual({ volume: 0.8, theme: 'dark', ruleCheck: true, tutorialSeen: false })
  })

  it('works without storage at all', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(() => saveSettings(DEFAULT_SETTINGS, null)).not.toThrow()
  })
})
