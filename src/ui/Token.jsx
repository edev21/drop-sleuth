// One token on the board: shows a given turn, the player's turn, or pencil marks.
// wrong:      wrong compared to the answer (after Check)
// ruleBroken: its number breaks a rule (the rule checker, answers.js ruleBreaks)
// winning:    part of the line that ended the game (after solving). Only for screen readers: the
//             glow is drawn on the cell (Board.jsx, .cell-winning)
// drop:       during the solve replay { rows, delay, duration }: it falls `rows` rows, starting
//             `delay` ms after the replay starts (index.css, .dropping). Else null.

import { colorName } from './labels.js'

/** Few pencil marks are drawn big, many small. Returns the CSS class for `count` marks. */
const notesSize = (count) => (count <= 2 ? 'few' : count <= 4 ? 'some' : 'many')

export default function Token({ token, entry, notes, selected, wrong, ruleBroken, winning, drop, onSelect }) {
  const { label, color, given } = token
  const turn = given ?? entry

  const classes = ['token', color === 'R' ? 'red' : 'blue']
  if (given !== null) classes.push('given')
  if (selected) classes.push('selected')
  if (wrong) classes.push('wrong')
  if (ruleBroken) classes.push('rule-broken')
  if (drop) classes.push('dropping')

  const name = `${label}, ${colorName(color)}`
  const description =
    (given !== null
      ? `${name}, given turn ${given}`
      : `${name}${entry ? `, turn ${entry}` : ''}${wrong ? ', wrong' : ''}${ruleBroken ? ', breaks a rule' : ''}${notes?.length ? `, notes ${notes.join(' ')}` : ''}`) +
    (winning ? ', in the winning line' : '')

  return (
    <button
      type="button"
      className={classes.join(' ')}
      style={
        drop
          ? { '--fall': drop.rows, animationDelay: `${drop.delay}ms`, animationDuration: `${drop.duration}ms` }
          : undefined
      }
      onClick={() => onSelect(label)}
      aria-label={description}
      aria-pressed={selected}
    >
      {turn !== undefined && turn !== null ? (
        <span className="turn">{turn}</span>
      ) : (
        notes?.length > 0 && (
          <span className={`notes ${notesSize(notes.length)}`}>
            {notes.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        )
      )}
    </button>
  )
}
