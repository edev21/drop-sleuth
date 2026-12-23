import { describe, expect, it } from 'vitest'
import { openAppStorage } from './appStorage.js'
import { loadProgress, saveProgress } from './progress.js'

/** A stand-in for the Preferences plugin. `saved` is what is on the phone. */
function fakePreferences(saved = {}, broken = {}) {
  const answer = (name, value) => (broken[name] ? Promise.reject(new Error(name)) : Promise.resolve(value))
  return {
    saved,
    keys: () => answer('keys', { keys: Object.keys(saved) }),
    get: ({ key }) => answer('get', { value: saved[key] ?? null }),
    set: ({ key, value }) => {
      if (!broken.set) saved[key] = value
      return answer('set')
    },
    remove: ({ key }) => {
      if (!broken.remove) delete saved[key]
      return answer('remove')
    },
  }
}

describe('openAppStorage', () => {
  it('has everything the phone saved, ready to read at once', async () => {
    const storage = await openAppStorage(fakePreferences({ a: '1', b: '2' }))
    expect(storage.getItem('a')).toBe('1')
    expect(storage.getItem('b')).toBe('2')
    expect(storage.getItem('c')).toBe(null) // the same answer as localStorage
  })

  it('writes and removes on the phone too', async () => {
    const preferences = fakePreferences({ old: '1' })
    const storage = await openAppStorage(preferences)
    storage.setItem('new', '2')
    storage.removeItem('old')
    expect(storage.getItem('new')).toBe('2')
    expect(storage.getItem('old')).toBe(null)
    expect(preferences.saved).toEqual({ new: '2' })
  })

  it('keeps progress for the next start of the app', async () => {
    const preferences = fakePreferences()
    const progress = { 'normal-5x5-001': { timeMs: 65000, hints: 0 } }
    saveProgress(progress, await openAppStorage(preferences))
    expect(loadProgress(await openAppStorage(preferences))).toEqual(progress)
  })

  it('is null when the phone cannot be read, so an empty start never overwrites the progress there', async () => {
    expect(await openAppStorage(fakePreferences({ a: '1' }, { keys: true }))).toBe(null)
    expect(await openAppStorage(fakePreferences({ a: '1' }, { get: true }))).toBe(null)
  })

  it('goes on when a write fails', async () => {
    const storage = await openAppStorage(fakePreferences({ a: '1' }, { set: true, remove: true }))
    storage.setItem('b', '2')
    storage.removeItem('a')
    await new Promise((resolve) => setTimeout(resolve)) // an unhandled rejection would fail the test run
    expect(storage.getItem('b')).toBe('2')
  })
})
