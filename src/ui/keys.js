// Keyboard play, as pure functions: which action a key means, how digits become a turn, and where
// the arrow keys move the selection. PlayScreen.jsx listens for the keys and does the actions.
//
//   1-9, 0        type a turn (see typeDigit)     Enter              write a half-typed turn now (else the browser's)
//   arrows        move the selection               Backspace, Delete  clear the selected token
//   P             pen / pencil                     H                  hint (asks first)
//   C             check                            Esc                deselect
//   Ctrl+Z        undo                             Ctrl+Y, Ctrl+Shift+Z  redo
// (Cmd instead of Ctrl on a Mac.)

const ARROWS = {
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: 1 }, // rows count from the bottom, so up is +1
  ArrowDown: { dx: 0, dy: -1 },
}

const LETTERS = { p: 'mode', h: 'hint', c: 'check' }

/**
 * What a key press means, or null for keys the game doesn't use (those keep their normal browser
 * behaviour, like Tab or Ctrl+R).
 * @param {{ key: string, ctrlKey?: boolean, metaKey?: boolean, shiftKey?: boolean, altKey?: boolean }} event
 * @returns {{ type: string, digit?: number, dx?: number, dy?: number } | null}
 */
export function keyAction({ key, ctrlKey, metaKey, shiftKey, altKey }) {
  if (altKey) return null
  const lower = key.toLowerCase()
  if (ctrlKey || metaKey) {
    if (lower === 'z') return { type: shiftKey ? 'redo' : 'undo' }
    if (lower === 'y') return { type: 'redo' }
    return null
  }
  if (/^[0-9]$/.test(key)) return { type: 'digit', digit: Number(key) }
  if (key in ARROWS) return { type: 'move', ...ARROWS[key] }
  if (key === 'Enter') return { type: 'enter' }
  if (key === 'Backspace' || key === 'Delete') return { type: 'clear' }
  if (key === 'Escape') return { type: 'escape' }
  if (lower in LETTERS) return { type: LETTERS[lower] }
  return null
}

/**
 * Adds one typed digit. Boards have up to 100 tokens, so a turn can need two digits: when the
 * digits so far could still become a bigger turn on this board, we wait for the next one (the
 * caller writes `pending` after a short pause, or on Enter).
 *
 *   25 tokens: "2" waits (20-25 exist), then "3" gives 23.  "7" gives 7 at once.
 *   A second digit that doesn't fit ("2" then "9" on 25 tokens) starts over: 9.
 *
 * @param {string} pending  digits typed so far, '' for none
 * @returns {{ pending: string, turn: number | null }}  turn: write this now; null: nothing yet
 */
export function typeDigit(pending, digit, tokenCount) {
  const text = pending + digit
  const turn = Number(text)
  if (turn >= 1 && turn <= tokenCount) {
    return turn * 10 <= tokenCount ? { pending: text, turn: null } : { pending: '', turn }
  }
  if (pending) return typeDigit('', digit, tokenCount)
  return { pending: '', turn: null } // a lone 0
}

/**
 * The token the arrow keys move to. Left/right go to the nearest column with tokens and keep the
 * row if that column is tall enough (else its top token). Up/down stay in the column.
 * With nothing selected, any arrow selects the bottom token of the leftmost column.
 *
 * @param {{ label: string, col: number, row: number }[]} tokens  every token on the board
 * @param {string|null} selectedLabel
 * @returns {string|null}  the new selection (null only on an empty board)
 */
export function moveSelection(tokens, selectedLabel, dx, dy) {
  const at = (col, row) => tokens.find((t) => t.col === col && t.row === row)
  const columnTop = (col) => Math.max(-1, ...tokens.filter((t) => t.col === col).map((t) => t.row))
  const current = tokens.find((t) => t.label === selectedLabel)

  if (!current) {
    const firstCol = Math.min(...tokens.map((t) => t.col))
    return at(firstCol, 0)?.label ?? null
  }

  if (dy !== 0) return (at(current.col, current.row + dy) ?? current).label

  const cols = [...new Set(tokens.map((t) => t.col))].sort((a, b) => a - b)
  const next = dx > 0 ? cols.find((c) => c > current.col) : cols.findLast((c) => c < current.col)
  if (next === undefined) return current.label
  return at(next, Math.min(current.row, columnTop(next))).label
}
