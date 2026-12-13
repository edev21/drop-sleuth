import { BackArrow } from './Artwork.jsx'

/**
 * Back button, title and a smaller line under it. `children` go on the right (the timer, a button).
 * band: a full-width band in the mode's colour with a big title, instead of one plain row.
 */
export default function ScreenHeader({ title, subtitle, backLabel, onBack, band = false, children }) {
  return (
    <header className={`screen-header ${band ? 'band' : ''}`}>
      <div className="screen-header-inner">
        <button type="button" className="back" onClick={onBack} aria-label={`Back to ${backLabel}`}>
          <BackArrow />
        </button>
        <div className="screen-title">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {children}
      </div>
    </header>
  )
}
