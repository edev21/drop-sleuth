// The tutorial (#/tutorial/<1-3>): three tiny boards from tutorial.js, each on the normal play
// screen, so the player learns the real controls while solving. Opens by itself on the first
// visit (App.jsx), and again from "How to play" on the home screen and in Settings.

import PlayScreen from './PlayScreen.jsx'
import { LESSONS } from './tutorial.js'

/**
 * number: the lesson, 1-based. onNext: the next lesson, or Easy stage 1 after the last.
 * onSkip: leaves the tutorial (home). Results are not saved: these are not stages.
 */
export default function Tutorial({ number, ruleCheck, onRuleCheck, onSolvedSound, onNext, onSkip }) {
  const { title, text, summary, stage } = LESSONS[number - 1]
  const last = number === LESSONS.length
  return (
    // Easy's colours, like the stage it leads to
    <div className="mode-scope" data-mode="easy">
      <PlayScreen
        key={number} // a new lesson starts fresh: no marks, no hints
        stage={stage}
        pack={{ stages: [stage] }}
        title={`How to play · ${number} of ${LESSONS.length}`}
        lesson={
          <>
            <strong>{title}.</strong> {text}
          </>
        }
        solvedNote={summary}
        nextLabel={last ? 'Play stage 1' : 'Next lesson'}
        ruleCheck={ruleCheck}
        onRuleCheck={onRuleCheck}
        onSolvedSound={onSolvedSound}
        onFinish={() => {}}
        onNext={onNext}
        onBack={onSkip}
        backLabel="home"
        header={
          <button type="button" className="skip-button" onClick={onSkip}>
            Skip
          </button>
        }
      />
    </div>
  )
}
