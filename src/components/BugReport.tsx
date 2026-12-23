import { useState } from 'react'
import { backend } from '../data'
import { lastErrors } from '../lib/errors'
import { useAction } from './ui'

/** 🐞 Report a problem with the app itself. Sends the page, screen size, browser and recent errors along. */
export function BugButton() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  const { busy, error, run } = useAction()
  if (!backend.feedback) return null
  const close = () => {
    setOpen(false)
    setSent(false)
  }
  return (
    <>
      <button className="small ghost" title="Report a problem" aria-label="Report a problem" onClick={() => setOpen(true)}>
        🐞
      </button>
      {open && (
        <div className="ask-backdrop" onClick={(e) => e.target === e.currentTarget && close()} onKeyDown={(e) => e.key === 'Escape' && close()}>
          <div className="ask-box" role="dialog" aria-modal="true" aria-label="Report a problem">
            {sent ? (
              <>
                <p>🐞 Got it. Your teacher can see your report.</p>
                <button className="primary" onClick={close} autoFocus>
                  Close
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void run(() =>
                    backend.feedback!.reportBug({
                      text: text.trim(),
                      page: window.location.hash.slice(1),
                      screen: `${window.innerWidth} x ${window.innerHeight}`,
                      browser: navigator.userAgent,
                      errors: lastErrors(),
                    }),
                  ).then((ok) => {
                    if (!ok) return
                    setSent(true)
                    setText('')
                  })
                }}
              >
                <label className="field">
                  <span>🐞 What is broken in AppVenture?</span>
                  <textarea rows={3} value={text} maxLength={400} autoFocus onChange={(e) => setText(e.target.value)} placeholder="I pressed … and then …" />
                </label>
                <p className="small muted">For a problem with your own app, use ✋ I'm stuck in the lesson.</p>
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" onClick={close}>
                    Cancel
                  </button>
                  <button className="primary" disabled={busy || text.trim().length < 5}>
                    Send report
                  </button>
                </div>
                {error && <p className="error small">{error}</p>}
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
