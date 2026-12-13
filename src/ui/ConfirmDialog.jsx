// A small window that asks before doing something. Show it by rendering it, hide it by not
// rendering it: `{asking && <ConfirmDialog … />}`.
//
// It is the browser's own <dialog>, which closes on Esc, keeps the focus inside, and gives it
// back afterwards. Both buttons close the dialog (method="dialog") and leave their `value` in
// `returnValue`, so every way of closing it ends in the one onClose below.

import { useEffect, useRef } from 'react'

export default function ConfirmDialog({ title, confirmLabel, onConfirm, onCancel, children }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-title"
      onClose={(event) => (event.target.returnValue === 'confirm' ? onConfirm() : onCancel())}
      // the form covers the whole window, so a tap on the dialog itself is a tap outside it
      onClick={(event) => event.target === ref.current && ref.current.close()}
    >
      <form method="dialog">
        <h2 id="confirm-title">{title}</h2>
        {children}
        <div className="actions">
          <button value="cancel">Cancel</button>
          <button value="confirm" className="primary">
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
