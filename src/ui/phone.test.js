import { describe, expect, it } from 'vitest'
import { barStyle, goBack } from './phone.js'

/** A stand-in page with only the given elements, and a list of what happened to them. */
function fakePage({ dialog = false, arrow = false }) {
  const happened = []
  const elements = {
    'dialog[open]': dialog ? { close: () => happened.push('dialog closed') } : null,
    '.back': arrow ? { click: () => happened.push('arrow tapped') } : null,
  }
  goBack({ querySelector: (selector) => elements[selector] ?? null }, () => happened.push('left the app'))
  return happened
}

describe("the phone's back button", () => {
  it('closes an open window first, and only that', () => {
    expect(fakePage({ dialog: true, arrow: true })).toEqual(['dialog closed'])
  })

  it("does what the screen's back arrow does", () => {
    expect(fakePage({ arrow: true })).toEqual(['arrow tapped'])
  })

  it('leaves the app from the home screen, which has no arrow', () => {
    expect(fakePage({})).toEqual(['left the app'])
  })
})

describe('barStyle', () => {
  // Capacitor names a style after the page behind the bar: DARK is a dark page with light icons
  it('matches the page', () => {
    expect(barStyle('dark')).toBe('DARK')
    expect(barStyle('light')).toBe('LIGHT')
  })
})
