// Choosing a stage, in three steps:
//   ModeSelect  (home)       one big button per mode
//   SizeSelect  (one mode)   one button per board size
//   StageSelect (one pack)   a random stage button, then one round button per stage

import { APP_MODES, MODES } from '../engine/levels.js'
import { ModeTokens, TinyBoard } from './Artwork.jsx'
import { goalName, hintsText, sizeName } from './labels.js'
import { formatTime } from './progress.js'
import ScreenHeader from './ScreenHeader.jsx'

const finishedText = (stages, progress) =>
  `${stages.filter((s) => progress[s.id]).length}/${stages.length} finished`

/** The example board in the size list: the pack's stage whose board is closest to 60% full. */
function exampleStage(pack) {
  const distance = ({ solution, width, height }) => Math.abs(solution.length / (width * height) - 0.6)
  return pack.stages.reduce((best, stage) => (distance(stage) < distance(best) ? stage : best))
}

export function ModeSelect({ packs, progress, onOpenMode }) {
  return (
    <div className="mode-list">
      {APP_MODES.map((mode) => {
        const info = MODES[mode]
        const stages = packs.filter((p) => p.mode === mode).flatMap((p) => p.stages)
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
  const info = MODES[mode]
  return (
    <>
      <ScreenHeader band title={info.label} subtitle={info.description} backLabel="modes" onBack={onBack}>
        <ModeTokens mode={mode} />
      </ScreenHeader>
      <main className="menu">
        {packs
          .filter((pack) => pack.mode === mode)
          .map((pack) => (
            <button type="button" key={pack.id} className="size-button" onClick={() => onOpenPack(pack.id)}>
              <TinyBoard stage={exampleStage(pack)} />
              <span className="size-name">{sizeName(pack)}</span>
              <span className="size-info">
                <span>{goalName(pack)}</span>
                <span className="muted">{finishedText(pack.stages, progress)}</span>
              </span>
            </button>
          ))}
      </main>
    </>
  )
}

function StageButton({ number, stage, record, onOpen }) {
  const label = record
    ? `Stage ${number}, finished in ${formatTime(record.timeMs)}, ${hintsText(record.hints)}`
    : `Stage ${number}, not finished`
  const state = record ? (record.hints === 0 ? 'done no-hints' : 'done') : ''

  return (
    <button type="button" className={`stage ${state}`} onClick={() => onOpen(stage.id)} aria-label={label}>
      <span className="stage-number">{number}</span>
      {record && <span className="stage-time">{formatTime(record.timeMs)}</span>}
    </button>
  )
}

export default function StageSelect({ pack, progress, randomSolved, onOpen, onRandom, onBack }) {
  return (
    <>
      <ScreenHeader
        band
        title={sizeName(pack)}
        subtitle={`${MODES[pack.mode].label} · ${goalName(pack)}`}
        backLabel="board sizes"
        onBack={onBack}
      >
        <button type="button" className="random-button" onClick={onRandom}>
          Random stage
        </button>
      </ScreenHeader>
      <main className="menu">
        <div className="stages-heading">
          <h2>Stages</h2>
          <span className="muted">
            {finishedText(pack.stages, progress)} · {randomSolved} random solved
          </span>
        </div>
        <div className="stage-grid">
          {pack.stages.map((stage, i) => (
            <StageButton key={stage.id} number={i + 1} stage={stage} record={progress[stage.id]} onOpen={onOpen} />
          ))}
        </div>
        <p className="stage-legend muted">
          <span className="legend-dot no-hints" /> No hints
          <span className="legend-dot" /> With hints
        </p>
      </main>
    </>
  )
}
