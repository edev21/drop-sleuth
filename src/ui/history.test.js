import { describe, expect, it } from 'vitest'
import { addStep, canRedo, canUndo, redo, startHistory, undo } from './history.js'

describe('history', () => {
  it('starts with nothing to undo or redo', () => {
    const history = startHistory('a')
    expect(history.present).toBe('a')
    expect(canUndo(history)).toBe(false)
    expect(canRedo(history)).toBe(false)
  })

  it('undoes and redoes steps in order', () => {
    let history = addStep(addStep(startHistory('a'), 'b'), 'c')
    history = undo(history)
    expect(history.present).toBe('b')
    history = undo(history)
    expect(history.present).toBe('a')
    expect(canUndo(history)).toBe(false)
    history = redo(history)
    expect(history.present).toBe('b')
    history = redo(history)
    expect(history.present).toBe('c')
    expect(canRedo(history)).toBe(false)
  })

  it('a new step after undo drops what could be redone', () => {
    const history = addStep(undo(addStep(startHistory('a'), 'b')), 'x')
    expect(history.present).toBe('x')
    expect(canRedo(history)).toBe(false)
    expect(undo(history).present).toBe('a')
  })

  it('does nothing when there is nothing to undo or redo', () => {
    const history = startHistory('a')
    expect(undo(history)).toBe(history)
    expect(redo(history)).toBe(history)
  })

  it('keeps at most 200 steps back', () => {
    let history = startHistory(0)
    for (let i = 1; i <= 250; i++) history = addStep(history, i)
    expect(history.past).toHaveLength(200)
    expect(history.past[0]).toBe(50)
  })
})
