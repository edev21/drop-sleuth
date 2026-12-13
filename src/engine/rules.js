// Mods: optional rules on top of the base game. A mod is a plain object; every hook is optional.
//
// Used by the solver:
//   checkTurn(ctx) -> boolean
//     Called once per position. Return false if it could never have happened under the mod.
//     ctx = { width, color, isLastTurn, canWin(col, color) }
//       color: the player about to move
//       canWin: would `color` complete a line by dropping into `col` now? False if it is full.
//   isLegalMove(ctx, col) -> boolean
//     Called per possible drop. Return false if the player would not have dropped in `col`.
//
// Used by the simulator, so that simulated games obey the mod:
//   playersTakeWins: players always take a winning drop when they have one
//   playersBlock: players who can't win now block an opponent who could win next
//
// Design rule: a mod may only look at the current position (the column heights),
// never at the full move history.

/** Hard: players never miss a winning move. */
const hard = {
  name: 'hard',
  playersTakeWins: true,
  checkTurn({ width, color, isLastTurn, canWin }) {
    if (isLastTurn) return true // the last move IS the win
    // Earlier, the player to move must have had no winning drop anywhere, including in columns that
    // are empty on the final board.
    for (let col = 0; col < width; col++) if (canWin(col, color)) return false
    return true
  },
}

/**
 * Block: a player who can't win now must drop where the opponent could win next (if there are
 * several such columns, in one of them).
 *
 * Together with `hard` this only adds something to the loser's LAST move: after any other unblocked
 * threat the opponent would have won at once, and `hard` already rules that out.
 */
const block = {
  name: 'block',
  playersBlock: true,
  isLegalMove({ width, color, isLastTurn, canWin }, col) {
    if (isLastTurn) return true // winning comes before blocking
    const opponent = color === 'R' ? 'B' : 'R'
    if (canWin(col, opponent)) return true // this drop is a block
    for (let other = 0; other < width; other++) if (canWin(other, opponent)) return false
    return true
  },
}

export const MODS = { hard, block }

/** ['hard'] -> [hardMod]. Normal rules = no mods = []. */
export function getMods(names) {
  return names.map((name) => {
    const mod = MODS[name]
    if (!mod) throw new Error(`Unknown mod "${name}"`)
    return mod
  })
}
