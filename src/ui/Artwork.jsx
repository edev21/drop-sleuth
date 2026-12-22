// The drawings: small inline SVGs, so they need no image files and follow the theme colours
// (classes in index.css). Screen readers skip them.

export function BackArrow() {
  return (
    <svg className="back-arrow" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M16 10H4.5M9 5l-5 5 5 5" />
    </svg>
  )
}

/** A small padlock: on a size or a timed mode that isn't open yet. */
export function Lock() {
  return (
    <svg className="lock" width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
      <path className="lock-shackle" d="M4.5 8V5.5a3.5 3.5 0 0 1 7 0V8" />
      <rect x="2" y="8" width="12" height="9" rx="2" />
    </svg>
  )
}

/** A calendar page with the day of the month: the daily puzzle's card. */
export function Calendar({ day }) {
  return (
    <svg className="calendar" width="36" height="38" viewBox="0 0 36 38" aria-hidden="true">
      <rect className="calendar-page" x="1" y="4" width="34" height="33" rx="4" />
      <path className="calendar-top" d="M1 8a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v5H1z" />
      <rect className="calendar-ring" x="9" y="1" width="3" height="7" rx="1.5" />
      <rect className="calendar-ring" x="24" y="1" width="3" height="7" rx="1.5" />
      <text x="18" y="31" textAnchor="middle">
        {day}
      </text>
    </svg>
  )
}

/** A gear: the settings button on the home screen. */
export function Gear() {
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45)
  return (
    <svg className="gear" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      {teeth.map((angle) => (
        <rect key={angle} x="10.5" y="1.5" width="3" height="5" rx="1" transform={`rotate(${angle} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="6.5" />
      <circle className="gear-hole" cx="12" cy="12" r="2.6" />
    </svg>
  )
}

// The row of tokens beside each mode's name. Easy: 3 in a row (its small boards). Then how a row
// of four ends. open: the win was missed (random players); blue: blocked (smart players).
const ROW_TOKENS = {
  easy: ['red', 'red', 'red'],
  normal: ['red', 'red', 'red', 'open'],
  smart: ['red', 'red', 'red', 'blue'],
}

export function ModeTokens({ mode }) {
  const tokens = ROW_TOKENS[mode]
  if (!tokens) return null
  return (
    <svg className="mode-tokens" viewBox="0 0 76 16" aria-hidden="true">
      {tokens.map((kind, i) => (
        <circle key={i} className={`art-${kind}`} cx={8 + i * 20} cy="8" r={kind === 'open' ? 6 : 6.5} />
      ))}
    </svg>
  )
}

/** A tiny picture of a stage's board. */
export function TinyBoard({ stage }) {
  const { width, height, columns } = stage
  const dots = []
  for (let col = 0; col < width; col++) {
    for (let row = 0; row < height; row++) {
      const color = columns[col][row] // 'R', 'B' or undefined (empty)
      const kind = { R: 'red', B: 'blue' }[color] ?? 'dot'
      dots.push(
        <circle
          key={`${col}-${row}`}
          className={`art-${kind}`}
          cx={col + 0.5}
          cy={height - row - 0.5}
          r={color ? 0.4 : 0.15}
        />,
      )
    }
  }
  return (
    <svg className="tiny-board" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {dots}
    </svg>
  )
}

// The wide board behind the home screen and the "making a random stage" screen. The same pattern
// three times, so it also fills a wide monitor; a phone shows only the middle.
const PATTERN = ['BR', 'R', 'RB', 'B', 'RB', 'BR', 'RB', 'BRB', 'R', 'RB', 'B', 'R', 'BR', 'B', 'RB', 'BR', 'R']
const COLUMNS = [...PATTERN, ...PATTERN, ...PATTERN]
const MIDDLE = Math.floor(COLUMNS.length / 2)
// 'columns from the middle,row' -> turn. Like in the game: odd on red, even on blue.
const TURNS = { '-3,1': 7, '-2,0': 1, '-1,2': 12, '1,0': 3 }
const STEP = 50
const RADIUS = 19

/** rows: how many rows of the board to draw. fallRow: how high the falling token hangs. */
export function FallingBoard({ rows, fallRow, showTurns = false }) {
  const height = (fallRow + 1) * STEP + 12
  const x = (col) => STEP * (col + 0.5)
  const y = (row) => height - 12 - STEP * (row + 0.5)

  return (
    <svg
      className="falling-board"
      viewBox={`0 0 ${COLUMNS.length * STEP} ${height}`}
      style={{ '--art-width': COLUMNS.length * STEP }}
      aria-hidden="true"
    >
      {COLUMNS.flatMap((column, col) =>
        Array.from({ length: rows }, (_, row) => {
          const kind = { R: 'red', B: 'blue' }[column[row]] ?? 'empty'
          const turn = showTurns && TURNS[`${col - MIDDLE},${row}`]
          return (
            <g key={`${col}-${row}`}>
              <circle className={`art-${kind}`} cx={x(col)} cy={y(row)} r={RADIUS} />
              {turn && (
                <text className={`art-turn on-${kind}`} x={x(col)} y={y(row) + 5}>
                  {turn}
                </text>
              )}
            </g>
          )
        }),
      )}
      <g className="falling">
        {/* starts far above the picture, so the line always reaches the top of the screen */}
        <path className="art-line" d={`M${x(MIDDLE)} -2000V${y(fallRow) - RADIUS - 4}`} />
        <circle className="art-red" cx={x(MIDDLE)} cy={y(fallRow)} r={RADIUS} />
        <circle className="art-line" cx={x(MIDDLE)} cy={y(fallRow)} r={RADIUS + 4} />
      </g>
    </svg>
  )
}
