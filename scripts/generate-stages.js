// Generates the fixed stage packs into src/puzzles/stages.json, and prints the time per puzzle.
//
//   npm run generate-stages              20 stages per pack
//   npm run generate-stages -- 30        30 stages per pack
//   npm run generate-stages -- 20 expert
//                                        only packs with "expert" in their id (also "10x10", "expert-9x9");
//                                        the others stay as they are
//
// Seeds are fixed, so running it again gives the same file (unless the engine changes). The file is
// committed: players get exactly these stages.
//
// Order within a pack is a rough "easier first": fewer tokens first, then more givens first.

import { readFileSync, writeFileSync } from 'node:fs'
import { boardKey } from '../src/engine/board.js'
import { generatePuzzle } from '../src/engine/generator.js'
import { PACK_LEVELS } from '../src/engine/levels.js'

const perPack = Number(process.argv[2] ?? 20)
const only = process.argv[3] ?? '' // '' matches every pack
const outFile = new URL('../src/puzzles/stages.json', import.meta.url)

const existing = only ? JSON.parse(readFileSync(outFile, 'utf8')).packs : []
const times = [] // one table row per generated pack
const seconds = (ms) => Number((ms / 1000).toFixed(ms < 100 ? 3 : 2))

const packs = PACK_LEVELS.map((level) => {
  const kept = existing.find((pack) => pack.id === level.name)
  if (kept && !level.name.includes(only)) return kept

  const seen = new Set()
  const found = [] // { puzzle, seed, ms, games }
  for (let seed = 1; found.length < perPack; seed++) {
    const started = performance.now()
    const { puzzle, stats } = generatePuzzle({ level: level.name, seed })
    const ms = performance.now() - started
    // Two seeds can land on the same board or its mirror image. Keep only the first.
    const key = boardKey(puzzle.columns)
    if (seen.has(key)) continue
    seen.add(key)
    found.push({ puzzle, seed, ms, games: stats.attempts })
  }

  found.sort(
    (a, b) =>
      a.puzzle.solution.length - b.puzzle.solution.length ||
      Object.keys(b.puzzle.givens).length - Object.keys(a.puzzle.givens).length,
  )

  const stages = found.map(({ puzzle, seed, ms, games }, i) => {
    const id = `${level.name}-${String(i + 1).padStart(2, '0')}`
    const givens = Object.keys(puzzle.givens).length
    console.log(`${id}  ${seconds(ms)} s  seed ${seed}, ${puzzle.solution.length} tokens, ${givens} givens, ${games} games checked`)
    return { ...puzzle, id }
  })

  const sorted = found.map((f) => f.ms).sort((a, b) => a - b)
  const longest = found.findIndex((f) => f.ms === sorted.at(-1))
  times.push({
    pack: level.name,
    'average s': seconds(sorted.reduce((sum, ms) => sum + ms, 0) / sorted.length),
    'median s': seconds((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2),
    'longest s': seconds(sorted.at(-1)),
    'longest stage': stages[longest].id,
  })
  return { id: level.name, mode: level.mode, stages }
})

// One line per stage: short enough to scroll through, and a diff shows which stages changed.
const packText = ({ stages, ...pack }) =>
  `${JSON.stringify(pack).slice(0, -1)},"stages":[\n${stages.map((s) => JSON.stringify(s)).join(',\n')}\n]}`
writeFileSync(outFile, `{"version":1,"packs":[\n${packs.map(packText).join(',\n')}\n]}\n`)

console.table(times)
console.log(`Wrote ${outFile.pathname}`)
