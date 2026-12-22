import { describe, expect, it } from 'vitest'
import { createStopwatch } from './useStopwatch.js'

/** A stopwatch on a clock the test moves by hand. */
function setup() {
  const clock = { time: 1000 }
  return { clock, watch: createStopwatch(() => clock.time) }
}

describe('createStopwatch', () => {
  it('is at 0 until it is started', () => {
    const { clock, watch } = setup()
    clock.time += 5000
    expect(watch.read()).toBe(0)
  })

  it('does not count the time while paused', () => {
    const { clock, watch } = setup()
    watch.start()
    clock.time += 3000
    watch.pause()
    clock.time += 60_000
    expect(watch.read()).toBe(3000)
    watch.start()
    clock.time += 2000
    expect(watch.read()).toBe(5000)
  })

  it('can go on from an earlier time (a stage that was left)', () => {
    const clock = { time: 1000 }
    const watch = createStopwatch(() => clock.time, 60_000)
    expect(watch.read()).toBe(60_000)
    watch.start()
    clock.time += 2000
    expect(watch.read()).toBe(62_000)
  })

  it('starting or pausing twice changes nothing', () => {
    const { clock, watch } = setup()
    watch.start()
    clock.time += 1000
    watch.start()
    clock.time += 1000
    watch.pause()
    watch.pause()
    expect(watch.read()).toBe(2000)
  })
})
