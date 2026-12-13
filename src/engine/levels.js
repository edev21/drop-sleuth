// Levels: one per mode and board size. Those of the modes in the app have a stage pack.
//
// minTokens: games that fill less than half the board are dropped, so puzzles aren't trivial.
// maxGivens: games that need more givens than this to have one answer are dropped. The cut-off
//            follows from it (maxOrdersFor in generator.js), so nothing else has to be rerun.
//            To see what another limit would do: `npm run sweep-givens`.

/**
 * mods: the rules (see rules.js) a mode adds to the base game.
 * inApp: false -> only the engine knows this mode: no stages, not shown to players.
 */
export const MODES = {
  normal: {
    label: 'Normal',
    description: 'Players can miss a winning move.',
    mods: [],
  },
  // Taken out of the app 2026-12-13. To bring it back: remove `inApp` and run
  // `npm run generate-stages -- 20 hard`.
  hard: {
    inApp: false,
    label: 'Never misses a win',
    description: 'Players always take a winning move when they have one.',
    mods: ['hard'],
  },
  expert: {
    label: 'Smarter players',
    description: 'Never miss a win, always block.',
    mods: ['hard', 'block'],
  },
}

/**
 * Rules per board size (square boards).
 * normalMaxGivens: a higher limit for Normal, only where it can't reach the shared one.
 */
export const BOARD_SIZES = {
  4: { shape: 'line3', maxGivens: 2 },
  5: { shape: 'line4', maxGivens: 3 },
  // Not 3: Expert would take up to 4.5 s.
  6: { shape: 'line4', maxGivens: 4 },
  7: { shape: 'line4', maxGivens: 7 },
  // Not 8: even tightly packed boards needed 10 or more (BUILD_LOG, "Choosing which games to check").
  8: { shape: 'line4', maxGivens: 10 },
  // Normal has more possible orders. With the shared limit it took 34 s on 9×9, and on 10×10 none
  // of 8 puzzles finished within 90 s (BUILD_LOG, "Fewer givens on big boards").
  9: { shape: 'line4', maxGivens: 14, normalMaxGivens: 15 },
  10: { shape: 'line4', maxGivens: 19, normalMaxGivens: 22 },
}

/** From this board size up the generator searches for good games; below it, random games do. */
export const SEARCH_FROM_SIZE = 6

/**
 * How the generator finds games to check (see gameSources.js), the same for every size and mode:
 *   1. grow `candidates` games to the puzzle's target, take the `check` (1) with the lowest merge
 *      count and climb it `climbSteps` steps;
 *   2. do that `pool` times and hand out the game with the fewest estimated orders. Rejected? Then
 *      the next best (`tries` in total), and after that a new pool.
 * Why this way: BUILD_LOG, "Choosing which games to check" and "Fewer givens on big boards".
 * @param {number} size
 * @returns {object | undefined}  undefined -> random games
 */
export function searchFor(size) {
  if (size < SEARCH_FROM_SIZE) return undefined
  return { method: 'bestFirst', candidates: 200, check: 1, climbSteps: 2000, maxReplay: 10, pool: 10, tries: 3 }
}

/** At least half the board must be full: with less, a bigger board is pointless. */
export const minTokensFor = (width, height) => Math.ceil((width * height) / 2)

/*
 * Variety: each puzzle gets a random winning-line direction (searched big boards nearly all ended on
 * a vertical line otherwise) and 0..maxExtraTokens extra tokens, with extra givens to match.
 * Searched games land on or just above that token count. Random games (4×4, 5×5) only have to reach
 * it, so they can end up with more.
 */

/** About 12% of the board. 4×4: 2, 5×5: 3, 6×6: 4, 7×7: 6, 8×8: 8, 9×9: 10, 10×10: 12. */
export const maxExtraTokensFor = (width, height) => Math.floor((width * height) / 8)

/**
 * Each extra token needs about size / 15 more givens (measured on 4,200 games). Rounded up.
 * 7×7: +1 token -> +1 given, +3 -> +2.
 */
export const extraGivensFor = (extraTokens, width, height) =>
  Math.ceil((extraTokens * Math.sqrt(width * height)) / 15)

/** The level for one mode and board size, e.g. makeLevel('hard', 5) -> 'hard-5x5'. */
export function makeLevel(mode, size) {
  const { shape, maxGivens, normalMaxGivens = maxGivens } = BOARD_SIZES[size]
  return {
    name: `${mode}-${size}x${size}`,
    mode,
    width: size,
    height: size,
    shape,
    mods: MODES[mode].mods,
    minTokens: minTokensFor(size, size),
    maxGivens: mode === 'normal' ? normalMaxGivens : maxGivens,
    maxExtraTokens: maxExtraTokensFor(size, size),
    pickDirection: shape.startsWith('line'), // only straight lines have a direction
    search: searchFor(size), // undefined -> random games
  }
}

const levels = Object.keys(MODES).flatMap((mode) => Object.keys(BOARD_SIZES).map((size) => makeLevel(mode, Number(size))))

/** Every level by name: LEVELS['hard-5x5']. */
export const LEVELS = Object.fromEntries(levels.map((level) => [level.name, level]))

/** The modes players can choose. */
export const APP_MODES = Object.keys(MODES).filter((mode) => MODES[mode].inApp !== false)

/** The levels with a stage pack: every board size of those modes. */
export const PACK_LEVELS = levels.filter((level) => APP_MODES.includes(level.mode))
