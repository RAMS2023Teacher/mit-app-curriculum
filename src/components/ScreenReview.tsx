import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Company, Submission } from '../types'
import { getLesson } from '../curriculum'
import { Logo } from './Logo'
import { SEND_BACK_REASONS, checkSummary, isWebLink, safeName } from '../lib/screen'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** A dialog's keyboard rules: Esc closes, Tab stays inside, focus goes in on open and back on close. */
export function useDialogKeys(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const before = document.activeElement as HTMLElement | null
    const items = () => [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement)
    ;(box.querySelector<HTMLElement>('[data-autofocus]') ?? items()[0] ?? box).focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close.current()
        return
      }
      if (e.key !== 'Tab') return
      const list = items()
      if (list.length === 0) {
        e.preventDefault()
        box.focus()
        return
      }
      const first = list[0]
      const last = list[list.length - 1]
      const at = document.activeElement
      if (!box.contains(at)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && (at === first || at === box)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && at === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      if (before && before.isConnected) before.focus()
    }
  }, [ref])
}

export interface ReviewChoice {
  status: 'approved' | 'returned'
  feedback: string
  bonusApproved: boolean
}

/**
 * Work review from the projector: approve or send back with one tap. Nothing is typed.
 * The parent owns the list (already without the rows reviewed a moment ago), so a row leaves at once.
 */
export function ScreenReview({
  items,
  companies,
  error,
  onReview,
  onClose,
}: {
  items: Submission[]
  companies: Company[]
  error?: string
  onReview: (sub: Submission, choice: ReviewChoice) => void
  onClose: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  useDialogKeys(box, onClose)
  const [sendBack, setSendBack] = useState<string | null>(null)
  const [noBonus, setNoBonus] = useState<Record<string, boolean>>({})
  const byId = new Map(companies.map((c) => [c.id, c]))

  return (
    <div
      className="cs-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="cs-modal cs-review" role="dialog" aria-modal="true" aria-labelledby="cs-review-title" ref={box} tabIndex={-1}>
        <div className="cs-modal-head">
          <h2 id="cs-review-title">📥 Work to review</h2>
          <button className="cs-x" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {error && (
          <p className="cs-note bad" role="alert">
            {error}
          </p>
        )}
        <div className="cs-review-list">
          {items.length === 0 && (
            <div className="cs-empty">
              <span aria-hidden="true">🎉</span> All done. Nothing to review.
            </div>
          )}
          {items.map((s) => {
            const company = byId.get(s.companyId)
            const lesson = getLesson(s.lessonId)
            const checks = checkSummary(s.aia?.checks)
            const allPassed = !!s.aia && s.aia.checks.length > 0 && s.aia.checks.every((c) => c.passed)
            const bonus = s.claimsBonus && !noBonus[s.id]
            const open = sendBack === s.id
            return (
              <div key={s.id} className="cs-review-row" data-sub={s.id}>
                <div className="cs-review-main">
                  {company ? <Logo logo={company.logo} size={52} /> : <span className="cs-initials big">?</span>}
                  <div className="cs-review-who">
                    <div className="cs-review-co" translate="no">
                      {safeName(company?.name ?? s.companyName, 'A company')}
                    </div>
                    <div className="cs-review-lesson">
                      {lesson?.icon} {lesson?.title ?? 'A lesson'}
                    </div>
                    <div className="cs-review-chips">
                      {checks ? <span className={`chip ${allPassed ? 'good' : 'warn'}`}>{allPassed ? '✓' : '⚠'} {checks}</span> : <span className="chip">{s.aia ? 'No checks' : 'No file'}</span>}
                      {s.claimsBonus && <span className="chip brand">⭐ Bonus claimed</span>}
                      {isWebLink(s.link) && (
                        <a className="btn cs-btn-sm" href={s.link.trim()} target="_blank" rel="noreferrer">
                          🔗 Open link
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="cs-review-acts">
                    {s.claimsBonus && (
                      <label className="cs-tick">
                        <input type="checkbox" checked={bonus} onChange={(e) => setNoBonus({ ...noBonus, [s.id]: !e.target.checked })} />+ bonus
                      </label>
                    )}
                    <button className="good" onClick={() => onReview(s, { status: 'approved', feedback: '', bonusApproved: bonus })}>
                      ✓ Approve
                    </button>
                    <button className={open ? 'danger' : ''} aria-expanded={open} onClick={() => setSendBack(open ? null : s.id)}>
                      ↩ Send back
                    </button>
                  </div>
                </div>
                {open && (
                  <div className="cs-reasons" role="group" aria-label="Why send it back?">
                    <span className="cs-reasons-label">Why?</span>
                    {SEND_BACK_REASONS.map((r) => (
                      <button
                        key={r}
                        className="cs-btn-sm"
                        onClick={() => {
                          setSendBack(null)
                          onReview(s, { status: 'returned', feedback: r, bonusApproved: false })
                        }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <p className="cs-foot">🔒 Only company names and lesson titles show here. Feedback goes to the company's own screen.</p>
      </div>
    </div>
  )
}
