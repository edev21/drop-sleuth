import { describe, expect, it } from 'vitest'
import samples from '../puzzles/samples.json'
import { tokensOf } from './answers.js'
import { keyAction, moveSelection, typeDigit } from './keys.js'

describe('keyAction', () => {
  it('reads digits, arrows and the letter keys', () => {
    expect(keyAction({ key: '7' })).toEqual({ type: 'digit', digit: 7 })
    expect(keyAction({ key: '0' })).toEqual({ type: 'digit', digit: 0 })
    expect(keyAction({ key: 'ArrowUp' })).toEqual({ type: 'move', dx: 0, dy: 1 })
    expect(keyAction({ key: 'ArrowLeft' })).toEqual({ type: 'move', dx: -1, dy: 0 })
    expect(keyAction({ key: 'Backspace' })).toEqual({ type: 'clear' })
    expect(keyAction({ key: 'Delete' })).toEqual({ type: 'clear' })
    expect(keyAction({ key: 'Enter' })).toEqual({ type: 'enter' })
    expect(keyAction({ key: 'Escape' })).toEqual({ type: 'escape' })
    expect(keyAction({ key: 'p' })).toEqual({ type: 'mode' })
    expect(keyAction({ key: 'H' })).toEqual({ type: 'hint' }) // Caps Lock or Shift
    expect(keyAction({ key: 'c' })).toEqual({ type: 'check' })
  })

  it('reads undo and redo with Ctrl or Cmd', () => {
    expect(keyAction({ key: 'z', ctrlKey: true })).toEqual({ type: 'undo' })
    expect(keyAction({ key: 'z', metaKey: true })).toEqual({ type: 'undo' })
    expect(keyAction({ key: 'Z', ctrlKey: true, shiftKey: true })).toEqual({ type: 'redo' })
    expect(keyAction({ key: 'y', ctrlKey: true })).toEqual({ type: 'redo' })
  })

  it('leaves other keys to the browser', () => {
    expect(keyAction({ key: 'Tab' })).toBeNull()
    expect(keyAction({ key: 'r', ctrlKey: true })).toBeNull() // reload
    expect(keyAction({ key: 'c', ctrlKey: true })).toBeNull() // copy, not Check
    expect(keyAction({ key: '5', altKey: true })).toBeNull()
    expect(keyAction({ key: 'x' })).toBeNull()
  })
})

describe('typeDigit', () => {
  it('writes a digit at once when no bigger turn can start with it', () => {
    expect(typeDigit('', 7, 25)).toEqual({ pending: '', turn: 7 })
    expect(typeDigit('', 3, 25)).toEqual({ pending: '', turn: 3 }) // 30 > 25
    expect(typeDigit('', 1, 9)).toEqual({ pending: '', turn: 1 }) // a 9-token board has no 10
  })

  it('waits when the digit could start a two-digit turn', () => {
    expect(typeDigit('', 2, 25)).toEqual({ pending: '2', turn: null })
    expect(typeDigit('2', 3, 25)).toEqual({ pending: '', turn: 23 })
    expect(typeDigit('1', 0, 10)).toEqual({ pending: '', turn: 10 })
  })

  it('starts over when the second digit does not fit', () => {
    expect(typeDigit('2', 9, 25)).toEqual({ pending: '', turn: 9 })
    expect(typeDigit('2', 2, 25)).toEqual({ pending: '', turn: 22 })
  })

  it('ignores a lone 0', () => {
    expect(typeDigit('', 0, 25)).toEqual({ pending: '', turn: null })
  })
})

describe('moveSelection', () => {
  // line3-1: columns A = RBB (3 high), B = B (1), C = BRBR (4), D = RRR (3)
  const tokens = tokensOf(samples.find((p) => p.id === 'line3-1'))

  it('starts at the bottom of the leftmost column', () => {
    expect(moveSelection(tokens, null, 1, 0)).toBe('A1')
  })

  it('moves up and down within a column, stopping at its ends', () => {
    expect(moveSelection(tokens, 'A1', 0, 1)).toBe('A2')
    expect(moveSelection(tokens, 'A3', 0, 1)).toBe('A3')
    expect(moveSelection(tokens, 'A1', 0, -1)).toBe('A1')
  })

  it('moves to the next column, keeping the row if it can', () => {
    expect(moveSelection(tokens, 'A3', 1, 0)).toBe('B1') // B has one token
    expect(moveSelection(tokens, 'C4', 1, 0)).toBe('D3') // D is 3 high
    expect(moveSelection(tokens, 'D2', -1, 0)).toBe('C2')
    expect(moveSelection(tokens, 'D2', 1, 0)).toBe('D2') // nothing to the right
  })
})
