// The rule checker's on/off switch (answers.js, ruleBreaks). One setting for every mode, shown on
// the play screen and in Settings.

export default function RuleCheckSwitch({ on, onChange }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={on} onChange={(event) => onChange(event.target.checked)} />
      <span>Mark rule breaks</span>
    </label>
  )
}
