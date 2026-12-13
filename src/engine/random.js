// Seeded random numbers: the same seed always gives the same sequence, so a puzzle or a failing
// test can be recreated exactly. Math.random() can't do that.
//
// The algorithm is mulberry32: small, fast, well known. Fine for games, NOT for security.

/**
 * @param {number} seed  any integer
 * @returns {{ next: () => number, int: (n: number) => number, pick: <T>(list: T[]) => T }}
 */
export function createRandom(seed) {
  if (!Number.isInteger(seed)) throw new Error(`Seed must be an integer, got ${seed}`)
  let state = seed >>> 0 // force into an unsigned 32-bit integer

  /** A number in [0, 1), like Math.random(). */
  function next() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 // divide by 2^32
  }

  /** A whole number from 0 to n - 1. */
  const int = (n) => Math.floor(next() * n)

  /** A random item from a list. */
  const pick = (list) => list[int(list.length)]

  return { next, int, pick }
}
