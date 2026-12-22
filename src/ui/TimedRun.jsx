// Timed mode of one pack (timed.js): as many new boards as you can before the time runs out.
//
//   start    the rules, the best score and a Start button (the first board is already being made)
//   playing  the normal play area (PlayScreen.jsx, with Skip instead of Hint), time left and count
//   over     the score, and Play again
//
// The clock only runs while a board is on screen: never while the next board is still being made,
// while the page is hidden, or while "Leave the run?" is open.
//
// TimedRun keeps the boards that are being made (usePuzzleMaker) across runs; each run is a Run
// with its own key, so Play again starts it fresh with the clock at the full time.

import { useEffect, useRef, useState } from 'react'
import ConfirmDialog from './ConfirmDialog.jsx'
import { goalName, sizeName } from './labels.js'
import PlayScreen from './PlayScreen.jsx'
import { formatTime } from './progress.js'
import ScreenHeader from './ScreenHeader.jsx'
import { timeLimit } from './timed.js'
import { createStopwatch } from './useStopwatch.js'
import { usePuzzleMaker } from './usePuzzleMaker.js'

/**
 * pack: the stage pack (its id is the generator's level name)
 * best: the best score so far, or undefined
 * ruleCheck, onRuleCheck: the rule checker setting, as on a stage
 * onSolvedSound: plays the finish sound, for every solved board
 * onEnd(solved): a run ended (time up); App saves the best score
 * onBack: back to the pack's stage list
 */
export default function TimedRun(props) {
  const { ready, drop, failed } = usePuzzleMaker(props.pack.id)
  const [run, setRun] = useState(0)
  return (
    <Run
      key={run}
      {...props}
      board={ready[0] ?? null}
      failed={failed}
      onDone={drop}
      startNow={run > 0} // Play again skips the start card
      onAgain={() => setRun(run + 1)}
    />
  )
}

function Run({ pack, best, ruleCheck, onRuleCheck, onSolvedSound, onEnd, onBack, board, failed, onDone, startNow, onAgain }) {
  const limit = timeLimit(pack)
  const [phase, setPhase] = useState(startNow ? 'playing' : 'start')
  const [solved, setSolved] = useState(0)
  const [leftMs, setLeftMs] = useState(limit)
  const [asking, setAsking] = useState(false) // "Leave the run?" is open
  const [bestBefore] = useState(best ?? 0) // to say "New best!" at the end
  const [watch] = useState(() => createStopwatch())

  // ----- The clock -----
  const running = phase === 'playing' && board !== null && !asking
  const end = useRef(null) // the latest version of timeUp, for the interval below
  useEffect(() => {
    end.current = () => {
      setPhase('over')
      onEnd(solved)
      onDone() // the half-done board goes, so the next run starts with a new one
    }
  })
  useEffect(() => {
    if (!running) return
    const followPage = () => (document.hidden ? watch.pause() : watch.start())
    followPage()
    document.addEventListener('visibilitychange', followPage)
    let ended = false
    const id = setInterval(() => {
      const left = limit - watch.read()
      setLeftMs(Math.max(0, left))
      if (left <= 0 && !ended) {
        ended = true // once, even if the interval fires again before React stops it
        end.current()
      }
    }, 200)
    return () => {
      watch.pause()
      document.removeEventListener('visibilitychange', followPage)
      clearInterval(id)
    }
  }, [running, watch, limit])

  function handleBack() {
    if (phase === 'playing') setAsking(true)
    else onBack()
  }

  const title = `Timed ${sizeName(pack)}`
  const subtitle = `${goalName(pack)} · ${formatTime(limit)}`
  const clock = (
    <div className="timed-status">
      <span className="timer" aria-label="Time left">
        {formatTime(Math.ceil(leftMs / 1000) * 1000)}
      </span>
      {/* key: the number gets a short tick each time it goes up (index.css, .timed-count) */}
      <span key={solved} className="timed-count" aria-label={`${solved} solved`}>
        ✓ {solved}
      </span>
    </div>
  )
  const leaveDialog = asking && (
    <ConfirmDialog title="Leave the run?" confirmLabel="Leave" onConfirm={onBack} onCancel={() => setAsking(false)}>
      <p>This run won&rsquo;t count.</p>
    </ConfirmDialog>
  )

  if (phase === 'playing' && board) {
    return (
      <>
        <PlayScreen
          key={board.id}
          stage={board}
          pack={pack}
          title={title}
          backLabel="stages"
          header={clock}
          keysOff={asking} // the dialog has its own keys
          ruleCheck={ruleCheck}
          onRuleCheck={onRuleCheck}
          onBack={handleBack}
          onFinish={() => {
            setSolved(solved + 1)
            onDone()
          }}
          onSkip={onDone}
          onSolvedSound={onSolvedSound}
        />
        {leaveDialog}
      </>
    )
  }

  return (
    <div className="play-screen">
      <ScreenHeader title={title} subtitle={subtitle} backLabel="stages" onBack={handleBack}>
        {phase === 'playing' && clock}
      </ScreenHeader>
      <main className="timed-card">
        {phase === 'start' && (
          <>
            <h2>As many as you can in {formatTime(limit)}</h2>
            <p>Every board is new. Skipping is free, and there are no hints.</p>
            <p className="muted">{best ? `Your best: ${best} solved` : 'No score yet.'}</p>
            <div className="actions">
              <button type="button" className="primary" onClick={() => setPhase('playing')}>
                Start
              </button>
            </div>
          </>
        )}
        {phase === 'playing' && (
          <p className="timed-waiting" role="status">
            {failed ? 'Sorry, no new board could be made. Try again later.' : 'Making the next board… The clock is stopped.'}
          </p>
        )}
        {phase === 'over' && (
          <>
            <h2>Time&rsquo;s up</h2>
            <p className="timed-score">
              {solved} solved
            </p>
            {(solved > 0 || bestBefore > 0) && (
              <p className={solved > bestBefore ? 'timed-new-best' : 'muted'}>
                {solved > bestBefore ? 'New best!' : `Your best: ${bestBefore} solved`}
              </p>
            )}
            <div className="actions">
              <button type="button" className="primary" onClick={onAgain}>
                Play again
              </button>
              <button type="button" onClick={onBack}>
                Stages
              </button>
            </div>
          </>
        )}
      </main>
      {leaveDialog}
    </div>
  )
}
