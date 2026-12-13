// One token on the board: shows a given turn, the player's turn, or pencil marks.
// winning: part of the line that ended the game (only marked after solving).

import { colorName } from './labels.js'

/** Few pencil marks are drawn big, many small. Returns the CSS class for `count` marks. */
const notesSize = (count) => (count <= 2 ? 'few' : count <= 4 ? 'some' : 'many')

export default function Token({ token, entry, notes, selected, wrong, winning, onSelect }) {
  const { label, color, given } = token
  const turn = given ?? entry

  const classes = ['token', color === 'R' ? 'red' : 'blue']
  if (given !== null) classes.push('given')
  if (selected) classes.push('selected')
  if (wrong) classes.push('wrong')
  if (winning) classes.push('winning')

  const name = `${label}, ${colorName(color)}`
  const description =
    given !== null
      ? `${name}, given turn ${given}`
      : `${name}${entry ? `, turn ${entry}` : ''}${notes?.length ? `, notes ${notes.join(' ')}` : ''}`

  return (
    <button type="button" className={classes.join(' ')} onClick={() => onSelect(label)} aria-label={description} aria-pressed={selected}>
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
