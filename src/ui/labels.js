// Small texts that several screens share.

export const SHAPE_NAMES = { line3: '3 in a row', line4: '4 in a row', square2x2: '2×2 square' }

export const colorName = (color) => (color === 'R' ? 'Red' : 'Blue')

/** "7 × 7". Every stage in a pack has the same board size. */
export const sizeName = ({ stages: [{ width, height }] }) => `${width} × ${height}`

/** "4 in a row" */
export const goalName = ({ stages: [{ shape }] }) => SHAPE_NAMES[shape]

export const hintsText = (n) => (n === 0 ? 'no hints' : `${n} hint${n > 1 ? 's' : ''}`)
