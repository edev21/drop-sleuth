// The covers and the gameplay video for CrazyGames and the pictures for Google Play, drawn with the game's own components and CSS,
// so they always look exactly like the game. Dev only; scripts/promo.js opens these and saves them:
//
//   /promo/?cover=landscape|portrait|square   a cover: the title and a board mid-solve
//   /promo/?icon                              Google Play's icon
//   /promo/?demo=landscape|portrait           a scripted solve on the real play screen, between two
//                                             covers (the video's first frame must be the cover)
//
// The demo sets window.promoDone = true when it is over. With `record` in the address it runs on
// clock.js, which the recording script moves on frame by frame.

import './clock.js' // first: with ?record, the game's timers run on the recording's clock
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource-variable/newsreader/opsz-italic.css'
import '@fontsource-variable/instrument-sans/wght.css'
import '../src/index.css'
import './promo.css'
import { Cover, Demo, Icon } from './pages.jsx'

const params = new URLSearchParams(window.location.search)
let page = <Cover shape={params.get('cover') ?? 'landscape'} />
if (params.has('demo')) page = <Demo shape={params.get('demo')} />
if (params.has('icon')) page = <Icon />
createRoot(document.getElementById('root')).render(<StrictMode>{page}</StrictMode>)
