// Makes new puzzles of one level ahead of time, in Web Workers (puzzle.worker.js), so the page
// stays smooth and the next board is usually ready the moment it is needed.
//
// Vite turns `new Worker(new URL(...))` into a separate file, loaded only when this runs: the
// generator is not part of the first page load.

import { useEffect, useRef, useState } from 'react'
import { randomSeed } from './timed.js'

const AHEAD = 2 // boards kept ready or being made
const MAX_FAILURES = 3 // in a row; then we give up and say so

/**
 * @param {string} level  e.g. 'normal-7x7'
 * @returns {{ ready: object[], drop: () => void, failed: boolean }}
 *   ready: the boards made so far, oldest first. The one on screen is ready[0].
 *   drop:  remove ready[0] (solved or skipped); the workers start on the next one.
 */
export function usePuzzleMaker(level) {
  const [ready, setReady] = useState([])
  const [failed, setFailed] = useState(false)
  const took = useRef(() => {}) // tells the workers that a board was used

  useEffect(() => {
    // Two workers on phones and PCs with 4 or more cores, so a slow board doesn't hold up the next
    const size = (navigator.hardwareConcurrency ?? 1) >= 4 ? 2 : 1
    const slots = Array.from({ length: size }, () => ({
      worker: new Worker(new URL('./puzzle.worker.js', import.meta.url), { type: 'module' }),
      busy: false,
    }))
    let readyCount = 0
    let failures = 0

    // Starts free workers until AHEAD boards are ready or being made.
    function fill() {
      for (const slot of slots) {
        const making = slots.filter((s) => s.busy).length
        if (readyCount + making >= AHEAD) return
        if (slot.busy) continue
        slot.busy = true
        slot.worker.onmessage = ({ data }) => {
          slot.busy = false
          failures = 0
          readyCount++
          setReady((list) => [...list, data])
          fill()
        }
        // generatePuzzle threw (very rare: no fitting game in its attempts). Try another seed.
        slot.worker.onerror = (event) => {
          event.preventDefault()
          slot.busy = false
          if (++failures >= MAX_FAILURES) setFailed(true)
          else fill()
        }
        slot.worker.postMessage({ level, seed: randomSeed() })
      }
    }

    took.current = () => {
      readyCount--
      fill()
    }
    fill()
    return () => slots.forEach((slot) => slot.worker.terminate())
  }, [level])

  function drop() {
    setReady((list) => list.slice(1))
    took.current()
  }

  return { ready, drop, failed }
}
