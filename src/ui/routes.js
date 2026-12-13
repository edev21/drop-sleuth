// The address bar decides which screen is shown:
//
//   #/                         home: one button per mode
//   #/mode/<mode>              that mode's board sizes
//   #/stages/<pack>            the stages of one mode and size, e.g. expert-7x7
//   #/stage/<id>               play that stage
//   #/random/<pack>/<seed>     play a generated stage of that mode and size
//
// So every screen can be bookmarked and refreshed. Moving between screens: useRoute.js.

import { APP_MODES, PACK_LEVELS } from '../engine/levels.js'

const SEED_LIMIT = 2 ** 32 // createRandom uses 32 bits of the seed

const HOME = { screen: 'home' }

const hasPack = (id) => PACK_LEVELS.some((level) => level.name === id)

/** Reads the hash into { screen, ... }. Anything unknown falls back to the home screen. */
export function readRoute(hash) {
  const [, screen, id, seed] = hash.split('/')
  if (screen === 'mode' && APP_MODES.includes(id)) return { screen, mode: id }
  if (screen === 'stages' && hasPack(id)) return { screen, packId: id }
  if (screen === 'stage' && id) return { screen, stageId: id } // App checks that the stage exists
  if (screen === 'random' && hasPack(id) && /^\d+$/.test(seed) && Number(seed) < SEED_LIMIT) {
    return { screen, packId: id, seed: Number(seed) }
  }
  return HOME
}

/** A new seed for a random stage. `random` can be replaced in tests. */
export const randomSeed = (random = Math.random) => Math.floor(random() * SEED_LIMIT)
