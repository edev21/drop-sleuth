import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CREDITS, REACT_MIT_LICENSE } from './credits.js'

const licenceOf = (pkg) => readFileSync(new URL(`../../node_modules/${pkg}/LICENSE`, import.meta.url), 'utf8')

describe('credits', () => {
  it('the copied MIT text is still the one React, React DOM and Scheduler ship', () => {
    for (const pkg of ['react', 'react-dom', 'scheduler']) expect(REACT_MIT_LICENSE, pkg).toBe(licenceOf(pkg))
  })

  it('every runtime package of the app has a credit with its licence text', () => {
    const { dependencies } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
    // react-dom and scheduler are in the React credit; the fonts by their names
    const credited = { react: 'React', 'react-dom': 'React DOM', '@fontsource-variable/newsreader': 'Newsreader', '@fontsource-variable/instrument-sans': 'Instrument Sans' }
    for (const pkg of Object.keys(dependencies)) {
      const credit = CREDITS.find((c) => c.name.includes(credited[pkg]))
      expect(credit, pkg).toBeDefined()
      expect(credit.text.length, pkg).toBeGreaterThan(500)
    }
  })
})
