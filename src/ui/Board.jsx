// The board. Rows are drawn top to bottom but labelled from the bottom: C2 = column C, row 2.
// lower:      the tokens with a lower number than the selected one (softly highlighted)
// ruleBroken: the tokens the rule checker marks (a Set, empty when it is off)
// winning:    after solving, the winning line: a Map label → steps from the last token. Each
//             cell's glow starts a little later the further it is (index.css, .cell-winning).
// replay:     during the solve replay { fullFall, gap } in ms, else null. Every token falls in
//             from the top edge. The landings are evenly spaced: the token of turn t lands at
//             fullFall + (t - 1) × gap ms, so the last one lands exactly when the replay ends and
//             the winning line follows at once. The browser runs it all (index.css, .dropping);
//             nothing here changes over time.

import { LETTERS, toLabel } from '../engine/board.js'
import Token from './Token.jsx'

/**
 * How long a token takes to fall `rows` rows, like real gravity: the time grows with the square
 * root of the distance, so a short drop is quick and every token seems to fall the same way.
 * `fullRows` takes `fullFall` ms (top edge to bottom row).
 */
const fallTime = (rows, fullRows, fullFall) => Math.max(120, fullFall * Math.sqrt(rows / fullRows))

export default function Board({
  puzzle,
  tokens,
  entries,
  notes,
  selected,
  lower,
  wrong,
  ruleBroken,
  winning,
  replay = null,
  onSelect,
}) {
  const { width, height } = puzzle
  const tokenAt = Object.fromEntries(tokens.map((t) => [t.label, t]))
  const wrongSet = new Set(wrong)
  const turnOf = (token) => token.given ?? entries[token.label]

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
      const fallRows = height - row - 0.8 // from the top edge of the board (a little above the top row)
      const fallMs = replay && fallTime(fallRows, height - 0.8, replay.fullFall)
      const landAt = token && replay && replay.fullFall + (turnOf(token) - 1) * replay.gap
      // On the cell, not the token: a round glow behind it, so the token's own rings stay free
      const highlight = selected === label
        ? 'cell-selected'
        : lower.has(label)
          ? 'cell-lower'
          : winning.has(label)
            ? 'cell-winning'
            : ''
      rows.push(
        <div
          className={`cell ${highlight}`}
          key={label}
          style={winning.has(label) ? { '--step': winning.get(label) } : undefined}
        >
          {token ? (
            <Token
              token={token}
              entry={entries[label]}
              notes={notes[label]}
              selected={selected === label}
              wrong={wrongSet.has(label)}
              ruleBroken={ruleBroken.has(label)}
              winning={winning.has(label)}
              drop={
                replay && {
                  rows: fallRows,
                  delay: landAt - fallMs, // a short fall starts later, so it lands in step
                  duration: fallMs,
                }
              }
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
