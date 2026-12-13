import { useEffect, useState } from 'react'

/** Counts milliseconds between start and pause. `now` can be replaced in tests. */
export function createStopwatch(now = Date.now) {
  let counted = 0 // before the last start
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
 * @returns {{ elapsed: number, stop: () => number }}
 *   stop() ends it for good and returns the exact milliseconds.
 */
export function useStopwatch() {
  const [watch] = useState(() => createStopwatch())
  const [elapsed, setElapsed] = useState(0)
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

  return { elapsed, stop }
}
