# Unused code

Code the game no longer uses, kept in case we need it again. Nothing in `src/` or `scripts/` imports from here, so this folder can't break anything and isn't part of the built app.

## Measured cut-offs: `cutoffs.js` and `calibrate-cutoffs.js`

**What it did.** The generator throws away games that would need too many givens. Until 2026-12-12 the limit was measured per level: `calibrate-cutoffs.js` checked up to 1,000 half-full games, looked at which ones fit the givens limit, and saved the highest values of those in `cutoffs.js`:
- `maxLogInterleavings`: the highest merge count (free to calculate, from the column heights)
- `maxLogOrders`: the highest number of possible orders (needs one full count)

**Why it stopped.** One formula for every board size does the same job: `maxOrdersFor` in `src/engine/generator.js`. The measured version had to be run again after every change to the levels, which took hours on 9×9 and 10×10. See `BUILD_LOG.md`, "One cut-off formula instead of calibrated cut-offs".

**To use it again.**
1. Run `node unused/calibrate-cutoffs.js` from the project folder (add `7 8` for only those sizes). It still works and overwrites `cutoffs.js`.
2. In `generatePuzzle`, look up `CUTOFFS.levels[level.name]` and reject a game above either limit. The numbers in the file now come from older levels, so measure first.

## The `climb` search method

**What it did.** A way for the generator to find games: grow one game to the target, then improve it step by step ("hill-climbing"). It was once the best choice for Hard, while Normal used best-first.

**Why it stopped.** All modes now use best-first, which also climbs. The old method is the same as best-first with one candidate (checked on 45 runs: identical games).

**To use it again.** Give a level this search setting:

```js
search: { method: 'bestFirst', candidates: 1, check: 1, climbSteps: 2000, maxReplay: 10 }
```

The old code from `src/engine/gameSources.js`, for the record:

```js
export function* climbedGames(settings, random, { steps, maxReplay }) {
  const table = createTable(settings)
  for (;;) yield toGame(climb(table, grow(table, settings, random), settings, random, steps, maxReplay))
}

// in gameSource:
case 'climb':
  return climbedGames(settings, random, search)
```

## Small leftovers that were deleted

- `label` on levels and stage packs (for example "5×5 · 4 in a row"): the app builds this text itself with `sizeName` and `goalName` in `src/ui/labels.js`.
- `stopped` from `useStopwatch`, and the `stopped` class on the timer: nothing read them.
