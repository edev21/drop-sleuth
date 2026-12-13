// The solver: counts the drop orders that fit a puzzle.
//
// Key idea: `heights` (how many tokens are down in each column) says exactly WHICH tokens are on
// the board, because tokens fall in order. So the number of ways to finish from a position depends
// only on `heights`, and is worked out once per position (memoized). Many orders pass through the
// same positions, which is why counting millions of orders is fast.

import { colorOfTurn, fromLabel, parsePuzzle, toLabel } from './board.js'
import { getMods } from './rules.js'
import { getLines, makeLineCheck } from './shapes.js'

/** Everything the search needs, worked out once per puzzle. Also used by estimate.js. */
export function prepare(raw) {
  const puzzle = parsePuzzle(raw)
  const { width, height, shape, mods, columns, givens, tokenCount } = puzzle

  // givenTurn[col][row] = the token's given turn, or 0
  const givenTurn = columns.map((column) => Array(column.length).fill(0))
  // turnIsGiven[turn]: is some token pinned to that turn?
  const turnIsGiven = Array(tokenCount + 1).fill(false)
  for (const [label, turn] of Object.entries(givens)) {
    const { col, row } = fromLabel(label)
    givenTurn[col][row] = turn
    turnIsGiven[turn] = true
  }

  // Every position has a number, its memo key: the sum of height × place value. A column that ends
  // with n tokens has n + 1 possible heights, so this works like digits (a mixed-radix number, like
  // hours:minutes:seconds) and no two positions share a key.
  // Example: columns ending with 3, 2 and 4 tokens have place values 15, 5 and 1, so heights
  // [2, 1, 3] -> 2·15 + 1·5 + 3·1 = 38. Dropping a token into `col` adds placeValue[col].
  const placeValue = Array(columns.length)
  let positionCount = 1
  for (let col = columns.length - 1; col >= 0; col--) {
    placeValue[col] = positionCount
    positionCount *= columns[col].length + 1
  }

  // Tokens down per column, for the position being looked at. One shared array that is changed in
  // place (drop a token, look further, take it back): copying it for every position is slow.
  const heights = Array(columns.length).fill(0)
  const completesLine = makeLineCheck(getLines(width, height, shape), columns)

  // What mods may look at (see rules.js). lookAt sets color and isLastTurn.
  const view = { width, color: 'R', isLastTurn: false, canWin: (col, color) => completesLine(heights, col, color) }

  const allMods = getMods(mods)
  return {
    columns,
    tokenCount,
    placeValue,
    positionCount,
    heights,
    turn: 1, // the move being looked at, set by lookAt
    completesLine,
    view,
    turnMods: allMods.filter((mod) => mod.checkTurn),
    moveMods: allMods.filter((mod) => mod.isLegalMove),
    givenTurn,
    turnIsGiven,
  }
}

/** Sets ctx.heights to the position with this key. Returns how many tokens are down. */
function goToPosition(ctx, key) {
  let tokens = 0
  for (let col = 0; col < ctx.heights.length; col++) {
    const down = Math.floor(key / ctx.placeValue[col])
    ctx.heights[col] = down
    key -= down * ctx.placeValue[col]
    tokens += down
  }
  return tokens
}

/** Sets which move is being looked at. Call this before modsAllow or canDrop. */
export function lookAt(ctx, turn) {
  ctx.turn = turn
  ctx.view.color = colorOfTurn(turn)
  ctx.view.isLastTurn = turn === ctx.tokenCount
}

/** Do all mods accept this position for the player about to move? */
export function modsAllow(ctx) {
  for (const mod of ctx.turnMods) if (!mod.checkTurn(ctx.view)) return false
  return true
}

/** Could the token of this turn (see lookAt) have been dropped into `col`, from this position? */
export function canDrop(ctx, col) {
  const { columns, heights, turn, givenTurn, turnIsGiven, view } = ctx
  const row = heights[col]
  if (row >= columns[col].length) return false // all its tokens are down already
  if (columns[col][row] !== view.color) return false // wrong colour for this turn

  const given = givenTurn[col][row]
  if (given !== 0 && given !== turn) return false // this token is pinned to another turn
  if (given === 0 && turnIsGiven[turn]) return false // this turn belongs to another token

  // The game ends the moment someone completes a line:
  // the last move must complete one, and no earlier move may.
  if (ctx.completesLine(heights, col, view.color) !== view.isLastTurn) return false

  for (const mod of ctx.moveMods) if (!mod.isLegalMove(view, col)) return false
  return true
}

/**
 * The most possible positions for the normal memo: it needs 4 bytes for each, so 400 MB at most.
 * Bigger boards use makeMapMemo, and the generator skips them. The largest of 280 searched 10×10
 * games had 78 million.
 */
export const MAX_POSITIONS = 100_000_000

/** The most positions makeMapMemo remembers before it gives up, after about 8 seconds. */
const MAX_MAP_SIZE = 4_000_000

/** How many positions a final board could have: every column can be at height 0..its length. */
export const positionCountOf = (columns) => columns.reduce((product, column) => product * (column.length + 1), 1)

/**
 * The memo: position key -> count. Positions are numbered 1, 2, 3... in the order they are added,
 * so turnCounts can walk through all of them again without lookups.
 * @param {number} positionCount  how many different keys there can be
 */
export function makeMemo(positionCount) {
  if (positionCount > MAX_POSITIONS) throw new RangeError(`Board too big to solve: ${positionCount} possible positions`)
  const slots = new Int32Array(positionCount) // key -> the position's number, 0 = not seen yet
  let keys = new Float64Array(1024)
  let counts = new Float64Array(1024)
  let size = 0

  const numberOf = (key) => slots[key]

  /** The same list with twice the room. */
  function grown(list) {
    const bigger = new Float64Array(list.length * 2)
    bigger.set(list)
    return bigger
  }

  return {
    numberOf,
    /** The count for this key, or -1 if it isn't known yet. */
    get(key) {
      const number = numberOf(key)
      return number === 0 ? -1 : counts[number]
    },
    /** Adds a new position. Add each key only once. */
    add(key, count) {
      size++
      if (size === keys.length) {
        keys = grown(keys)
        counts = grown(counts)
      }
      keys[size] = key
      counts[size] = count
      slots[key] = size
    },
    keyAt: (number) => keys[number],
    countAt: (number) => counts[number],
    get size() {
      return size
    },
  }
}

/**
 * The same memo for boards above MAX_POSITIONS (12×12 and up). It only needs memory for positions
 * it has seen, so the board needs enough givens. Lookups are slower, so it is a separate function:
 * normal boards never touch it and keep their speed.
 * @param {number} positionCount  how many different keys there can be
 * @param {number} [maxSize]  throws when there are more positions than this
 */
export function makeMapMemo(positionCount, maxSize = MAX_MAP_SIZE) {
  const tooBig = () => new RangeError(`Board too big to solve: ${positionCount} possible positions`)
  // Keys above this are not exact any more: two positions could get the same one.
  if (positionCount > Number.MAX_SAFE_INTEGER) throw tooBig()
  const numbers = new Map() // key -> the position's number
  const keys = [0] // by number; numbers start at 1
  const counts = [0]

  return {
    numberOf: (key) => numbers.get(key) ?? 0,
    get: (key) => counts[numbers.get(key)] ?? -1,
    add(key, count) {
      if (numbers.size === maxSize) throw tooBig()
      numbers.set(key, keys.length)
      keys.push(key)
      counts.push(count)
    },
    keyAt: (number) => keys[number],
    countAt: (number) => counts[number],
    get size() {
      return numbers.size
    },
  }
}

/**
 * A memoized counter for a prepared puzzle. countFrom(key, turn) = the number of ways to finish
 * from the position with that key, at most `cap`. ctx.heights must be at that position, and is
 * back there when countFrom returns.
 */
function makeCounter(ctx, cap) {
  const { positionCount } = ctx
  const memo = positionCount > MAX_POSITIONS ? makeMapMemo(positionCount) : makeMemo(positionCount)

  function countFrom(key, turn) {
    if (turn > ctx.tokenCount) return 1 // all tokens are down: one valid order

    const known = memo.get(key)
    if (known !== -1) return known

    let total = 0
    lookAt(ctx, turn)
    if (modsAllow(ctx)) {
      for (let col = 0; col < ctx.heights.length; col++) {
        if (!canDrop(ctx, col)) continue
        ctx.heights[col]++
        total += countFrom(key + ctx.placeValue[col], turn + 1)
        ctx.heights[col]--
        lookAt(ctx, turn) // the deeper calls changed it
        if (total >= cap) {
          // Safe to remember: min(sum, cap) only needs capped parts.
          total = cap
          break
        }
      }
    }
    memo.add(key, total)
    return total
  }

  countFrom.memo = memo // for turnCounts and solverStats
  return countFrom
}

/**
 * How many drop orders fit the puzzle?
 * @param {object} puzzle
 * @param {{ cap?: number }} [options]  stop counting once this many are found
 */
export function countSolutions(puzzle, { cap = Infinity } = {}) {
  const ctx = prepare(puzzle)
  return makeCounter(ctx, cap)(0, 1)
}

/** For the benchmark: the number of orders, and how many positions were visited (the real work). */
export function solverStats(puzzle) {
  const ctx = prepare(puzzle)
  const countFrom = makeCounter(ctx, Infinity)
  const orders = countFrom(0, 1)
  return { orders, positions: countFrom.memo.size }
}

/** True if the puzzle has exactly one answer. */
export function isUnique(puzzle) {
  return countSolutions(puzzle, { cap: 2 }) === 1
}

/**
 * For every token and every turn: how many valid orders put that token at that turn?
 *
 * Pinning each token to each turn and counting again would take one full count per pair. Two
 * passes give all of them at once (forward-backward):
 *   backward: countFrom(position) = ways to FINISH from that position (the normal counter)
 *   forward:  reach(position) = ways to GET there from the empty board
 * The orders that drop token X at turn t are: any way to reach the position before that move, then
 * any way to finish after it. That is reach(before) × countFrom(after), added up over every
 * position where the move is possible.
 *
 * Counts are exact up to about 9×10^15. Big boards start far above that (up to 10^30), so their
 * first rounds are rounded. That can only change which given is picked: by the time few orders are
 * left, the counts are exact again.
 *
 * @param {object} puzzle
 * @param {{ maxOrders?: number }} [options]  give up (return null) above this many orders. The
 *   count itself stops at the limit. Under it no position was capped, so the counts are complete.
 * @returns {{ total: number, counts: Record<string, number[]> } | null}
 *   total: how many orders there are. counts[label][turn]: turn 1..tokenCount (index 0 unused)
 */
export function turnCounts(puzzle, { maxOrders = Infinity } = {}) {
  const ctx = prepare(puzzle)
  // Any cap above maxOrders works. Not maxOrders + 1: above 2^53 adding 1 changes nothing.
  const countFrom = makeCounter(ctx, maxOrders * 2)
  const counts = {}
  // The same lists by [col][row], so the loop below needs no labels
  const countsAt = ctx.columns.map((column, col) =>
    Array.from(column, (_, row) => (counts[toLabel(col, row)] = Array(ctx.tokenCount + 1).fill(0))),
  )

  const total = countFrom(0, 1)
  if (total === 0) return { total, counts } // impossible puzzle
  if (total > maxOrders) return null

  // The forward pass. A position gets its number after all its children, so going from last to
  // first visits every position after ALL positions that lead to it. Its reach is then complete.
  const { memo } = countFrom
  const reach = new Float64Array(memo.size + 1) // by position number
  reach[memo.size] = 1 // the empty board is added last; there is one way to be there
  for (let number = memo.size; number >= 1; number--) {
    // Skip dead ends, and positions only dead ends lead to. Positions the mods reject have count 0
    // too, so modsAllow isn't needed here.
    if (reach[number] === 0 || memo.countAt(number) === 0) continue
    const key = memo.keyAt(number)
    const turn = goToPosition(ctx, key) + 1
    lookAt(ctx, turn)
    for (let col = 0; col < ctx.heights.length; col++) {
      if (!canDrop(ctx, col)) continue
      const tokenCounts = countsAt[col][ctx.heights[col]] // of the token this move drops
      if (turn === ctx.tokenCount) {
        tokenCounts[turn] += reach[number]
        continue
      }
      const child = memo.numberOf(key + ctx.placeValue[col])
      tokenCounts[turn] += reach[number] * memo.countAt(child)
      reach[child] += reach[number]
    }
  }
  return { total, counts }
}

/**
 * One valid drop order as labels, e.g. ['A1', 'A2', 'D1', ...], or null if none exists.
 * Columns are tried from left to right.
 */
export function findSolution(puzzle) {
  const ctx = prepare(puzzle)
  const countFrom = makeCounter(ctx, 1) // cap 1: is there at least one way?
  if (countFrom(0, 1) === 0) return null

  const order = []
  let key = 0
  for (let turn = 1; turn <= ctx.tokenCount; turn++) {
    // The first column that still leads to a finish. No modsAllow needed: the mods accept this
    // position, or countFrom would have returned 0.
    const col = ctx.columns.findIndex((_, c) => {
      lookAt(ctx, turn)
      if (!canDrop(ctx, c)) return false
      ctx.heights[c]++
      const ok = countFrom(key + ctx.placeValue[c], turn + 1) > 0
      ctx.heights[c]--
      return ok
    })
    order.push(toLabel(col, ctx.heights[col]))
    ctx.heights[col]++
    key += ctx.placeValue[col]
  }
  return order
}
