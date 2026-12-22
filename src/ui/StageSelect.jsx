// Choosing a stage, in three steps:
//   ModeSelect  (home)       one big button per mode (Easy, Normal, Smart players)
//   SizeSelect  (one mode)   one button per pack: its board size, and in Easy its rules too
//   StageSelect (one pack)   one round button per stage, in pages of 20 (pages.js), and the
//                            pack's timed mode above them (TimedRun.jsx)
// Locked sizes and timed modes say what opens them (unlocks.js).

import { APP_MODES, MODES } from '../engine/levels.js'
import { Lock, ModeTokens, TinyBoard } from './Artwork.jsx'
import { goalName, hintsText, sizeName } from './labels.js'
import { pageCount, stagesOnPage } from './pages.js'
import { formatTime } from './progress.js'
import ScreenHeader from './ScreenHeader.jsx'
import { timeLimit } from './timed.js'
import { packLock, timedLock } from './unlocks.js'

const finishedCount = (stages, progress) => stages.filter((s) => progress[s.id]).length
const finishedText = (stages, progress) => `${finishedCount(stages, progress)}/${stages.length} finished`

/** The example board in the pack list: the pack's stage whose board is closest to 60% full. */
function exampleStage(pack) {
  const distance = ({ solution, width, height }) => Math.abs(solution.length / (width * height) - 0.6)
  return pack.stages.reduce((best, stage) => (distance(stage) < distance(best) ? stage : best))
}

export function ModeSelect({ packs, progress, onOpenMode }) {
  return (
    <div className="mode-list">
      {Object.entries(APP_MODES).map(([mode, info]) => {
        const stages = packs.filter((p) => p.appMode === mode).flatMap((p) => p.stages)
        return (
          // data-mode gives the card its mode's colours (see index.css)
          <button type="button" key={mode} data-mode={mode} className="mode-card" onClick={() => onOpenMode(mode)}>
            <span className="mode-card-title">
              {info.label}
              <ModeTokens mode={mode} />
            </span>
            <span>{info.description}</span>
            <span className="mode-card-meta">{finishedText(stages, progress)}</span>
          </button>
        )
      })}
    </div>
  )
}

export function SizeSelect({ mode, packs, progress, onOpenPack, onBack }) {
  const info = APP_MODES[mode]
  const modePacks = packs.filter((pack) => pack.appMode === mode)
  // Easy mixes random and smart players, so its buttons say which. In the other modes it's the same for all.
  const mixedRules = new Set(modePacks.map((pack) => pack.mode)).size > 1
  return (
    <>
      <ScreenHeader band title={info.label} subtitle={info.description} backLabel="modes" onBack={onBack}>
        <ModeTokens mode={mode} />
      </ScreenHeader>
      <main className="menu">
        {modePacks.map((pack) => {
          const lock = packLock(pack, packs, progress)
          // A locked card can't be tapped, and says why. aria-disabled (not disabled), so screen
          // readers still read it out.
          const why = lock && `Finish ${lock.needed} stages of ${sizeName(lock.previous)} to open`
          return (
            <button
              type="button"
              key={pack.id}
              className={`size-button ${lock ? 'locked' : ''}`}
              aria-disabled={lock ? 'true' : undefined}
              aria-label={lock ? `${sizeName(pack)}, locked. ${why}, ${lock.finished} of ${lock.needed} done.` : undefined}
              onClick={() => !lock && onOpenPack(pack.id)}
            >
              <TinyBoard stage={exampleStage(pack)} />
              {lock ? (
                // the reason goes under the name, where a phone has room for it on one or two lines
                <span className="size-locked">
                  <span className="size-name">{sizeName(pack)}</span>
                  <span className="lock-line">
                    <Lock />
                    <span>
                      {why} · {lock.finished}/{lock.needed}
                    </span>
                  </span>
                </span>
              ) : (
                <span className="size-name">{sizeName(pack)}</span>
              )}
              {!lock && (
                <span className="size-info">
                  <span>{goalName(pack)}</span>
                  {mixedRules && <span>{MODES[pack.mode].label}</span>}
                  <span className="muted">{finishedText(pack.stages, progress)}</span>
                </span>
              )}
            </button>
          )
        })}
      </main>
    </>
  )
}

/** started: opened before and not finished. A finished stage stays filled, also while it is replayed. */
function StageButton({ number, stage, record, started, onOpen }) {
  const label = record
    ? `Stage ${number}, finished in ${formatTime(record.timeMs)}, ${hintsText(record.hints)}`
    : `Stage ${number}, ${started ? 'started' : 'not finished'}`
  const state = record ? (record.hints === 0 ? 'done no-hints' : 'done') : started ? 'started' : ''

  return (
    <button type="button" className={`stage ${state}`} onClick={() => onOpen(stage.id)} aria-label={label}>
      <span className="stage-number">{number}</span>
      {record && <span className="stage-time">{formatTime(record.timeMs)}</span>}
    </button>
  )
}

/** ‹ 1 2 3 › under the stage grid. A page with every stage finished gets a dot. */
function PageBar({ stages, page, progress, onPage }) {
  const pages = Array.from({ length: pageCount(stages.length) }, (_, i) => i + 1)
  const allFinished = (p) => stagesOnPage(stages, p).every(({ stage }) => progress[stage.id])
  return (
    <nav className="page-bar" aria-label="Stage pages">
      <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
        ‹
      </button>
      {pages.map((p) => (
        <button
          type="button"
          key={p}
          className={allFinished(p) ? 'page-done' : ''}
          aria-current={p === page ? 'page' : undefined}
          aria-label={`Page ${p}${allFinished(p) ? ', all finished' : ''}`}
          onClick={() => onPage(p)}
        >
          {p}
        </button>
      ))}
      <button type="button" disabled={page === pages.length} onClick={() => onPage(page + 1)} aria-label="Next page">
        ›
      </button>
    </nav>
  )
}

/** Timed mode of the pack: a card above the stages. Locked until enough stages here are finished. */
function TimedCard({ pack, progress, best, onTimed }) {
  const lock = timedLock(pack, progress)
  if (lock) {
    return (
      <div className="timed-entry locked" role="note">
        <Lock />
        <span>
          <strong>Timed</strong>: finish {lock.needed} stages here to open
        </span>
        <span className="muted">
          {lock.finished}/{lock.needed}
        </span>
      </div>
    )
  }
  return (
    <button type="button" className="timed-entry" onClick={onTimed}>
      <strong>Timed</strong>
      <span>{formatTime(timeLimit(pack))}</span>
      <span className="muted">{best ? `Best ${best}` : 'No score yet'}</span>
      <span aria-hidden="true">›</span>
    </button>
  )
}

/** isStarted(id): was this stage opened and not finished (unfinished.js)? */
export default function StageSelect({ pack, page, progress, isStarted, timedBest, onOpen, onPage, onTimed, onBack }) {
  const many = pageCount(pack.stages.length) > 1
  const shown = stagesOnPage(pack.stages, page)
  return (
    <>
      <ScreenHeader
        band
        title={sizeName(pack)}
        subtitle={`${MODES[pack.mode].label} · ${goalName(pack)}`}
        backLabel={APP_MODES[pack.appMode].label}
        onBack={onBack}
      />
      <main className="menu">
        <TimedCard pack={pack} progress={progress} best={timedBest} onTimed={onTimed} />
        <div className="stages-heading">
          <h2>{many ? `Stages ${shown[0].number}–${shown.at(-1).number}` : 'Stages'}</h2>
          <span className="muted">{finishedText(pack.stages, progress)}</span>
        </div>
        <div className="stage-grid">
          {shown.map(({ stage, number }) => (
            <StageButton
              key={stage.id}
              number={number}
              stage={stage}
              record={progress[stage.id]}
              started={isStarted(stage.id)}
              onOpen={onOpen}
            />
          ))}
        </div>
        {many && <PageBar stages={pack.stages} page={page} progress={progress} onPage={onPage} />}
        <p className="stage-legend muted">
          <span className="legend-dot no-hints" /> No hints
          <span className="legend-dot" /> With hints
          <span className="legend-dot started" /> Started
        </p>
      </main>
    </>
  )
}
