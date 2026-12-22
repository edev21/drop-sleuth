import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A stand-in for the browser's audio: it only counts the sine tones that were started.
let ctx
let sound // sound.js keeps its audio context, so every test loads it fresh

const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} })
const node = (more) => ({ connect: (next) => next, start() {}, stop() {}, ...more })

class FakeAudioContext {
  constructor() {
    Object.assign(this, { state: 'running', currentTime: 0, sampleRate: 48000, destination: {}, tones: 0 })
    this.resume = vi.fn(async () => {
      this.state = 'running'
    })
    ctx = this
  }
  createGain = () => node({ gain: param() })
  createBiquadFilter = () => node({ frequency: param(), Q: param() })
  createOscillator = () => node({ frequency: param(), start: () => this.tones++ })
  createBufferSource = () => node()
  createBuffer = (_, length) => ({ getChannelData: () => new Float32Array(length) })
}

beforeEach(async () => {
  ctx = null
  vi.stubGlobal('window', { AudioContext: FakeAudioContext })
  vi.stubGlobal('document', { hidden: false })
  vi.resetModules()
  sound = await import('./sound.js')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('playClick / playFinish', () => {
  it('play a sound', () => {
    sound.playClick(0.5)
    const click = ctx.tones
    expect(click).toBeGreaterThan(0)
    sound.playFinish(0.5)
    expect(ctx.tones).toBeGreaterThan(click)
  })

  it('do nothing at volume 0, not even start the audio', () => {
    sound.playClick(0)
    sound.playFinish(0)
    sound.wakeSound(0)
    expect(ctx).toBeNull()
  })

  it('stay silent while the page is hidden', () => {
    document.hidden = true
    sound.playFinish(1)
    expect(ctx).toBeNull()
  })

  it('do nothing in a browser without Web Audio', () => {
    window.AudioContext = undefined
    expect(() => sound.playClick(1)).not.toThrow()
    expect(() => sound.wakeSound(1)).not.toThrow()
  })

  // 'interrupted': an iPhone, after a phone call or another app took the sound
  it.each(['suspended', 'interrupted'])('wake up audio that is %s, then play', async (state) => {
    sound.wakeSound(1)
    ctx.state = state
    sound.playFinish(1)
    expect(ctx.tones).toBe(0)
    await vi.waitFor(() => expect(ctx.tones).toBeGreaterThan(0))
    expect(ctx.resume).toHaveBeenCalledOnce()
  })

  it('drop a sound that could only start much later', async () => {
    vi.useFakeTimers()
    sound.wakeSound(1)
    ctx.state = 'suspended'
    ctx.resume = () => new Promise((resolve) => setTimeout(resolve, 3000)) // waits for the next tap
    sound.playFinish(1)
    await vi.advanceTimersByTimeAsync(3000)
    expect(ctx.tones).toBe(0)
  })

  it('ignore a browser that refuses to play', async () => {
    sound.wakeSound(1)
    ctx.state = 'suspended'
    ctx.resume = () => Promise.reject(new Error('not allowed'))
    sound.playFinish(1)
    sound.wakeSound(1)
    await new Promise((resolve) => setTimeout(resolve)) // an unhandled rejection would fail the run
    expect(ctx.tones).toBe(0)
  })
})
