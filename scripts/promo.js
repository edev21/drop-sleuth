// Makes the pictures for the stores into promo/out/ from the promo pages (promo/): the CrazyGames
// covers and gameplay videos, and the icon and feature graphic for Google Play:
//
//   npm run promo             everything
//   npm run promo -- play     only the files with this text in their name, here the two for Google Play
//
// It starts Vite and a headless Chrome, and drives Chrome over the DevTools protocol with Node's
// own WebSocket and fetch (no packages). Covers are screenshots at the exact sizes CrazyGames asks
// for. Videos: the demo page runs on its own clock (promo/clock.js), which this script moves on
// 1/30 s per frame with a screenshot after each step, so every frame is exactly 1/30 s apart however
// slow this PC is. (Chrome's own "virtual time" can't do this: it moves timers but not CSS
// animations.) ffmpeg (on the PATH, or FFMPEG=...) joins the frames into an MP4 without sound.
//
// Sizes: a page is drawn at a small CSS size and scaled up (deviceScaleFactor), so text and tokens
// look as big as in the game on a phone or in the 16:9 frame.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const COVERS = [
  { name: 'cover-landscape', query: 'cover=landscape', width: 960, height: 540, scale: 2 }, // 1920×1080
  { name: 'cover-portrait', query: 'cover=portrait', width: 400, height: 600, scale: 2 }, // 800×1200
  { name: 'cover-square', query: 'cover=square', width: 400, height: 400, scale: 2 }, // 800×800
  { name: 'play-icon', query: 'icon', width: 512, height: 512, scale: 1, rgba: true }, // Google wants a 32-bit PNG
  { name: 'play-feature', query: 'cover=landscape', width: 1024, height: 500, scale: 1, type: 'jpeg' }, // Google wants no transparency
]
const VIDEOS = [
  { name: 'video-landscape', query: 'demo=landscape&record', width: 960, height: 540, scale: 2 }, // 1920×1080
  { name: 'video-portrait', query: 'demo=portrait&record', width: 360, height: 540, scale: 3 }, // 1080×1620
]
const FPS = 30
const MAX_SECONDS = 25 // a demo that never ends stops here
const LIMITS = { seconds: [15, 20], megabytes: 50 }

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = join(root, 'promo', 'out')
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg'
const FFPROBE = process.env.FFPROBE ?? 'ffprobe'

const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function checkFfmpeg() {
  try {
    execFileSync(FFMPEG, ['-version'], { stdio: 'ignore' })
  } catch {
    console.error('ffmpeg not found. Install it (Windows: winget install --id Gyan.FFmpeg -e) and open a new terminal,')
    console.error('or point FFMPEG and FFPROBE at the programs.')
    process.exit(1)
  }
}

/** A tiny DevTools protocol client: send(method, params) and once(event). */
async function connect(port) {
  let page
  for (let tries = 0; !page; tries++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      page = targets.find((target) => target.type === 'page')
    } catch {
      if (tries > 50) throw new Error('Chrome did not start')
      await sleep(200)
    }
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.onopen = resolve
    socket.onerror = reject
  })
  let lastId = 0
  const pending = new Map()
  const waiting = new Map() // event name -> resolve
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`))
      else resolve(message.result)
    } else if (message.method && waiting.has(message.method)) {
      waiting.get(message.method)(message.params)
      waiting.delete(message.method)
    }
  }
  return {
    send(method, params = {}) {
      const id = ++lastId
      socket.send(JSON.stringify({ id, method, params }))
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
    },
    once: (event) => new Promise((resolve) => waiting.set(event, resolve)),
    close: () => socket.close(),
  }
}

async function evaluate(cdp, expression) {
  const { result } = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  return result.value
}

/** Opens a promo page at a size and waits until its fonts are there. */
async function open(cdp, base, { query, width, height, scale }) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
  const loaded = cdp.once('Page.loadEventFired')
  await cdp.send('Page.navigate', { url: `${base}promo/?${query}` })
  await loaded
  await evaluate(cdp, 'document.fonts.ready.then(() => true)')
}

async function screenshot(cdp, file, type = 'png') {
  const { data } = await cdp.send('Page.captureScreenshot', { format: type, quality: type === 'jpeg' ? 95 : undefined })
  writeFileSync(file, Buffer.from(data, 'base64'))
}

/** Width and height of a PNG, from its header. */
function pngSize(file) {
  const header = readFileSync(file).subarray(16, 24)
  return [header.readUInt32BE(0), header.readUInt32BE(4)]
}

async function makeCover(cdp, base, cover) {
  await open(cdp, base, cover)
  await sleep(1500) // the winning line's glow has grown in
  const { name, type = 'png' } = cover
  const file = join(outDir, `${name}.${type}`)
  await screenshot(cdp, file, type)
  if (cover.rgba) {
    const converted = join(outDir, `${name}-rgba.png`) // Chrome saves 24 bits when nothing is see-through
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', file, '-pix_fmt', 'rgba', converted])
    renameSync(converted, file)
  }
  const [w, h] = type === 'png' ? pngSize(file) : [cover.width * cover.scale, cover.height * cover.scale]
  console.log(`${name}.${type}  ${w}×${h}  ${(statSync(file).size / 1024).toFixed(0)} kB`)
}

async function makeVideo(cdp, base, video) {
  const framesDir = join(outDir, `frames-${video.name}`)
  rmSync(framesDir, { recursive: true, force: true })
  mkdirSync(framesDir, { recursive: true })

  // The page's clock stands still until promoAdvance moves it (promo/clock.js)
  await open(cdp, base, video)
  await evaluate(cdp, 'window.promoAdvance(0)')

  for (let frame = 0; frame < MAX_SECONDS * FPS; frame++) {
    await screenshot(cdp, join(framesDir, `${String(frame).padStart(5, '0')}.png`))
    if (await evaluate(cdp, 'window.promoDone === true')) break
    await evaluate(cdp, `window.promoAdvance(${1000 / FPS})`)
  }

  const file = join(outDir, `${video.name}.mp4`)
  execFileSync(FFMPEG, [
    '-y', '-loglevel', 'error',
    '-framerate', String(FPS),
    '-i', join(framesDir, '%05d.png'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
    '-pix_fmt', 'yuv420p', // plays everywhere
    '-movflags', '+faststart',
    '-an', // no sound, as CrazyGames asks
    file,
  ])
  rmSync(framesDir, { recursive: true, force: true })

  const probe = JSON.parse(
    execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file]),
  )
  const seconds = Number(probe.format.duration)
  const megabytes = statSync(file).size / 1024 / 1024
  const { width, height } = probe.streams.find((s) => s.codec_type === 'video')
  const audio = probe.streams.some((s) => s.codec_type === 'audio')
  const ok =
    seconds >= LIMITS.seconds[0] && seconds <= LIMITS.seconds[1] && megabytes <= LIMITS.megabytes && !audio
  console.log(
    `${video.name}.mp4  ${width}×${height}  ${seconds.toFixed(1)} s  ${megabytes.toFixed(1)} MB  ${audio ? 'HAS SOUND' : 'no sound'}  ${ok ? 'OK' : 'OUTSIDE THE LIMITS (15–20 s, 50 MB, no sound)'}`,
  )
}

const wanted = ({ name }) => name.includes(process.argv[2] ?? '')
const covers = COVERS.filter(wanted)
const videos = VIDEOS.filter(wanted)
if (videos.length > 0 || covers.some((cover) => cover.rgba)) checkFfmpeg()
mkdirSync(outDir, { recursive: true })

const server = await createServer({ root, server: { port: 5199, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:5199/'

const port = 9333
const chromePath = CHROMES.find((path) => existsSync(path))
if (!chromePath) throw new Error('No Chrome or Edge found. Set CHROME=... to its program.')
const profile = join(tmpdir(), `drop-sleuth-promo-${process.pid}`)
const chrome = spawn(chromePath, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--hide-scrollbars',
  '--mute-audio',
  '--no-first-run',
  '--no-default-browser-check',
  'about:blank',
])

try {
  const cdp = await connect(port)
  await cdp.send('Page.enable')
  for (const cover of covers) await makeCover(cdp, base, cover)
  for (const video of videos) await makeVideo(cdp, base, video)
  cdp.close()
  console.log(`Done: ${outDir}`)
} finally {
  chrome.kill()
  await server.close()
  await sleep(500)
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
