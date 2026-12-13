// Turn buttons 1..N. They look printed with the pen and handwritten with the pencil (index.css).
// A tap writes the turn on the selected token (pen) or toggles a mark (pencil).
//
// - wrong colour for the selected token  -> disabled (Red takes odd turns only)
// - belongs to a given                   -> crossed out and disabled
// - written on another token             -> crossed out but still tappable (duplicates are allowed)

import { isTurnForToken } from './answers.js'

export default function NumberPad({ tokenCount, givens, selectedToken, entries, notes, mode, onPress }) {
  // turn -> labels that have it written in (pen); several tokens may share a turn
  const usedBy = {}
  for (const [label, turn] of Object.entries(entries)) (usedBy[turn] ??= []).push(label)
  // turn -> label of the given that owns it
  const givenBy = Object.fromEntries(Object.entries(givens).map(([label, turn]) => [turn, label]))

  const canEdit = selectedToken && selectedToken.given === null
  const selectedLabel = selectedToken?.label
  const selectedNotes = (selectedLabel && notes[selectedLabel]) || []
  const turns = Array.from({ length: tokenCount }, (_, i) => i + 1)

  return (
    <div className={`pad ${mode}`}>
      {turns.map((turn) => {
        const given = givenBy[turn]
        const others = (usedBy[turn] ?? []).filter((label) => label !== selectedLabel)
        const enabled = canEdit && !given && isTurnForToken(selectedToken.color, turn)
        const active = mode === 'pen' ? entries[selectedLabel] === turn : selectedNotes.includes(turn)

        const classes = [
          'pad-key',
          turn % 2 === 1 ? 'odd' : 'even',
          active ? 'active' : '',
          given ? 'given-turn' : '',
          others.length > 0 ? 'used' : '',
        ].filter(Boolean)

        let title
        if (given) title = `Given: ${given}`
        else if (others.length > 0) title = `Used by ${others.join(', ')}`

        return (
          <button
            type="button"
            key={turn}
            className={classes.join(' ')}
            disabled={!enabled}
            aria-pressed={active}
            aria-label={title ? `${turn}, ${title}` : String(turn)}
            title={title}
            onClick={() => onPress(turn)}
          >
            {turn}
          </button>
        )
      })}
    </div>
  )
}
