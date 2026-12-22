import { useEffect, useState } from 'react'

/**
 * Counts milliseconds between start and pause. `now` can be replaced in tests.
 * startMs: the time to go on from, for a stage that was left.
 */
export function createStopwatch(now = Date.now, startMs = 0) {
  let counted = startMs // before the last start
  let startedAt = null // null while paused
  const read = () => counted + (startedAt === null ? 0 : now() - startedAt)
  return {
    read,
    start() {
      startedAt ??= now()
    },
    pause() {
      counted = read()
      startedAt = null
    },
  }
}

/**
 * A stopwatch that starts when the component mounts and pauses while the page is hidden
 * (another tab, minimised, phone locked).
 *
 * @param {number} [startMs]  the time to go on from
 * @returns {{ elapsed: number, read: () => number, stop: () => number }}
 *   elapsed: for showing, updated a few times per second. read(): the exact milliseconds now.
 *   stop() ends it for good and returns the exact milliseconds.
 */
export function useStopwatch(startMs = 0) {
  const [watch] = useState(() => createStopwatch(Date.now, startMs))
  const [elapsed, setElapsed] = useState(startMs)
  const [stopped, setStopped] = useState(false)

  useEffect(() => {
    if (stopped) return
    const followPage = () => (document.hidden ? watch.pause() : watch.start())
    followPage()
    document.addEventListener('visibilitychange', followPage)
    const id = setInterval(() => setElapsed(watch.read()), 250)
    return () => {
      document.removeEventListener('visibilitychange', followPage)
      clearInterval(id)
    }
  }, [watch, stopped])

  function stop() {
    watch.pause()
    const time = watch.read()
    setElapsed(time)
    setStopped(true)
    return time
  }

  return { elapsed, read: watch.read, stop }
}
