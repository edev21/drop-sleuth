// Solving one stage: board, number pad, pen/pencil, hints, check, timer.
// Used for pack stages (App.jsx) and random ones (RandomStage.jsx).
// Give it a `key` per stage, so opening a stage always starts fresh (and the timer at 0).

import { useMemo, useState } from 'react'
import { colorOfTurn } from '../engine/board.js'
import { checkAnswer, lowerTokens, pickHint, setEntry, toggleNote, tokensOf, winningCells } from './answers.js'
import Board from './Board.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import { colorName, goalName, hintsText, SHAPE_NAMES, sizeName } from './labels.js'
import NumberPad from './NumberPad.jsx'
import { formatTime } from './progress.js'
import ScreenHeader from './ScreenHeader.jsx'
import { useStopwatch } from './useStopwatch.js'

const NO_CELLS = new Set()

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

/**
 * title: shown at the top, e.g. "Stage 3".
 * nextLabel: the button after solving; leave it out if there is no next stage.
 * record: the saved best run, if there is one (never for random stages).
 * onFinish: called once, the first time Check finds everything correct.
 */
export default function PlayScreen({ stage, pack, title, nextLabel, record, onBack, onNext, onFinish }) {
  const [selected, setSelected] = useState(null)
  const [entries, setEntries] = useState({}) // pen: { label: turn }
  const [notes, setNotes] = useState({}) // pencil: { label: [turns] }
  const [revealed, setRevealed] = useState({}) // hints: { label: turn }
  const [mode, setMode] = useState('pen')
  const [result, setResult] = useState(null) // last Check result, cleared on any change
  const [finishTime, setFinishTime] = useState(null) // set once, when first solved
  const [asking, setAsking] = useState(null) // 'hint' or 'clear' while its confirmation is open
  const stopwatch = useStopwatch()

  const hintsUsed = Object.keys(revealed).length
  const solved = finishTime !== null
  const isEmpty = Object.keys(entries).length === 0 && Object.keys(notes).length === 0
  const lastColor = colorName(colorOfTurn(stage.solution.length))

  // Revealed tokens behave like givens: locked, and crossed out on the pad.
  const puzzle = useMemo(() => ({ ...stage, givens: { ...stage.givens, ...revealed } }), [stage, revealed])
  const tokens = useMemo(
    () => tokensOf(puzzle).map((t) => ({ ...t, hinted: t.label in revealed })),
    [puzzle, revealed],
  )
  const selectedToken = tokens.find((t) => t.label === selected) ?? null

  function handlePad(turn) {
    if (!selectedToken || selectedToken.given !== null) return
    if (mode === 'pen') setEntries(setEntry(entries, selected, turn))
    else setNotes(toggleNote(notes, selected, turn))
    setResult(null)
  }

  function handleHint() {
    setAsking(null)
    const hint = pickHint(stage, entries, revealed, selected)
    if (!hint) return handleCheck() // nothing left to reveal: every token is right
    setRevealed({ ...revealed, [hint.label]: hint.turn })
    const { [hint.label]: _entry, ...restEntries } = entries
    const { [hint.label]: _notes, ...restNotes } = notes
    setEntries(restEntries)
    setNotes(restNotes)
    setSelected(hint.label)
    setResult(null)
  }

  function handleCheck() {
    const check = checkAnswer(puzzle, entries)
    setResult(check)
    if (check.solved && !solved) {
      const timeMs = stopwatch.stop()
      setFinishTime(timeMs)
      setSelected(null)
      onFinish({ timeMs, hints: hintsUsed })
    }
  }

  function handleClear() {
    setAsking(null)
    setEntries({})
    setNotes({})
    setResult(null)
  }

  return (
    <div className="play-screen">
      <ScreenHeader
        title={title}
        subtitle={`${sizeName(pack)} · ${goalName(pack)} · ${stage.solution.length} tokens`}
        backLabel="stages"
        onBack={onBack}
      >
        <div className="timer" aria-label="Time">
          {formatTime(stopwatch.elapsed)}
        </div>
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
          winning={solved ? winningCells(stage) : NO_CELLS}
          onSelect={(label) => !solved && setSelected(label === selected ? null : label)}
        />

        {solved ? (
          <section className="side solved" role="status">
            <h2>Solved in {formatTime(finishTime)}</h2>
            <p className="muted">
              {hintsText(hintsUsed).replace('no', 'No')}. {lastColor} completed the line on turn {stage.solution.length}.
            </p>
            <div className="actions">
              {nextLabel && (
                <button type="button" className="primary" onClick={onNext}>
                  {nextLabel}
                </button>
              )}
              <button type="button" onClick={onBack}>
                Stages
              </button>
            </div>
          </section>
        ) : (
          <aside className="side">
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

            <div className="actions">
              <button type="button" className="primary" onClick={handleCheck}>
                Check
              </button>
              <button type="button" className="hint" onClick={() => setAsking('hint')}>
                Hint{hintsUsed > 0 ? ` (${hintsUsed})` : ''}
              </button>
              <button type="button" disabled={isEmpty} onClick={() => setAsking('clear')}>
                Clear
              </button>
            </div>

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
              ? `This shows the correct turn of ${selected} and locks it. If ${selected} is already right, you get the earliest token that isn't.`
              : "This shows the correct turn of the earliest token you don't have right yet, and locks it. To choose the token yourself, select it first."}
          </p>
          <p>Your result will say that you used a hint.</p>
        </ConfirmDialog>
      )}
      {asking === 'clear' && (
        <ConfirmDialog
          title="Clear the board?"
          confirmLabel="Clear all"
          onConfirm={handleClear}
          onCancel={() => setAsking(null)}
        >
          <p>This removes all your numbers and pencil marks. You can't undo it.</p>
          <p>Given tokens and hints stay, and the timer keeps running.</p>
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
        </ul>
      </details>
    </div>
  )
}
