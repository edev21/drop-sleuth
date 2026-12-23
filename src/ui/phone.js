// What only the Android app needs: its back button and the bars at the edges of the screen.
// In a browser nothing here does anything.
//
// The rest of the Android app is in android/ and capacitor.config.json. The room for the bars is
// CSS (--safe-top and friends in index.css).

import { App } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarType } from '@capacitor/core'

/** True in the Android app, false in a browser. */
export const inApp = () => Capacitor.isNativePlatform()

/**
 * One rule for the phone's back button: it closes an open window, or else does what the back arrow of
 * the screen does. So timed mode asks before leaving a run. The home screen has no arrow: leave the app.
 * page: the document, or a stand-in in tests.
 */
export function goBack(page, leaveApp) {
  const dialog = page.querySelector('dialog[open]')
  const arrow = page.querySelector('.back')
  if (dialog) dialog.close() // the same as Cancel (ConfirmDialog.jsx)
  else if (arrow) arrow.click()
  else leaveApp()
}

/** Called once, before the first render (main.jsx). */
export function listenToBackButton() {
  if (!inApp()) return
  // minimizeApp, not exitApp: the game stays open in the background, like other Android apps
  App.addListener('backButton', () => goBack(document, () => App.minimizeApp()))
}

/** Capacitor's name for the bar icons that can be seen on a 'light' or 'dark' page. */
export const barStyle = (theme) => (theme === 'dark' ? 'DARK' : 'LIGHT')

/**
 * The buttons at the bottom of the phone follow the game's theme, which can differ from the phone's.
 * The clock and battery at the top always lie on a dark strip (.app::before in index.css), so their
 * light colour is fixed in capacitor.config.json.
 */
export function paintNavigationBar(theme) {
  if (!inApp()) return
  SystemBars.setStyle({ bar: SystemBarType.NavigationBar, style: barStyle(theme) })
}
