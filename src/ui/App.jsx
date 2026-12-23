// Top level: picks the screen from the address bar (see routes.js) and holds saved progress,
// settings, timed best scores and daily results.

import { useEffect, useRef, useState } from 'react'
import { PACK_LEVELS } from '../engine/levels.js'
import stagesData from '../puzzles/stages.json'
import { FallingBoard, Gear } from './Artwork.jsx'
import { DailyCard, DailyScreen } from './Daily.jsx'
import { dailyId, loadDaily, recordDaily, saveDaily, todayKey } from './daily.js'
import { pageOf } from './pages.js'
import PlayScreen from './PlayScreen.jsx'
import { loadProgress, recordResult, saveProgress, withSaved } from './progress.js'
import { stagesHash } from './routes.js'
import Settings, { About } from './Settings.jsx'
import { loadSettings, saveSettings } from './settings.js'
import { playClick, playFinish, wakeSound } from './sound.js'
import StageSelect, { ModeSelect, SizeSelect } from './StageSelect.jsx'
import { loadTimed, recordTimed, saveTimed } from './timed.js'
import TimedRun from './TimedRun.jsx'
import Tutorial from './Tutorial.jsx'
import { FIRST_STAGE, LESSONS } from './tutorial.js' // the first visit is in main.jsx
import { isStarted, loadUnfinished, saveUnfinished } from './unfinished.js'
import { packLock, timedLock } from './unlocks.js'
import { useRoute } from './useRoute.js'
import { useTheme } from './useTheme.js'

/**
 * The stage packs from stages.json, each with what levels.js says about it:
 * appMode (Easy, Normal, Smart players) and its rules `mode`.
 */
const packs = stagesData.packs.map((pack) => {
  const { appMode } = PACK_LEVELS.find((level) => level.name === pack.id)
  return { ...pack, appMode }
})

/** Finds a stage with its pack, its number (1-based) and the next stage's id. */
function findStage(id) {
  for (const pack of packs) {
    const index = pack.stages.findIndex((s) => s.id === id)
    if (index !== -1) return { stage: pack.stages[index], pack, number: index + 1, nextId: pack.stages[index + 1]?.id }
  }
  return null
}

/** storage: where everything is saved (main.jsx), or null when that is blocked. */
export default function App({ storage }) {
  const { route, open, replace, jump, back } = useRoute()
  const [progress, setProgress] = useState(() => loadProgress(storage))
  const [settings, setSettings] = useState(() => loadSettings(storage))
  const [timedBest, setTimedBest] = useState(() => loadTimed(storage))
  const [dailyResults, setDailyResults] = useState(() => loadDaily(storage))
  const [today, setToday] = useState(() => todayKey())
  useTheme(settings.theme)

  // One click sound for every button in the game (the tokens and number keys are buttons too).
  // The listener is added once; it reads the volume from a ref, which always holds the current one.
  const volume = useRef(settings.volume)
  useEffect(() => {
    volume.current = settings.volume
  }, [settings.volume])
  useEffect(() => {
    const onClick = (event) => {
      const button = event.target.closest('button')
      if (button && !button.disabled) playClick(volume.current)
    }
    const onKey = () => wakeSound(volume.current)
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  // A phone left open overnight: when the page comes back into view, the date may have changed.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && setToday(todayKey())
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  // A new screen starts at the top. Not when only the page of a stage list changes: then the page
  // buttons stay under the player's finger.
  const { screen: screenName, packId, stageId, mode: modeId } = route
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screenName, packId, stageId, modeId])

  function handleSettings(next) {
    setSettings(next)
    saveSettings(next, storage)
  }

  // withSaved: another tab may have saved results since this one loaded; keep those too
  function handleFinish(id, run) {
    const next = recordResult(withSaved(progress, loadProgress(storage)), id, run)
    setProgress(next)
    saveProgress(next, storage)
  }

  function handleDailyFinish(date, run) {
    const next = recordDaily(withSaved(dailyResults, loadDaily(storage)), date, run)
    setDailyResults(next)
    saveDaily(next, storage)
  }

  function handleTimedEnd(packId, solved) {
    const next = recordTimed(withSaved(timedBest, loadTimed(storage)), packId, solved)
    setTimedBest(next)
    saveTimed(next, storage)
  }

  const found = route.screen === 'stage' && findStage(route.stageId)
  const pack = packs.find((p) => p.id === route.packId) // on the stages and timed screens
  const mode = route.mode ?? (found ? found.pack : pack)?.appMode // undefined on the home screen

  // A typed or saved address to something not open yet goes to the mode's sizes instead, where the
  // locked card says what opens it.
  const routePack = found ? found.pack : pack
  const blocked =
    routePack &&
    (packLock(routePack, packs, progress) !== null ||
      (route.screen === 'timed' && timedLock(routePack, progress) !== null))
  const blockedTo = blocked ? `#/mode/${routePack.appMode}` : null
  useEffect(() => {
    if (blockedTo) replace(blockedTo)
  }, [blockedTo, replace]) // replace is new on every render, so this runs often but only acts when blocked

  let screen
  if (blocked) {
    screen = null // for the moment until the address is replaced
  } else if (route.screen === 'tutorial') {
    const number = route.lesson
    screen = (
      <Tutorial
        number={number}
        ruleCheck={settings.ruleCheck}
        onRuleCheck={(ruleCheck) => handleSettings({ ...settings, ruleCheck })}
        onSolvedSound={() => playFinish(volume.current)}
        // replace: the back button leaves the tutorial instead of going through its lessons
        // jump: from stage 1 the back arrow goes to the stage list, not to where the tutorial was opened
        onNext={() => (number < LESSONS.length ? replace(`#/tutorial/${number + 1}`) : jump(`#/stage/${FIRST_STAGE}`))}
        onSkip={() => back('#/')}
      />
    )
  } else if (route.screen === 'daily') {
    screen = (
      <DailyScreen
        today={today}
        results={dailyResults}
        ruleCheck={settings.ruleCheck}
        onRuleCheck={(ruleCheck) => handleSettings({ ...settings, ruleCheck })}
        onSolvedSound={() => playFinish(volume.current)}
        onFinish={handleDailyFinish}
        resume={(day) => loadUnfinished('daily', day, storage)}
        onKeep={(day, marks) => saveUnfinished('daily', day, marks, storage)}
        onBack={() => back('#/')}
      />
    )
  } else if (route.screen === 'timed') {
    screen = (
      <TimedRun
        key={pack.id}
        pack={pack}
        best={timedBest[pack.id]}
        ruleCheck={settings.ruleCheck}
        onRuleCheck={(ruleCheck) => handleSettings({ ...settings, ruleCheck })}
        onSolvedSound={() => playFinish(volume.current)}
        onEnd={(solved) => handleTimedEnd(pack.id, solved)}
        onBack={() => back(stagesHash(pack.id))}
      />
    )
  } else if (found) {
    screen = (
      <PlayScreen
        key={found.stage.id}
        stage={found.stage}
        pack={found.pack}
        title={`Stage ${found.number}`}
        nextLabel={found.nextId && 'Next stage'}
        record={progress[found.stage.id]}
        ruleCheck={settings.ruleCheck}
        onRuleCheck={(ruleCheck) => handleSettings({ ...settings, ruleCheck })}
        onSolvedSound={() => playFinish(volume.current)}
        onBack={() => back(stagesHash(found.pack.id, pageOf(found.number)))}
        onNext={() => replace(`#/stage/${found.nextId}`)}
        onFinish={(run) => handleFinish(found.stage.id, run)}
        resume={() => loadUnfinished(found.stage.id, found.stage, storage)}
        onKeep={(marks) => saveUnfinished(found.stage.id, found.stage, marks, storage)}
      />
    )
  } else if (route.screen === 'settings') {
    screen = (
      <Settings
        settings={settings}
        onChange={handleSettings}
        onAbout={() => open('#/about')}
        onTutorial={() => open('#/tutorial/1')}
        onBack={() => back('#/')}
      />
    )
  } else if (route.screen === 'about') {
    screen = <About onBack={() => back('#/settings')} />
  } else if (route.screen === 'stages') {
    screen = (
      <StageSelect
        pack={pack}
        page={route.page}
        progress={progress}
        isStarted={(id) => isStarted(id, id, storage)}
        timedBest={timedBest[pack.id]}
        onTimed={() => open(`#/timed/${pack.id}`)}
        onOpen={(id) => open(`#/stage/${id}`)}
        // replace, not open: the back button goes up to the packs, not through the pages
        onPage={(page) => replace(stagesHash(pack.id, page))}
        onBack={() => back(`#/mode/${pack.appMode}`)}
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
          <button type="button" className="settings-button" aria-label="Settings" onClick={() => open('#/settings')}>
            <Gear />
          </button>
          <div className="home-title">
            <h1>Drop Sleuth</h1>
            <p>Find the order every token was dropped.</p>
          </div>
        </header>
        <main className="menu">
          <DailyCard
            today={today}
            results={dailyResults}
            started={isStarted('daily', dailyId(today), storage)}
            onOpen={() => open('#/daily')}
          />
          <h2>Modes</h2>
          <ModeSelect packs={packs} progress={progress} onOpenMode={(id) => open(`#/mode/${id}`)} />
          <button type="button" className="about-button home-tutorial" onClick={() => open('#/tutorial/1')}>
            How to play <span aria-hidden="true">›</span>
          </button>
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
