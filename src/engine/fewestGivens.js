// Finds the fewest givens for a finished game. The generator's greedy choice is fast but can end up
// with 1 to 3 givens too many, because it never goes back on a given.
//
// A "wrong order" fits the puzzle but isn't the real one. Some of its tokens are at another turn
// than in the real order, and giving any ONE of those rules it out. So the givens need at least one
// token of every wrong order. There are far too many wrong orders to list, so collect them as needed:
//   1. Look for a set with one given fewer that rules out all wrong orders found so far.
//   2. None? Then the givens we have are the fewest: these few wrong orders already need that many.
//   3. Found one? Ask the solver for a wrong order that still fits. If there is none, the set works.
//      Otherwise remember that order. Back to 1.
// (Known as an "implicit hitting set": the givens must hit every wrong order.)

import { toLabel } from './board.js'
import { canDrop, lookAt, modsAllow, prepare } from './solver.js'

/**
 * How many steps findSet may take for one puzzle. Counted in steps, not time, so that a seed gives
 * the same puzzle on every device. Only a few 10×10 puzzles need more (0.3 s by then).
 */
const MAX_STEPS = 60_000

/**
 * The wrong order with the fewest tokens at a wrong turn: it rules out the most sets of givens.
 * The same walk as countFrom in the solver, but it keeps the best way to finish, not the count.
 * @param {object} puzzle
 * @param {Record<string, number>} realTurn  label -> turn in the real order
 * @returns {string[] | null}  the tokens at a wrong turn, or null if only the real order fits
 */
export function closestWrongOrder(puzzle, realTurn) {
  const ctx = prepare(puzzle)
  const memo = new Map()
  const shorter = (a, b) => (b && (!a || b.length < a.length) ? b : a)

  // From this position, the wrong tokens of the best way to finish (null = can't finish):
  //   any: with as few as possible    wrong: the same, but at least one
  // Each list is { label, next, length }, so positions can share the end of a list.
  function finish(key, turn) {
    if (turn > ctx.tokenCount) return { any: { length: 0 }, wrong: null }
    const known = memo.get(key)
    if (known) return known

    let any = null
    let wrong = null
    lookAt(ctx, turn)
    if (modsAllow(ctx)) {
      for (let col = 0; col < ctx.heights.length; col++) {
        if (!canDrop(ctx, col)) continue
        const label = toLabel(col, ctx.heights[col])
        ctx.heights[col]++
        const rest = finish(key + ctx.placeValue[col], turn + 1)
        ctx.heights[col]--
        lookAt(ctx, turn) // the deeper calls changed it
        if (realTurn[label] === turn) {
          any = shorter(any, rest.any)
          wrong = shorter(wrong, rest.wrong)
        } else if (rest.any) {
          const list = { label, next: rest.any, length: rest.any.length + 1 }
          any = shorter(any, list)
          wrong = shorter(wrong, list)
        }
      }
    }
    const best = { any, wrong }
    memo.set(key, best)
    return best
  }

  const { wrong } = finish(0, 1)
  if (!wrong) return null
  const labels = []
  for (let item = wrong; item.length > 0; item = item.next) labels.push(item.label)
  return labels
}

/**
 * At most `size` tokens that include one of every wrong order, or null if there is no such set (or
 * no steps left).
 * @param {string[][]} wrongOrders  the tokens at a wrong turn, per wrong order
 * @param {number} size
 * @param {{ left: number }} steps
 * @returns {string[] | null}
 */
function findSet(wrongOrders, size, steps) {
  if (wrongOrders.length === 0) return []
  if (steps.left-- <= 0) return null

  // Wrong orders that share no token each need a given of their own.
  const seen = new Set()
  let needed = 0
  for (const order of wrongOrders) {
    if (order.some((label) => seen.has(label))) continue
    needed++
    for (const label of order) seen.add(label)
  }
  if (needed > size) return null

  // One token of the shortest order must be in the set. Try them all, the most useful first.
  const shortest = wrongOrders.reduce((a, b) => (b.length < a.length ? b : a))
  const uses = (label) => wrongOrders.filter((order) => order.includes(label)).length
  let left = wrongOrders
  for (const label of [...shortest].sort((a, b) => uses(b) - uses(a))) {
    const others = findSet(left.filter((order) => !order.includes(label)), size - 1, steps)
    if (others) return [label, ...others]
    // No set with this token works, so the next tries don't need to look at it again.
    left = left.map((order) => order.filter((l) => l !== label))
  }
  return null
}

/**
 * The fewest givens that leave the real order as the only answer.
 * @param {object} base  the puzzle without givens
 * @param {string[]} order  the real order
 * @param {Record<string, number>} givens  givens that work, to start from
 * @param {{ maxSteps?: number }} [options]  out of steps: returns the best set found so far
 * @returns {Record<string, number>}  `givens` itself if there is nothing better
 */
export function fewestGivens(base, order, givens, { maxSteps = MAX_STEPS } = {}) {
  const realTurn = Object.fromEntries(order.map((label, i) => [label, i + 1]))
  const givensFor = (labels) => Object.fromEntries(labels.map((label) => [label, realTurn[label]]))
  const wrongOrderWith = (labels) => closestWrongOrder({ ...base, givens: givensFor(labels) }, realTurn)

  const steps = { left: maxSteps }
  const start = Object.keys(givens)
  let best = start
  // A cheap start: the wrong order that comes back when one given is left out.
  const wrongOrders = start.map((label) => wrongOrderWith(start.filter((l) => l !== label))).filter(Boolean)

  while (best.length > 0) {
    const set = findSet(wrongOrders, best.length - 1, steps)
    if (!set) break
    // Give one token of each wrong order that still fits, until none does. That finds several at
    // once, and sometimes a smaller set.
    for (let wrong = wrongOrderWith(set); wrong; wrong = wrongOrderWith(set)) {
      wrongOrders.push(wrong)
      set.push(wrong[0])
    }
    if (set.length < best.length) best = set
  }
  return best === start ? givens : givensFor(best)
}
