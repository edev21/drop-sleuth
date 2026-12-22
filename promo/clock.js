// A clock that scripts/promo.js moves on by hand, so a recorded video has exactly 1/30 s between
// frames however slow the PC is. Only with `record` in the address; the promo pages run normally
// otherwise. Imported first, before the game's code, so the game's timers use it too.
//
// It replaces the page's timers (setTimeout, setInterval) and clocks (Date.now, performance.now).
// CSS animations run on the browser's own clock, so they are paused, and set to the clock's time
// before every frame (Web Animations API). The recording script calls:
//
//   await window.promoAdvance(ms)   runs every timer due in the next `ms`, in order, then poses
//                                   every animation at the new time

if (new URLSearchParams(window.location.search).has('record')) {
  const real = { setTimeout: window.setTimeout.bind(window), dateNow: Date.now() }
  let now = 0 // ms on this clock since the page started
  let timers = [] // { id, at, fn, args, every }
  let lastId = 0
  const started = new WeakMap() // animation -> clock time when it was first seen

  const add = (fn, ms, args, every) => {
    const id = ++lastId
    timers.push({ id, at: now + Math.max(0, Number(ms) || 0), fn, args, every })
    return id
  }
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args, null)
  window.setInterval = (fn, ms, ...args) => add(fn, ms, args, Math.max(1, Number(ms) || 0))
  window.clearTimeout = window.clearInterval = (id) => {
    timers = timers.filter((timer) => timer.id !== id)
  }
  Date.now = () => real.dateNow + now
  performance.now = () => 1000 + now

  // a real moment, for React to render (the screenshot itself draws a fresh frame)
  const realTick = () => new Promise((resolve) => real.setTimeout(resolve, 0))

  /** Poses every animation at this clock's time: its age since it was first seen. */
  function poseAnimations() {
    for (const animation of document.getAnimations()) {
      if (!started.has(animation)) started.set(animation, now)
      animation.pause()
      animation.currentTime = now - started.get(animation)
    }
  }

  window.promoAdvance = async (ms) => {
    const until = now + ms
    for (;;) {
      const due = timers.filter((timer) => timer.at <= until).sort((a, b) => a.at - b.at || a.id - b.id)[0]
      if (!due) break
      now = due.at
      if (due.every) due.at += due.every
      else timers = timers.filter((timer) => timer !== due)
      due.fn(...due.args)
      await realTick() // lets React render what the timer changed
      poseAnimations() // new animations start at the timer's time
    }
    now = until
    await realTick()
    poseAnimations()
  }
}
