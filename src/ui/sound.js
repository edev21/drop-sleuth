// The two sounds of the game, made on the spot with the Web Audio API. No sound files, so nothing to
// download or license.
//
// The click: a token tapped on a wooden board, for every button. Three parts:
//   - a tick: a very short burst of noise, the moment of contact;
//   - the wood: two short sine tones. Wood rings at notes that are not in tune with each other
//     (here 1 : 2.7), which is what makes it sound like wood and not like a beep;
//   - a little random pitch per click, so many taps in a row don't sound like one recording.
//
// The finish: a solved board. Four soft marimba notes, rolled upwards into one quiet chord. A
// marimba bar is wood too, but tuned: its overtone is exactly 4 times the note and fades much faster,
// so each note starts with a small knock and then sings. Always the same pitch: it is a chord.
//
// clickSound and finishSound put a sound on any audio context, so they can also be drawn into a file
// and measured. playClick and playFinish play them.
//
// Phones only allow sound after the player has tapped something, so the first tap or key press
// creates (or wakes up) the audio context.

const START_DELAY = 0.005 // s; a sound that starts "now" can lose its first moment, which is heard as a tick
const LATE_MS = 500 // a sound that could not start within this time is dropped, not played late

// The finish: D major, spread wide. at = seconds after the first note, fade = how long it rings
const FINISH_NOTES = [
  { frequency: 293.66, at: 0, peak: 0.5, fade: 1.5 }, // D4
  { frequency: 440, at: 0.08, peak: 0.42, fade: 1.5 }, // A4
  { frequency: 587.33, at: 0.16, peak: 0.4, fade: 1.7 }, // D5
  { frequency: 739.99, at: 0.24, peak: 0.36, fade: 2.2 }, // F#5
]

let context = null

function audio() {
  if (!context) {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext
    if (!AudioContext) return null // very old browser: no sound, no error
    context = new AudioContext()
  }
  return context
}

const noises = new WeakMap() // audio context -> one short buffer of white noise, made once and reused

function noiseBuffer(ctx) {
  if (!noises.has(ctx)) {
    const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.02), ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    noises.set(ctx, noise)
  }
  return noises.get(ctx)
}

/** A gain that rises to `peak` in `attack` seconds and has faded out `fade` seconds after the start. */
function envelope(ctx, start, peak, fade, attack = 0.002) {
  const gain = ctx.createGain()
  gain.gain.value = 0 // silent until the start
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + fade)
  return gain
}

/** One sine tone, fading out over `fade` seconds. */
function tone(ctx, out, start, frequency, peak, fade, attack) {
  const wave = ctx.createOscillator()
  wave.frequency.value = frequency
  wave.connect(envelope(ctx, start, peak, fade, attack)).connect(out)
  wave.start(start)
  wave.stop(start + fade + 0.01)
}

/** Where a sound's parts come together: loudness, then a low-pass filter that takes the edge off. */
function output(ctx, loudness, volume) {
  const out = ctx.createGain()
  // Squared, because ears hear loudness that way: half way on the slider sounds about half as loud
  out.gain.value = loudness * volume * volume
  const soften = ctx.createBiquadFilter()
  soften.type = 'lowpass'
  soften.frequency.value = 3000
  out.connect(soften).connect(ctx.destination)
  return out
}

export function clickSound(ctx, volume, start) {
  const out = output(ctx, 0.2, volume)
  const pitch = 1 + (Math.random() - 0.5) * 0.08 // ±4 %
  tone(ctx, out, start, 420 * pitch, 0.8, 0.06)
  tone(ctx, out, start, 1150 * pitch, 0.35, 0.025)

  const tick = ctx.createBufferSource()
  tick.buffer = noiseBuffer(ctx)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 2500
  band.Q.value = 1.2
  tick.connect(band).connect(envelope(ctx, start, 0.5, 0.01)).connect(out)
  tick.start(start)
}

export function finishSound(ctx, volume, start) {
  const out = output(ctx, 0.28, volume) // its loudest moment is as loud as the click's
  for (const { frequency, at, peak, fade } of FINISH_NOTES) {
    tone(ctx, out, start + at, frequency, peak, fade, 0.004)
    tone(ctx, out, start + at, frequency * 4, peak * 0.22, 0.12)
  }
}

/** Plays one of the sounds above. volume: 0 (silent, does nothing) to 1. */
function play(sound, volume) {
  if (volume <= 0 || document.hidden) return
  const ctx = audio()
  if (!ctx) return
  const start = () => sound(ctx, volume, ctx.currentTime + START_DELAY)
  if (ctx.state === 'running') return start()

  // Not running yet ('suspended'), or stopped by a phone call ('interrupted' on an iPhone)
  const asked = Date.now()
  ctx.resume().then(
    () => Date.now() - asked < LATE_MS && start(),
    () => {}, // the browser doesn't allow sound now
  )
}

export const playClick = (volume) => play(clickSound, volume)
export const playFinish = (volume) => play(finishSound, volume)

/**
 * Gets the audio ready without playing anything. For key presses: writing a number with the keyboard
 * makes no click, so the finish could be the first sound, and it starts from a timer, not from a tap.
 */
export function wakeSound(volume) {
  if (volume <= 0) return
  const ctx = audio()
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
}
