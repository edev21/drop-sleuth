import { useEffect, useState } from 'react'
import { readRoute } from './routes.js'

/**
 * The current screen (see routes.js) and four ways to change it. The browser history stays as deep
 * as the screens are, so the phone's back button goes up one screen, like the back arrow.
 *
 *   open(hash)     one screen deeper
 *   replace(hash)  next to this one, e.g. the next stage
 *   jump(hash)     to another part of the app, in place of this screen. Forgets which screen this one
 *                  was opened from, so the back arrow then goes to the new screen's own parent.
 *   back(parent)   up one screen. If this screen was opened from a link there is nothing to go back
 *                  to, and `parent` takes its place.
 */
export function useRoute() {
  const [route, setRoute] = useState(() => readRoute(window.location.hash))

  // Back, forward, or a typed address. pushState and replaceState below don't fire this.
  useEffect(() => {
    const onHashChange = () => setRoute(readRoute(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // opened: the entry before this one is the parent screen. The browser keeps this with the entry,
  // also after a refresh.
  function open(hash) {
    window.history.pushState({ opened: true }, '', hash)
    setRoute(readRoute(hash))
  }

  function replace(hash) {
    window.history.replaceState(window.history.state, '', hash)
    setRoute(readRoute(hash))
  }

  function jump(hash) {
    window.history.replaceState(null, '', hash)
    setRoute(readRoute(hash))
  }

  function back(parent) {
    if (window.history.state?.opened) window.history.back()
    else replace(parent)
  }

  return { route, open, replace, jump, back }
}
