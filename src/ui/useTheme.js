// Light or dark. index.css has the dark colours under :root[data-theme='dark'], so the theme is
// whatever <html data-theme> says. The player's setting is 'device', 'light' or 'dark'
// (settings.js); 'device' follows the phone, also when the phone switches while the game is open.

import { useEffect } from 'react'
import { paintNavigationBar } from './phone.js'

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

/** 'light' or 'dark' for a setting. prefersDark: what the phone wants. */
export const resolveTheme = (theme, prefersDark) => (theme === 'device' ? (prefersDark ? 'dark' : 'light') : theme)

/** Sets <html data-theme>, and in the Android app the bar at the bottom. main.jsx calls it once before the first render, so nothing flashes. */
export function applyTheme(theme) {
  const resolved = resolveTheme(theme, darkQuery()?.matches ?? false)
  document.documentElement.dataset.theme = resolved
  paintNavigationBar(resolved)
}

/** Keeps <html data-theme> in step with the setting. */
export function useTheme(theme) {
  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'device') return
    const query = darkQuery()
    const onChange = () => applyTheme(theme)
    query?.addEventListener('change', onChange)
    return () => query?.removeEventListener('change', onChange)
  }, [theme])
}
