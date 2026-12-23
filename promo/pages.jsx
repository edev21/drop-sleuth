// The cover and the demo of the promo pages; promo.jsx says which address shows which.

import { useEffect, useState } from 'react'
import stagesData from '../src/puzzles/stages.json'
import { stepsFrom, tokensOf, winningCells } from '../src/ui/answers.js'
import Board from '../src/ui/Board.jsx'
import PlayScreen from '../src/ui/PlayScreen.jsx'

const COVER_STAGE = 'normal-6x6-024'
const DEMO_STAGE = 'normal-5x5-001'

const stageById = (id) => stagesData.packs.flatMap((pack) => pack.stages).find((stage) => stage.id === id)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const NONE = new Set()

/** The title and a board mid-solve: most turns written in pen, two in pencil, the line glowing. */
export function Cover({ shape }) {
  const stage = stageById(COVER_STAGE)
  const line = winningCells(stage)
  const open = stage.solution.filter((label) => !(label in stage.givens))
  // two tokens outside the line keep pencil notes: their turn and the next one of the same colour
  const pencilled = open.filter((label) => !line.has(label)).slice(-2)
  const entries = {}
  const notes = {}
  for (const label of open) {
    const turn = stage.solution.indexOf(label) + 1
    if (pencilled.includes(label)) notes[label] = [turn, turn + 2].filter((t) => t <= stage.solution.length)
    else entries[label] = turn
  }
  return (
    <div className={`promo-cover ${shape}`} data-mode="normal">
      <h1>
        <span>Drop</span> <span>Sleuth</span>
      </h1>
      <div className="promo-board">
        <Board
          puzzle={stage}
          tokens={tokensOf(stage)}
          entries={entries}
          notes={notes}
          selected={null}
          lower={NONE}
          wrong={[]}
          ruleBroken={NONE}
          winning={stepsFrom(stage.solution.at(-1), line)}
          onSelect={() => {}}
        />
      </div>
    </div>
  )
}

/** Google Play's icon: the favicon on a full square, because Google rounds the corners itself. */
export function Icon() {
  return (
    <div className="promo-icon">
      <img src="/favicon.svg" alt="" />
    </div>
  )
}

// ---------- The demo: the page plays the stage itself, by clicking its own buttons ----------

const tokenButton = (label) =>
  [...document.querySelectorAll('.token')].find((t) => t.getAttribute('aria-label').startsWith(`${label},`))
const padKey = (turn) => [...document.querySelectorAll('.pad-key')].find((key) => key.textContent.trim() === String(turn))
const tab = (name) => [...document.querySelectorAll('.tabs button')].find((button) => button.textContent.trim() === name)

/** The moves of the demo: each step is [what to click, then how long to wait in ms]. */
function demoSteps(stage) {
  const turnOf = (label) => stage.solution.indexOf(label) + 1
  const open = stage.solution.filter((label) => !(label in stage.givens)) // in the order they were played
  const steps = []
  const write = (label, turn, wait = 420) => {
    steps.push([() => tokenButton(label).click(), 330])
    steps.push([() => padKey(turn).click(), wait])
  }
  // 1. Pencil first: two possible turns on a token the player isn't sure about yet
  const unsure = open[3]
  steps.push([() => tab('Pencil').click(), 300])
  steps.push([() => tokenButton(unsure).click(), 330])
  steps.push([() => padKey(turnOf(unsure)).click(), 260])
  steps.push([() => padKey(turnOf(unsure) + 2).click(), 450])
  steps.push([() => tab('Pen').click(), 300])
  // 2. Pen, in the order of play. Once, a move first takes a turn already written on a token of the
  //    same colour (the other colour's keys are off): the rule checker marks both with "!", and the
  //    player corrects it.
  let slipped = false
  for (const [i, label] of open.entries()) {
    const sameColour = open.slice(0, i).find((earlier) => turnOf(earlier) % 2 === turnOf(label) % 2)
    if (!slipped && i >= 2 && sameColour) {
      slipped = true
      write(label, turnOf(sameColour), 1000)
      steps.push([() => padKey(turnOf(label)).click(), 420])
    } else {
      write(label, turnOf(label))
    }
  }
  return steps
}

export function Demo({ shape }) {
  const stage = stageById(DEMO_STAGE)
  const [phase, setPhase] = useState('cover') // cover → play → end

  useEffect(() => {
    let stopped = false
    async function run() {
      await document.fonts.ready
      await sleep(1500) // the first frame is the cover
      if (stopped) return
      setPhase('play')
      await sleep(700)
      for (const [action, wait] of demoSteps(stage)) {
        if (stopped) return
        action()
        await sleep(wait)
      }
      await sleep(2600) // the replay (1 s) and the glowing line
      setPhase('end')
      await sleep(1500)
      window.promoDone = true
    }
    run()
    return () => {
      stopped = true
    }
  }, [stage])

  if (phase !== 'play') return <Cover shape={shape === 'portrait' ? 'portrait' : 'landscape'} />
  return (
    <div className={`app promo-demo ${shape}`} data-mode="normal">
      <PlayScreen
        stage={stage}
        pack={{ stages: [stage] }}
        title="Stage 1"
        nextLabel="Next stage"
        ruleCheck
        onRuleCheck={() => {}}
        onSolvedSound={() => {}}
        onBack={() => {}}
        onNext={() => {}}
        onFinish={() => {}}
      />
    </div>
  )
}
