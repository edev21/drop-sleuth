// The settings page (#/settings): sound volume, the rule checker, light or dark, and a button to the about page
// (#/about) with the credits and their licences.
// The settings themselves are saved by App (settings.js); this screen only shows and changes them.

import { version } from '../../package.json'
import { CREDITS } from './credits.js'
import { inApp } from './phone.js'
import RuleCheckSwitch from './RuleCheckSwitch.jsx'
import ScreenHeader from './ScreenHeader.jsx'
import { playClick } from './sound.js'

const PRIVACY_POLICY = 'https://edev21.github.io/drop-sleuth/privacy.html' // public/privacy.html

const THEME_NAMES = { device: 'Device', light: 'Light', dark: 'Dark' }

export default function Settings({ settings, onChange, onAbout, onTutorial, onBack }) {
  const steps = Math.round(settings.volume * 10) // the slider works in steps of 10%
  const setVolume = (value) => onChange({ ...settings, volume: Number(value) / 10 })

  return (
    <>
      <ScreenHeader band title="Settings" subtitle="Sound, play, theme, how to play and credits" backLabel="home" onBack={onBack} />
      <main className="menu settings">
        <section>
          <h2>Sound</h2>
          <label className="volume">
            <span>Volume</span>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={steps}
              onChange={(event) => setVolume(event.target.value)}
              // Let go of the slider (or press an arrow key): hear how loud it is now
              onPointerUp={() => playClick(settings.volume)}
              onKeyUp={() => playClick(settings.volume)}
              aria-valuetext={steps === 0 ? 'Off' : `${steps * 10}%`}
            />
            <span className="volume-value">{steps === 0 ? 'Off' : `${steps * 10}%`}</span>
          </label>
        </section>

        <section>
          <h2>Play</h2>
          <RuleCheckSwitch on={settings.ruleCheck} onChange={(ruleCheck) => onChange({ ...settings, ruleCheck })} />
          <p className="muted switch-help">
            A small &ldquo;!&rdquo; on a number that can&rsquo;t be right by the rules. It never looks at the answer.
          </p>
        </section>

        <section>
          <h2>Theme</h2>
          <div className="tabs">
            <div role="group" aria-label="Theme">
              {Object.entries(THEME_NAMES).map(([theme, name]) => (
                <button
                  type="button"
                  key={theme}
                  aria-pressed={settings.theme === theme}
                  onClick={() => onChange({ ...settings, theme })}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          <p className="muted">Device follows your phone's setting.</p>
        </section>

        <section>
          <h2>How to play</h2>
          <button type="button" className="about-button" onClick={onTutorial}>
            Play the tutorial <span aria-hidden="true">›</span>
          </button>
        </section>

        <section>
          <h2>About</h2>
          <button type="button" className="about-button" onClick={onAbout}>
            About and credits <span aria-hidden="true">›</span>
          </button>
        </section>
      </main>
    </>
  )
}

/** The about page (#/about): version, privacy, and the credits with their full licence texts. */
export function About({ onBack }) {
  return (
    <>
      <ScreenHeader band title="About" subtitle={`Drop Sleuth, version ${version}`} backLabel="settings" onBack={onBack} />
      <main className="menu settings">
        <section>
          <p>
            No data is collected: your progress and settings stay on this device. On an Android phone with backup turned
            on, they can also be in the backup in your own Google account.
          </p>
          {/* Google Play asks for this link inside the app. Not on the web: game sites don't allow links out. */}
          {inApp() && (
            <p className="privacy-link">
              <a href={PRIVACY_POLICY} target="_blank" rel="noreferrer">
                Privacy policy
              </a>
            </p>
          )}
        </section>
        <section>
          <h2>Credits</h2>
          {CREDITS.map((credit) => (
            <details key={credit.name} className="credit">
              <summary>
                <span>
                  <strong>{credit.name}</strong>, {credit.use}
                </span>
                <span className="muted">
                  {credit.by} · {credit.licence}
                </span>
              </summary>
              <pre>{credit.text}</pre>
            </details>
          ))}
        </section>
      </main>
    </>
  )
}
