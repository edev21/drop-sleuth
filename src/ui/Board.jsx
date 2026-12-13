// The board. Rows are drawn top to bottom but labelled from the bottom: C2 = column C, row 2.
// lower: the tokens with a lower number than the selected one (softly highlighted).

import { LETTERS, toLabel } from '../engine/board.js'
import Token from './Token.jsx'

export default function Board({ puzzle, tokens, entries, notes, selected, lower, wrong, winning, onSelect }) {
  const { width, height } = puzzle
  const tokenAt = Object.fromEntries(tokens.map((t) => [t.label, t]))
  const wrongSet = new Set(wrong)

  const rows = []
  for (let row = height - 1; row >= 0; row--) {
    rows.push(
      <div className="row-label" key={`label-${row}`}>
        {row + 1}
      </div>,
    )
    for (let col = 0; col < width; col++) {
      const label = toLabel(col, row)
      const token = tokenAt[label]
      // On the cell, not the token: a round glow behind it, so the token's own rings stay free
      const highlight = selected === label ? 'cell-selected' : lower.has(label) ? 'cell-lower' : ''
      rows.push(
        <div className={`cell ${highlight}`} key={label}>
          {token ? (
            <Token
              token={token}
              entry={entries[label]}
              notes={notes[label]}
              selected={selected === label}
              wrong={wrongSet.has(label)}
              winning={winning.has(label)}
              onSelect={onSelect}
            />
          ) : (
            <div className="empty" aria-hidden="true" />
          )}
        </div>,
      )
    }
  }

  return (
    <div className={`board ${width >= 9 ? 'big' : ''}`} style={{ '--cols': width }}>
      <div className="board-grid">
        {rows}
        <div /> {/* corner under the row labels */}
        {Array.from({ length: width }, (_, col) => (
          <div className="col-label" key={`col-${col}`}>
            {LETTERS[col]}
          </div>
        ))}
      </div>
    </div>
  )
}
