import { useState } from 'react'
import { backend } from '../data'
import type { FlagReason, LessonFeedback } from '../game/types'
import type { Lesson } from '../types'
import { FACES, REASONS } from '../lib/report'
import { showGain } from '../lib/fx'
import { useAction } from './ui'

/** 🤔 "Confusing?" on a step or quiz question. `at` is "step:2" or "quiz:0", counted from 0. */
export function ConfusingButton({ classId, lessonId, at, fb }: { classId: string; lessonId: string; at: string; fb?: LessonFeedback }) {
  const mine = fb?.flags?.[at]
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<FlagReason | ''>('')
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction()
  if (!backend.feedback) return null
  const send = (r: FlagReason | '') => run(() => backend.feedback!.save(classId, lessonId, { key: at, reason: r, note }))
  if (mine && !open)
    return (
      <div className="confusing sent small">
        🤔 Thanks! You told your teacher this part is confusing.{' '}
        <button className="small ghost" disabled={busy} onClick={() => void send('')}>
          Undo
        </button>
      </div>
    )
  if (!open)
    return (
      <button className="small ghost confusing" onClick={() => setOpen(true)}>
        🤔 Confusing?
      </button>
    )
  return (
    <div className="card soft confusing-form" role="group" aria-label="What is confusing?">
      <b>What is confusing?</b>
      <div className="row" style={{ gap: 6, margin: '8px 0' }}>
        {(Object.keys(REASONS) as FlagReason[]).map((r) => (
          <button key={r} className={`small ${reason === r ? 'primary' : ''}`} aria-pressed={reason === r} onClick={() => setReason(r)}>
            {REASONS[r].icon} {REASONS[r].label}
          </button>
        ))}
      </div>
      <input value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} placeholder="Tell us more (optional)" aria-label="Tell us more" />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="small go" disabled={busy || !reason} onClick={() => void send(reason).then((ok) => ok && setOpen(false))}>
          Send
        </button>
        <button className="small ghost" onClick={() => setOpen(false)}>
          Never mind
        </button>
        <span className="small muted">This helps fix the lesson. Need help now? Use ✋ I'm stuck.</span>
      </div>
      {error && <p className="error small">{error}</p>}
    </div>
  )
}

/** ⭐ Rate the lesson: five faces, the hardest part, one change. Worth +10 XP once, whatever the rating. */
export function RatingBox({ classId, lesson, fb }: { classId: string; lesson: Lesson; fb?: LessonFeedback }) {
  const [rating, setRating] = useState(0)
  const [hardest, setHardest] = useState('')
  const [change, setChange] = useState('')
  const { busy, error, run } = useAction()
  if (!backend.feedback) return null
  if (fb?.rating)
    return (
      <div className="card soft center">
        {FACES[fb.rating - 1]} Thanks for rating this lesson!
      </div>
    )
  return (
    <div className="card rate-box">
      <h3>
        How was this lesson? <span className="xp-num">+10 XP</span>
      </h3>
      <div className="faces" role="radiogroup" aria-label="Rate this lesson">
        {FACES.map((f, i) => (
          <button key={f} role="radio" aria-checked={rating === i + 1} aria-label={`${i + 1} of 5`} className={rating === i + 1 ? 'on' : ''} onClick={() => setRating(i + 1)}>
            {f}
          </button>
        ))}
      </div>
      {rating > 0 && (
        <div className="pop">
          <label className="field">
            <span>What was hardest? (optional)</span>
            <select value={hardest} onChange={(e) => setHardest(e.target.value)}>
              <option value="">Nothing was hard</option>
              {lesson.steps.map((s, i) => (
                <option key={i} value={`step:${i}`}>
                  Step {i + 1}: {s.title}
                </option>
              ))}
              {lesson.remix && <option value={`step:${lesson.steps.length}`}>{lesson.remix.title}</option>}
            </select>
          </label>
          <label className="field">
            <span>What should we change? (optional)</span>
            <input value={change} maxLength={140} onChange={(e) => setChange(e.target.value)} />
          </label>
          <button className="go" disabled={busy} onClick={() => void run(async () => showGain(await backend.feedback!.save(classId, lesson.id, { rating, hardest, change })))}>
            Send
          </button>
          {error && <p className="error small">{error}</p>}
        </div>
      )}
    </div>
  )
}
