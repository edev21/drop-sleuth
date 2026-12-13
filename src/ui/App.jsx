// Top level: picks the screen from the address bar (see routes.js) and holds saved progress.

import { useEffect, useState } from 'react'
import stagesData from '../puzzles/stages.json'
import { FallingBoard } from './Artwork.jsx'
import PlayScreen from './PlayScreen.jsx'
import {
  addRandomSolved,
  loadProgress,
  loadRandomSolved,
  recordResult,
  saveProgress,
  saveRandomSolved,
} from './progress.js'
import RandomStage from './RandomStage.jsx'
import { randomSeed } from './routes.js'
import StageSelect, { ModeSelect, SizeSelect } from './StageSelect.jsx'
import { useRoute } from './useRoute.js'

const packs = stagesData.packs

/** Finds a stage with its pack, its number (1-based) and the next stage's id. */
function findStage(id) {
  for (const pack of packs) {
    const index = pack.stages.findIndex((s) => s.id === id)
    if (index !== -1) return { stage: pack.stages[index], pack, number: index + 1, nextId: pack.stages[index + 1]?.id }
  }
  return null
}

const stagesHash = (packId) => `#/stages/${packId}`
const randomHash = (packId) => `#/random/${packId}/${randomSeed()}`

export default function App() {
  const { route, open, replace, back } = useRoute()
  const [progress, setProgress] = useState(() => loadProgress(window.localStorage))
  const [randomSolved, setRandomSolved] = useState(() => loadRandomSolved(window.localStorage))

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  function handleFinish(id, run) {
    const next = recordResult(progress, id, run)
    setProgress(next)
    saveProgress(next, window.localStorage)
  }

  function handleRandomSolved(packId) {
    const next = addRandomSolved(randomSolved, packId)
    setRandomSolved(next)
    saveRandomSolved(next, window.localStorage)
  }

  const found = route.screen === 'stage' && findStage(route.stageId)
  const pack = packs.find((p) => p.id === route.packId) // only on the stages and random screens
  const mode = route.mode ?? (found ? found.pack : pack)?.mode // undefined on the home screen

  let screen
  if (found) {
    screen = (
      <PlayScreen
        key={found.stage.id}
        stage={found.stage}
        pack={found.pack}
        title={`Stage ${found.number}`}
        nextLabel={found.nextId && 'Next stage'}
        record={progress[found.stage.id]}
        onBack={() => back(stagesHash(found.pack.id))}
        onNext={() => replace(`#/stage/${found.nextId}`)}
        onFinish={(run) => handleFinish(found.stage.id, run)}
      />
    )
  } else if (route.screen === 'random') {
    screen = (
      <RandomStage
        key={`${pack.id}/${route.seed}`}
        pack={pack}
        seed={route.seed}
        onBack={() => back(stagesHash(pack.id))}
        onAnother={() => replace(randomHash(pack.id))}
        onSolved={() => handleRandomSolved(pack.id)}
      />
    )
  } else if (route.screen === 'stages') {
    screen = (
      <StageSelect
        pack={pack}
        progress={progress}
        randomSolved={randomSolved[pack.id] ?? 0}
        onOpen={(id) => open(`#/stage/${id}`)}
        onRandom={() => open(randomHash(pack.id))}
        onBack={() => back(`#/mode/${pack.mode}`)}
      />
    )
  } else if (route.screen === 'mode') {
    screen = (
      <SizeSelect
        mode={route.mode}
        packs={packs}
        progress={progress}
        onOpenPack={(id) => open(stagesHash(id))}
        onBack={() => back('#/')}
      />
    )
  } else {
    screen = (
      <div className="home">
        <header className="home-header">
          <FallingBoard rows={3} fallRow={3} showTurns />
          <div className="home-title">
            <h1>Drop Order</h1>
            <p>Find the order every token was dropped.</p>
          </div>
        </header>
        <main className="menu">
          <h2>Modes</h2>
          <ModeSelect packs={packs} progress={progress} onOpenMode={(id) => open(`#/mode/${id}`)} />
        </main>
      </div>
    )
  }

  // data-mode picks the mode's colours for the whole screen (see index.css)
  return (
    <div className="app" data-mode={mode}>
      {screen}
    </div>
  )
}
