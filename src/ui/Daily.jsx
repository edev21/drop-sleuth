// The daily puzzle: its card on the home screen and its play screen (#/daily, always today).
// Which level a date gets and the streak: daily.js. The puzzles: src/puzzles/daily.json, made by
// scripts/generate-daily.js and loaded only when the play screen opens, so the first page load
// doesn't grow.

import { useEffect, useState } from 'react'
import { LEVELS } from '../engine/levels.js'
import { Calendar } from './Artwork.jsx'
import { dailyAppMode, dailyLevel, dailyStats, dayName } from './daily.js'
import PlayScreen from './PlayScreen.jsx'
import { formatTime } from './progress.js'
import ScreenHeader from './ScreenHeader.jsx'

const playersName = (level) => (dailyAppMode(level) === 'smart' ? 'Smart players' : 'Random players')
const sizeOf = (level) => `${LEVELS[level].width} × ${LEVELS[level].height}`
const streakText = (days) => `${days}-day streak`

/** On the home screen, above the modes. Needs no puzzle file: the level comes from the date.
 * started: today's puzzle was opened and not finished. */
export function DailyCard({ today, results, started, onOpen }) {
  const level = dailyLevel(today)
  const run = results[today]
  const { current, total } = dailyStats(results, today)
  let meta
  if (run) meta = `✓ Solved in ${formatTime(run.timeMs)} · a new one tomorrow`
  else if (started) meta = 'Started · keep going'
  else if (current > 0) meta = `${streakText(current)} · ${total} solved`
  else if (total > 0) meta = `Start a new streak today · ${total} solved`
  else meta = 'Start a streak today'
  return (
    // data-mode: the colours of the day's players (Normal olive, Smart players wine)
    <button type="button" className="daily-card" data-mode={dailyAppMode(level)} onClick={onOpen}>
      <Calendar day={Number(today.slice(8))} />
      <span className="daily-card-text">
        <strong>Daily puzzle</strong>
        <span>
          {dayName(today)} · {sizeOf(level)} · {playersName(level)}
        </span>
        <span className={`daily-card-meta ${run ? 'solved' : ''}`}>{meta}</span>
      </span>
      <span className="daily-card-arrow" aria-hidden="true">
        ›
      </span>
    </button>
  )
}

/**
 * Plays today's puzzle. The date is fixed when the screen opens, so a puzzle started at 23:58 still
 * counts for that day. results: the saved daily results, onFinish(date, run) saves one.
 * resume(day), onKeep(day, marks): saving it unfinished, as on a stage (PlayScreen.jsx).
 */
export function DailyScreen({ today, results, ruleCheck, onRuleCheck, onFinish, resume, onKeep, onSolvedSound, onBack }) {
  const [date] = useState(today)
  const [days, setDays] = useState(null) // null while loading, 'failed' if the file can't be loaded
  // The best streak before this visit, to tell a new best apart.
  const [bestBefore] = useState(() => dailyStats(results, date).best)

  useEffect(() => {
    let current = true
    import('../puzzles/daily.json')
      .then((file) => current && setDays(file.default.days))
      .catch(() => current && setDays('failed'))
    return () => {
      current = false
    }
  }, [])

  const level = dailyLevel(date)
  const title = `Daily · ${dayName(date, 'short')}`
  const day = Array.isArray(days) ? days.find((d) => d.date === date) : null

  let content
  if (day) {
    const { current } = dailyStats(results, date)
    const newBest = current > bestBefore && current > 1
    content = (
      <PlayScreen
        stage={day}
        pack={{ stages: [day] }}
        title={title}
        record={results[date]}
        ruleCheck={ruleCheck}
        onRuleCheck={onRuleCheck}
        onSolvedSound={onSolvedSound}
        onBack={onBack}
        onFinish={(run) => onFinish(date, run)}
        resume={() => resume(day)}
        onKeep={(marks) => onKeep(day, marks)}
        backLabel="home"
        solvedNote={results[date] && `${streakText(current)}${newBest ? ' · New best streak!' : ''}`}
      />
    )
  } else {
    let text = 'Loading today’s puzzle…'
    if (days === 'failed') text = 'The daily puzzle couldn’t be loaded. Check your connection and try again.'
    else if (days) text = 'No daily puzzle today. New ones are on the way.'
    content = (
      <>
        <ScreenHeader title={title} subtitle={`${sizeOf(level)} · ${playersName(level)}`} backLabel="home" onBack={onBack} />
        <p className="timed-waiting" role="status">
          {text}
        </p>
      </>
    )
  }

  // Its own data-mode, so the colours stay with this day's puzzle even if the date changes meanwhile.
  return (
    <div className="mode-scope" data-mode={dailyAppMode(level)}>
      {content}
    </div>
  )
}
