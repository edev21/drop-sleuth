// Where the Android app saves: Capacitor's Preferences (Android's own app storage). Capacitor advises
// it over localStorage, which a phone may clear when it runs low on space. The website keeps localStorage.
//
// Preferences answers later (promises), but the game reads its storage at once. So everything is read
// one time before the first render, and after that kept in memory: reads come from there, writes go to both.

/**
 * A stand-in for localStorage with the three functions the game uses.
 * preferences: the Preferences plugin, or a stand-in in tests.
 * Null when reading fails, like a blocked localStorage: the game then works but saves nothing. Starting
 * empty instead would write an empty progress over the real one.
 */
export async function openAppStorage(preferences) {
  const memory = new Map()
  try {
    const { keys } = await preferences.keys()
    const saved = await Promise.all(keys.map((key) => preferences.get({ key })))
    keys.forEach((key, i) => memory.set(key, saved[i].value))
  } catch {
    return null
  }

  const ignore = () => {} // a failed write: not saving is better than crashing the game (progress.js)
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem(key, value) {
      memory.set(key, value)
      preferences.set({ key, value }).catch(ignore)
    },
    removeItem(key) {
      memory.delete(key)
      preferences.remove({ key }).catch(ignore)
    },
  }
}
