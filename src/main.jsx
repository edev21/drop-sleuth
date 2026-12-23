import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Preferences } from '@capacitor/preferences'
// Fonts ship with the app (no font server), so they also work offline.
// The "opsz" version draws large titles finer than small text.
import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource-variable/newsreader/opsz-italic.css' // pencil numbers
import '@fontsource-variable/instrument-sans/wght.css'
import './index.css'
import App from './ui/App.jsx'
import { openAppStorage } from './ui/appStorage.js'
import { inApp, listenToBackButton } from './ui/phone.js'
import { browserStorage } from './ui/progress.js'
import { readRoute } from './ui/routes.js'
import { loadSettings } from './ui/settings.js'
import { firstVisitHash } from './ui/tutorial.js'
import { applyTheme } from './ui/useTheme.js'

// Read before the first render: the theme and the first visit below need it
const storage = inApp() ? await openAppStorage(Preferences) : browserStorage()

// The saved theme before the first render, so a dark-mode player never sees a light flash
applyTheme(loadSettings(storage).theme)

// A first visit opens the tutorial instead of the home screen, once (tutorial.js)
const tutorial = firstVisitHash(readRoute(window.location.hash).screen === 'home', storage)
if (tutorial) window.history.replaceState(null, '', tutorial)

listenToBackButton() // only in the Android app

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App storage={storage} />
  </StrictMode>,
)
