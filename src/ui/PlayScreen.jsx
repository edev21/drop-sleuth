// Solving one stage: board, number pad, pen/pencil, hints, check, undo/redo, timer, keyboard.
// Give it a `key` per stage, so every stage has its own marks and timer.
// A stage that was left opens again as it was, if the screen gets `resume` and `onKeep`.
// The stage finishes as soon as every token is right, also without pressing Check.

import { useEffect, useMemo, useRef, useState } from 'react'
import { colorOfTurn } from '../engine/board.js'
import {
  checkAnswer,
  isTurnForToken,
  lowerTokens,
  pickHint,
  ruleBreaks,
  setEntry,
  toggleNote,
  stepsFrom,
  tokensOf,
  winningCells,
  withoutLabel,
} from './answers.js'
import Board from './Board.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import { addStep, canRedo, canUndo, redo, startHistory, undo } from './history.js'
import { keyAction, moveSelection, typeDigit } from './keys.js'
import { colorName, goalName, hintsText, SHAPE_NAMES, sizeName } from './labels.js'
import NumberPad from './NumberPad.jsx'
import { formatTime } from './progress.js'
import RuleCheckSwitch from './RuleCheckSwitch.jsx'
import ScreenHeader from './ScreenHeader.jsx'
import { useStopwatch } from './useStopwatch.js'

const NO_CELLS = new Set()
const NO_STEPS = new Map()
const NO_MARKS = { entries: {}, notes: {} }
const DIGIT_WAIT_MS = 700 // how long a first digit waits for a second one (keys.js, typeDigit)

// The solve replay: the tokens fall back in, each landing a little after the one before, so the
// whole board is back in 1 s on any size, and the last token lands exactly at the end. The
// browser runs it as CSS animations with delays (Board.jsx, index.css): one render, no timers per
// token, so it stays smooth.
const REPLAY_MS = 1000
const FULL_FALL_MS = 360 // a fall from the top edge to the bottom row; shorter falls are quicker (Board.jsx)

/** { fullFall, gap } in ms; gap = time between the starts of two tokens. */
const replayTiming = (tokenCount) => ({
  fullFall: FULL_FALL_MS,
  gap: (REPLAY_MS - FULL_FALL_MS) / Math.max(1, tokenCount - 1),
})

/** Players who turned off animations in their device settings get no replay by themselves. */
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** The line above the number pad: which token is selected, and what it can be. */
function SelectedInfo({ token }) {
  if (!token) return <p className="selected-info">Tap a token, then a turn.</p>
  const isRed = token.color === 'R'
  let text = isRed ? 'Red, odd turns' : 'Blue, even turns'
  if (token.hinted) text = `Revealed, turn ${token.given}`
  else if (token.given !== null) text = `Given, turn ${token.given}`
  return (
    <p className="selected-info">
      <span className={`selected-dot ${isRed ? 'red' : 'blue'}`} aria-hidden="true" />
      <strong>{token.label}</strong> {text}
    </p>
  )
}

/** The stage's givens plus the tokens revealed by hints, which behave like givens. */
const withRevealed = (stage, revealed) => ({ ...stage, givens: { ...stage.givens, ...revealed } })

/**
 * title: shown at the top, e.g. "Stage 3".
 * nextLabel: the button after solving; leave it out if there is no next stage.
 * record: the saved best run, if there is one.
 * ruleCheck, onRuleCheck: the rule checker setting (one for all modes) and its switch.
 * onFinish: called once, when every token is first right.
 * onSolvedSound: plays the finish sound: as the last token of the solve replay lands, or at once if
 *   there is no replay.
 * backLabel: where the back button goes ('stages', 'home'); also the solved panel's button.
 * solvedNote: an extra line in the solved panel (the daily streak, a lesson's summary).
 * lesson: a tutorial lesson's text, at the top of the side panel (beside the board on wide screens,
 *   under it on phones), so it never pushes the board down.
 * onSkip: only in timed mode (TimedRun.jsx). Then there is Skip instead of Hint and Restart stage,
 *   no replay, and `header` takes the place of the stage timer. keysOff: TimedRun has a dialog open.
 *
 * resume, onKeep: saving an unfinished stage (unfinished.js); without them nothing is saved.
 *   resume() gives the marks and time to go on from, or null. onKeep(marks) saves them, and
 *   onKeep(null) removes the save once the stage is solved.
 *
 * Restart stage gives the play area a new `key`, so React starts it fresh: empty board, no hints,
 * timer at 0. Only the first round may resume: React builds the new round before it cleans up the old
 * one, so at that moment the old marks are still saved.
 */
export default function PlayScreen(props) {
  const [round, setRound] = useState(0)
  return (
    <StagePlay
      key={round}
      {...props}
      resume={round === 0 ? props.resume : undefined}
      onRestart={() => setRound(round + 1)}
    />
  )
}

function StagePlay({
  stage,
  pack,
  title,
  nextLabel,
  record,
  ruleCheck,
  onRuleCheck,
  onBack,
  onNext,
  onFinish,
  onSolvedSound,
  onRestart,
  onSkip,
  header,
  backLabel = 'stages',
  solvedNote,
  lesson,
  keysOff = false,
  resume,
  onKeep,
}) {
  const timed = Boolean(onSkip)
  const [saved] = useState(() => resume?.() ?? null) // read once, when the stage opens
  const [selected, setSelected] = useState(null)
  // The player's marks, with undo/redo (history.js). entries = pen { label: turn },
  // notes = pencil { label: [turns] }.
  const [history, setHistory] = useState(() =>
    startHistory(saved ? { entries: saved.entries, notes: saved.notes } : NO_MARKS),
  )
  const { entries, notes } = history.present
  const [revealed, setRevealed] = useState(saved?.revealed ?? {}) // hints: { label: turn }
  const [mode, setMode] = useState('pen')
  const [result, setResult] = useState(null) // last Check result, cleared on any change
  const [finishTime, setFinishTime] = useState(null) // set once, when first solved
  const [asking, setAsking] = useState(null) // 'hint' or 'restart' while its confirmation is open
  const [replaying, setReplaying] = useState(false) // the solve replay is running
  const stopwatch = useStopwatch(saved?.timeMs)

  const hintsUsed = Object.keys(revealed).length
  const solved = finishTime !== null
  const isEmpty = Object.keys(entries).length === 0 && Object.keys(notes).length === 0
  const lastColor = colorName(colorOfTurn(stage.solution.length))

  // Revealed tokens behave like givens: locked, and crossed out on the pad.
  const puzzle = useMemo(() => withRevealed(stage, revealed), [stage, revealed])
  const tokens = useMemo(
    () => tokensOf(puzzle).map((t) => ({ ...t, hinted: t.label in revealed })),
    [puzzle, revealed],
  )
  const selectedToken = tokens.find((t) => t.label === selected) ?? null
  const canClearCell =
    selectedToken !== null && selectedToken.given === null && (selected in entries || selected in notes)

  // ----- Keeping an unfinished stage (unfinished.js) -----
  // Saved when the stage opens and after every change. Also when the page is hidden and when the
  // player leaves, because the timer moves on between changes.
  const keep = useRef(null) // the latest version, for the listener and the clean-up below
  useEffect(() => {
    keep.current = () => onKeep?.(solved ? null : { entries, notes, revealed, timeMs: stopwatch.read() })
  })
  useEffect(() => {
    keep.current()
  }, [entries, notes, revealed, solved])
  useEffect(() => {
    const onHide = () => document.hidden && keep.current()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      keep.current()
    }
  }, [])

  function finish(hints) {
    const timeMs = stopwatch.stop()
    setFinishTime(timeMs)
    setSelected(null)
    onFinish({ timeMs, hints })
    if (reducedMotion() || timed) onSolvedSound() // a timed run goes straight to the next board
    else setReplaying(true)
  }

  // ----- Solve replay (see REPLAY_MS above) -----
  // Setting `replaying` gives every token the falling animation; the browser starts it at once.
  // One timer ends it: the finish sound as the last token lands, then the winning line.
  const solvedSound = useRef(onSolvedSound) // App gives a new function on each render; the timer needs the latest
  useEffect(() => {
    solvedSound.current = onSolvedSound
  })
  useEffect(() => {
    if (!replaying) return
    const id = setTimeout(() => {
      solvedSound.current()
      setReplaying(false)
    }, REPLAY_MS)
    return () => clearTimeout(id)
  }, [replaying])

  const marked = ruleCheck && !solved ? ruleBreaks(tokens, entries) : NO_CELLS

  /** One step the player can undo. */
  function changeMarks(next) {
    setHistory(addStep(history, next))
    setResult(null)
  }

  function handlePad(turn) {
    if (!selectedToken || selectedToken.given !== null) return
    // The pad's keys are disabled for these; typed numbers need the same check
    const givenTurns = Object.values(puzzle.givens)
    if (turn > stage.solution.length || !isTurnForToken(selectedToken.color, turn) || givenTurns.includes(turn)) return
    if (mode === 'pencil') return changeMarks({ entries, notes: toggleNote(notes, selected, turn) })
    const next = setEntry(entries, selected, turn)
    changeMarks({ entries: next, notes })
    if (checkAnswer(puzzle, next).solved) finish(hintsUsed) // that was the last token
  }

  function handleHint() {
    setAsking(null)
    const hint = pickHint(stage, entries, revealed, selected)
    if (!hint) return handleCheck() // nothing left to reveal: every token is right
    const nextRevealed = { ...revealed, [hint.label]: hint.turn }
    const nextEntries = withoutLabel(entries, hint.label)
    setRevealed(nextRevealed)
    // A hint can't be undone, so undo stops here: start a new history from now
    setHistory(startHistory({ entries: nextEntries, notes: withoutLabel(notes, hint.label) }))
    setSelected(hint.label)
    setResult(null)
    // The hint may have filled in the last missing token
    if (checkAnswer(withRevealed(stage, nextRevealed), nextEntries).solved) finish(hintsUsed + 1)
  }

  function handleCheck() {
    const check = checkAnswer(puzzle, entries)
    setResult(check)
    if (check.solved && !solved) finish(hintsUsed)
  }

  function handleClearCell() {
    if (!canClearCell) return
    changeMarks({ entries: withoutLabel(entries, selected), notes: withoutLabel(notes, selected) })
  }

  function handleUndo() {
    setHistory(undo(history))
    setResult(null)
  }

  function handleRedo() {
    setHistory(redo(history))
    setResult(null)
  }

  // ----- Keyboard (keys.js says which key does what) -----
  // A first digit may wait for a second one: `pending` holds it, and a timer writes it if no second
  // digit comes. Refs, not state: they don't change what is shown.
  const pending = useRef('')
  const pendingTimer = useRef(null)
  const writePending = useRef(null) // the latest version of the function below, for the timer

  function flushPending() {
    clearTimeout(pendingTimer.current)
    const turn = Number(pending.current)
    pending.current = ''
    if (turn) handlePad(turn)
  }

  function handleKey(event) {
    const action = keyAction(event)
    if (!action || event.defaultPrevented) return
    // Enter is only ours while a number is half typed; otherwise it presses the focused button
    if (action.type === 'enter' && !pending.current) return
    event.preventDefault() // e.g. arrows would scroll the page

    if (action.type === 'digit') {
      const typed = typeDigit(pending.current, action.digit, stage.solution.length)
      clearTimeout(pendingTimer.current)
      pending.current = typed.pending
      if (typed.turn) handlePad(typed.turn)
      else if (typed.pending) pendingTimer.current = setTimeout(() => writePending.current(), DIGIT_WAIT_MS)
      return
    }
    if (action.type === 'enter') return flushPending()

    pending.current = '' // any other key drops a half-typed number
    clearTimeout(pendingTimer.current)
    if (action.type === 'move') setSelected(moveSelection(tokens, selected, action.dx, action.dy))
    else if (action.type === 'escape') setSelected(null)
    else if (action.type === 'clear') handleClearCell()
    else if (action.type === 'mode') setMode(mode === 'pen' ? 'pencil' : 'pen')
    else if (action.type === 'hint' && !timed) setAsking('hint')
    else if (action.type === 'check') handleCheck()
    else if (action.type === 'undo') handleUndo()
    else if (action.type === 'redo') handleRedo()
  }

  // Listens again after every render, so the listener always sees the current state. Not while a
  // dialog is open (it has its own keys; keysOff: one of TimedRun's) or after solving.
  const listening = !asking && !solved && !keysOff
  useEffect(() => {
    writePending.current = flushPending
    if (!listening) return
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })
  useEffect(() => () => clearTimeout(pendingTimer.current), []) // leaving the stage

  return (
    <div className="play-screen">
      <ScreenHeader
        title={title}
        subtitle={`${sizeName(pack)} · ${goalName(pack)} · ${stage.solution.length} tokens`}
        backLabel={backLabel}
        onBack={onBack}
      >
        {header ?? (
          <div className="timer" aria-label="Time">
            {formatTime(stopwatch.elapsed)}
          </div>
        )}
      </ScreenHeader>

      <div className="play">
        <Board
          puzzle={puzzle}
          tokens={tokens}
          entries={entries}
          notes={notes}
          selected={selected}
          lower={lowerTokens(tokens, entries, selected)}
          wrong={result?.wrong ?? []}
          ruleBroken={marked}
          // the line glows from the last token outwards
          winning={solved && !replaying ? stepsFrom(stage.solution.at(-1), winningCells(stage)) : NO_STEPS}
          replay={replaying ? replayTiming(stage.solution.length) : null}
          onSelect={(label) => !solved && setSelected(label === selected ? null : label)}
        />

        {solved ? (
          <section className="side solved" role="status">
            <h2>Solved in {formatTime(finishTime)}</h2>
            <p className="muted">
              {hintsText(hintsUsed).replace('no', 'No')}. {lastColor} completed the line on turn {stage.solution.length}.
            </p>
            {solvedNote && <p className="solved-note">{solvedNote}</p>}
            <div className="actions">
              {nextLabel && (
                <button type="button" className="primary" onClick={onNext}>
                  {nextLabel}
                </button>
              )}
              <button type="button" onClick={onBack}>
                {backLabel[0].toUpperCase() + backLabel.slice(1)}
              </button>
            </div>
          </section>
        ) : (
          <aside className="side">
            {lesson && <p className="lesson">{lesson}</p>}
            <div className="tabs">
              <div role="group" aria-label="Input mode">
                <button type="button" aria-pressed={mode === 'pen'} onClick={() => setMode('pen')}>
                  Pen
                </button>
                <button type="button" aria-pressed={mode === 'pencil'} onClick={() => setMode('pencil')}>
                  Pencil
                </button>
              </div>
              <SelectedInfo token={selectedToken} />
            </div>

            <NumberPad
              tokenCount={stage.solution.length}
              givens={puzzle.givens}
              selectedToken={selectedToken}
              entries={entries}
              notes={notes}
              mode={mode}
              onPress={handlePad}
            />

            <div className="play-actions">
              <div className="actions">
                <button type="button" className="primary" onClick={handleCheck}>
                  Check
                </button>
                {timed ? (
                  <button type="button" onClick={onSkip}>
                    Skip
                  </button>
                ) : (
                  <button type="button" className="hint" onClick={() => setAsking('hint')}>
                    Hint{hintsUsed > 0 ? ` (${hintsUsed})` : ''}
                  </button>
                )}
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="icon-button"
                  disabled={!canUndo(history)}
                  onClick={handleUndo}
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                >
                  <span aria-hidden="true">↶</span>
                </button>
                <button
                  type="button"
                  className="icon-button"
                  disabled={!canRedo(history)}
                  onClick={handleRedo}
                  aria-label="Redo"
                  title="Redo (Ctrl+Y)"
                >
                  <span aria-hidden="true">↷</span>
                </button>
                <button type="button" disabled={!canClearCell} onClick={handleClearCell}>
                  Clear cell
                </button>
                {!timed && (
                  <button type="button" disabled={isEmpty && hintsUsed === 0 && !saved} onClick={() => setAsking('restart')}>
                    Restart stage
                  </button>
                )}
              </div>
            </div>

            <RuleCheckSwitch on={ruleCheck} onChange={onRuleCheck} />

            {result && (
              <p className="status" role="status">
                {`${result.filled} of ${result.total} filled${
                  result.wrong.length ? `, ${result.wrong.length} wrong (marked)` : ', no mistakes so far'
                }.`}
              </p>
            )}
            {record && (
              <p className="best muted">
                Your best: {formatTime(record.timeMs)}, {hintsText(record.hints)}
              </p>
            )}
          </aside>
        )}
      </div>

      {asking === 'hint' && (
        <ConfirmDialog title="Use a hint?" confirmLabel="Use hint" onConfirm={handleHint} onCancel={() => setAsking(null)}>
          <p>
            {selectedToken && selectedToken.given === null
              ? `This shows the correct turn of ${selected} and locks it. If ${selected} is already right, you get a random token that isn't.`
              : "This shows the correct turn of a random token you don't have right yet, and locks it. To choose the token yourself, select it first."}
          </p>
          <p>Your result will say that you used a hint.</p>
        </ConfirmDialog>
      )}
      {asking === 'restart' && (
        <ConfirmDialog
          title="Restart the stage?"
          confirmLabel="Restart"
          onConfirm={onRestart}
          onCancel={() => setAsking(null)}
        >
          <p>This removes all your numbers, pencil marks and hints, and sets the timer back to 0. You can't undo it.</p>
        </ConfirmDialog>
      )}

      <details className="rules">
        <summary>How to play</summary>
        <ul>
          <li>Two players dropped tokens into columns. Each token falls to the lowest empty cell.</li>
          <li>Red moved first: Red on odd turns, Blue on even turns.</li>
          <li>
            The game ended the moment someone made {SHAPE_NAMES[stage.shape]}. No line existed before that last move.
          </li>
          {stage.mods.includes('hard') && <li>In this mode, players never missed a winning move.</li>}
          {stage.mods.includes('block') && (
            <li>
              They also always blocked: if a player could not win, but the opponent could win with a drop right now, the
              player dropped there. With several such columns, they blocked one of them.
            </li>
          )}
          <li>Numbered tokens are given. Find the turn of every other token. There is exactly one answer.</li>
          <li>Use Pencil to note possible turns on a token. Hint reveals one token.</li>
          <li>
            With &ldquo;Mark rule breaks&rdquo; on, a small &ldquo;!&rdquo; marks a number that can&rsquo;t be right:
            higher than a token above it in the same column, or used twice. It never looks at the answer.
          </li>
          <li className="keys-help">
            Keys: arrows choose a token, numbers write a turn, Backspace clears it, P switches pen and pencil, C checks,
            H asks for a hint, Ctrl+Z and Ctrl+Y undo and redo.
          </li>
        </ul>
      </details>
    </div>
  )
}
