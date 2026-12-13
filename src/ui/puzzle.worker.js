// Runs in a Web Worker (its own thread), so the page stays responsive while a big board is being
// generated. Gets { level, seed }, sends back the puzzle. If generatePuzzle throws, the page gets
// the worker's 'error' event.

import { generatePuzzle } from '../engine/generator.js'

self.onmessage = ({ data }) => {
  self.postMessage(generatePuzzle(data).puzzle)
}
