// The first-visit tutorial (Tutorial.jsx): three tiny hand-made boards, one idea each, solved on the
// normal play screen. Each board is a real finished game with exactly one answer (tutorial.test.js
// checks this with the solver, as stages.test.js does for the stages).
//
// Columns go bottom to top, as in stages.json: 'RB' = Red on row 1, Blue on row 2.

import { loadDaily } from './daily.js'
import { loadProgress } from './progress.js'
import { loadSettings, saveSettings } from './settings.js'

const board = (id, columns, givens, solution) => ({
  id: `tutorial-${id}`,
  width: 3,
  height: 3,
  shape: 'line3',
  mods: [], // Easy rules: random players
  columns,
  givens,
  solution,
})

export const LESSONS = [
  {
    title: 'Tokens fall',
    text: 'Each token falls to the lowest empty cell, so a token was dropped after the one under it. Find the turns of the two blue tokens.',
    summary: 'Lower in a column means earlier.',
    stage: board(1, ['RB', 'RB', 'R'], { A1: 1, B1: 3, C1: 5 }, ['A1', 'A2', 'B1', 'B2', 'C1']),
  },
  {
    title: 'Taking turns',
    text: 'Red always starts. Red drops on odd turns (1, 3, 5), Blue on even turns (2, 4). No numbers here: colours and falling are enough.',
    summary: 'Red is odd, Blue is even.',
    stage: board(2, ['RRR', 'BB', ''], {}, ['A1', 'B1', 'A2', 'B2', 'A3']),
  },
  {
    title: 'The last move',
    text: 'The game ended the moment Red made 3 in a row. So the last token is in that line, with nothing on top of it.',
    summary: 'That’s all you need. Now a real stage.',
    stage: board(3, ['RB', 'R', 'RB'], { A2: 2 }, ['A1', 'A2', 'C1', 'C2', 'B1']),
  },
]

/** Where the last lesson leads: Easy stage 1. */
export const FIRST_STAGE = 'normal-4x4-01'

/**
 * Whether to open the tutorial instead of the home screen: never opened before, and nothing played
 * yet (no finished stage and no daily puzzle), so players from before the tutorial don't get it.
 */
export const isFirstVisit = (settings, progress, dailyResults) =>
  !settings.tutorialSeen && Object.keys(progress).length === 0 && Object.keys(dailyResults).length === 0

/**
 * Called once when the page loads (main.jsx), before the first render: the address to open instead
 * of the home screen, or null. When it is the tutorial, it also saves tutorialSeen, so the tutorial
 * opens by itself only once, even if the player leaves halfway.
 * @param {boolean} isHome  the page was opened on the home screen (not a link to a stage, say)
 */
export function firstVisitHash(isHome, storage) {
  if (!isHome) return null
  const settings = loadSettings(storage)
  if (!isFirstVisit(settings, loadProgress(storage), loadDaily(storage))) return null
  saveSettings({ ...settings, tutorialSeen: true }, storage)
  return '#/tutorial/1'
}
