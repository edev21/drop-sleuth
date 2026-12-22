// The player's settings, saved in the browser (localStorage) like progress.js.
//
// volume:    0 (no sound) to 1
// theme:     'device' (follow the phone), 'light' or 'dark'
// ruleCheck: mark numbers that break the rules (answers.js, ruleBreaks); one switch for all modes
// tutorialSeen: the tutorial was opened once (tutorial.js), so it isn't opened by itself again

const STORAGE_KEY = 'drop-order:settings:v1' // the old name on purpose, like the progress key

export const THEMES = ['device', 'light', 'dark']

export const DEFAULT_SETTINGS = { volume: 0.5, theme: 'device', ruleCheck: true, tutorialSeen: false }

/** Reads the settings. Never throws: anything broken or unknown gets its default. */
export function loadSettings(storage) {
  let saved
  try {
    saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    saved = {}
  }
  const { volume, theme, ruleCheck, tutorialSeen } = saved ?? {}
  return {
    volume: typeof volume === 'number' && Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_SETTINGS.volume,
    theme: THEMES.includes(theme) ? theme : DEFAULT_SETTINGS.theme,
    ruleCheck: typeof ruleCheck === 'boolean' ? ruleCheck : DEFAULT_SETTINGS.ruleCheck,
    tutorialSeen: tutorialSeen === true,
  }
}

/** Saves the settings. Does nothing if storage is unavailable (private mode, blocked, full). */
export function saveSettings(settings, storage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // not saving is better than crashing the game
  }
}
