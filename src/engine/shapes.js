// Win shapes and line detection.
//
// A shape is a list of patterns (one per direction). A pattern is a list of
// [colOffset, rowOffset] cells, starting from [0, 0]. One checker handles every shape.

const line = (length, dCol, dRow) => Array.from({ length }, (_, i) => [i * dCol, i * dRow])

export const SHAPES = {
  // horizontal, vertical, diagonal going up, diagonal going down
  line3: [line(3, 1, 0), line(3, 0, 1), line(3, 1, 1), line(3, 1, -1)],
  line4: [line(4, 1, 0), line(4, 0, 1), line(4, 1, 1), line(4, 1, -1)],
  square2x2: [
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
  ],
}

/**
 * Finds every place the shape fits on a board.
 *
 * @returns {{ width: number, height: number, lines: number[][][],
 *             lineCells: number[][], linesThrough: number[][] }}
 *   lines: each line is a list of [col, row] cells.
 *   lineCells: the same lines, with each cell as one number: col * height + row.
 *   linesThrough[col * height + row]: indexes of the lines that contain that cell.
 */
export function buildLines(width, height, shapeName) {
  const patterns = SHAPES[shapeName]
  if (!patterns) throw new Error(`Unknown win shape "${shapeName}"`)

  const lines = []
  const linesThrough = Array.from({ length: width * height }, () => [])

  for (const pattern of patterns) {
    // Only try anchors where the whole pattern fits. E.g. a horizontal line of 3 on a 4-wide board
    // only fits from columns A and B.
    const dCols = pattern.map(([dCol]) => dCol)
    const dRows = pattern.map(([, dRow]) => dRow)
    const firstCol = -Math.min(...dCols)
    const lastCol = width - 1 - Math.max(...dCols)
    const firstRow = -Math.min(...dRows)
    const lastRow = height - 1 - Math.max(...dRows)

    for (let col = firstCol; col <= lastCol; col++) {
      for (let row = firstRow; row <= lastRow; row++) {
        const cells = pattern.map(([dCol, dRow]) => [col + dCol, row + dRow])
        const index = lines.length
        lines.push(cells)
        for (const [c, r] of cells) linesThrough[c * height + r].push(index)
      }
    }
  }
  const lineCells = lines.map((cells) => cells.map(([c, r]) => c * height + r))
  return { width, height, lines, lineCells, linesThrough }
}

const lineCache = new Map()

/** buildLines, built once per board size and shape. The result is shared, so don't change it. */
export function getLines(width, height, shapeName) {
  const key = `${width}x${height}:${shapeName}`
  let lineSet = lineCache.get(key)
  if (!lineSet) {
    lineSet = buildLines(width, height, shapeName)
    lineCache.set(key, lineSet)
  }
  return lineSet
}

/**
 * "If `color` drops into column `col` right now, does it complete a line?"
 *
 * The simple version: the tests use it to check makeLineCheck, the fast one. Only tokens that are
 * already down count (r < heights[c]), with their colours from the final board. The cell the token
 * lands in may be empty on the final board, which Hard mode needs.
 *
 * @param {ReturnType<typeof buildLines>} lineSet
 * @param {string[]} columns  final board, each column bottom-to-top
 * @param {number[]} heights  how many tokens are down in each column
 * @param {number} col        column being dropped into
 * @param {'R'|'B'} color     colour of the dropped token
 */
export function completesLine(lineSet, columns, heights, col, color) {
  const row = heights[col]
  if (row >= lineSet.height) return false // column is full

  for (const index of lineSet.linesThrough[col * lineSet.height + row]) {
    const complete = lineSet.lines[index].every(
      ([c, r]) => (c === col && r === row) || (r < heights[c] && columns[c][r] === color),
    )
    if (complete) return true
  }
  return false
}

/**
 * The same question as completesLine, but much faster when asked millions of times about ONE final
 * board. It works out once, per cell and colour, which lines could ever be completed there: those
 * whose other cells all end up in that colour (usually none or one). A drop then completes a line
 * if those other cells are down.
 *
 * @param {ReturnType<typeof buildLines>} lineSet
 * @param {string[]} columns  final board, each column bottom-to-top
 * @returns {(heights: number[], col: number, color: 'R'|'B') => boolean}
 */
export function makeLineCheck(lineSet, columns) {
  const { height, lines, linesThrough } = lineSet
  // others[cell] = for each line that can be completed at this cell, its other cells
  const othersFor = (color) =>
    linesThrough.map((indexes, cell) =>
      indexes
        .map((index) => lines[index].filter(([c, r]) => c * height + r !== cell))
        .filter((others) => others.every(([c, r]) => columns[c][r] === color)),
    )
  const red = othersFor('R')
  const blue = othersFor('B')

  return function completes(heights, col, color) {
    const row = heights[col]
    if (row >= height) return false // column is full
    const candidates = (color === 'R' ? red : blue)[col * height + row]
    for (let i = 0; i < candidates.length; i++) {
      const others = candidates[i]
      let down = 0
      while (down < others.length && others[down][1] < heights[others[down][0]]) down++
      if (down === others.length) return true
    }
    return false
  }
}

/** 'H' (horizontal), 'V' (vertical) or 'D' (diagonal) for a straight line of cells. */
export function directionOf(line) {
  const [[c0, r0], [c1, r1]] = line
  if (r0 === r1) return 'H'
  if (c0 === c1) return 'V'
  return 'D'
}

/** The complete lines through cell (col, row) on a final board, each a list of [col, row] cells. */
export function completeLines(lineSet, columns, col, row) {
  const color = columns[col][row]
  const complete = []
  for (const index of lineSet.linesThrough[col * lineSet.height + row]) {
    const line = lineSet.lines[index]
    if (line.every(([c, r]) => columns[c][r] === color)) complete.push(line)
  }
  return complete
}

/**
 * Directions of the lines the winning token (col, row) completed. Usually one, sometimes two.
 * @returns {Set<'H'|'V'|'D'>}
 */
export const winDirections = (lineSet, columns, col, row) =>
  new Set(completeLines(lineSet, columns, col, row).map(directionOf))
