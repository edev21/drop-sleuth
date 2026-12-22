// The address bar decides which screen is shown:
//
//   #/                         home: one button per mode
//   #/mode/<mode>              that mode's packs (board sizes)
//   #/stages/<pack>/<page>     one page of a pack's stages, e.g. expert-7x7/2 (no page: page 1)
//   #/stage/<id>               play that stage
//   #/timed/<pack>             timed mode of that pack (timed.js)
//   #/daily                    today's daily puzzle (daily.js)
//   #/tutorial/<1-3>           a lesson of the tutorial (tutorial.js; no number: lesson 1)
//   #/settings                 volume and theme
//   #/about                    version and credits (opened from settings)
//
// So every screen can be bookmarked and refreshed. Moving between screens: useRoute.js.

import { APP_MODES, PACK_LEVELS } from '../engine/levels.js'
import { pageCount } from './pages.js'
import { LESSONS } from './tutorial.js'

const HOME = { screen: 'home' }

/** Reads the hash into { screen, ... }. Anything unknown falls back to the home screen. */
export function readRoute(hash) {
  const [, screen, id, page] = hash.split('/')
  if (screen === 'mode' && Object.hasOwn(APP_MODES, id)) return { screen, mode: id }
  const pack = PACK_LEVELS.find((level) => level.name === id)
  if (screen === 'stages' && pack) {
    const number = Number(page)
    const known = Number.isInteger(number) && number >= 1 && number <= pageCount(pack.stageCount)
    return { screen, packId: id, page: known ? number : 1 }
  }
  if (screen === 'timed' && pack) return { screen, packId: id } // App checks that it is open
  if (screen === 'stage' && id) return { screen, stageId: id } // App checks that the stage exists
  if (screen === 'settings' || screen === 'about' || screen === 'daily') return { screen }
  if (screen === 'tutorial') {
    const number = Number(id)
    return { screen, lesson: Number.isInteger(number) && number >= 1 && number <= LESSONS.length ? number : 1 }
  }
  return HOME
}

/** The address of one page of a pack's stages. Page 1 is left out. */
export const stagesHash = (packId, page = 1) => `#/stages/${packId}${page > 1 ? `/${page}` : ''}`
