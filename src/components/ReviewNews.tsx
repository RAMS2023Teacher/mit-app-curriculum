import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, useClassData } from '../data/hooks'
import { getLesson } from '../curriculum'
import { RubricView } from './Rubric'
import type { Submission } from '../types'

const key = (uid: string) => `appventure-seen-reviews-${uid}`
const tag = (s: Submission) => `${s.id}:${s.status}:${s.reviewedAt}`

function load(uid: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(key(uid)) ?? '[]')
  } catch {
    return []
  }
}

/** A pop-up the first time a student opens the app after their build was approved or sent back. */
export function ReviewNews({ classId }: { classId: string }) {
  const { user } = useAuth()
  const data = useClassData(classId)
  const [seen, setSeen] = useState(() => load(user?.uid ?? ''))
  if (!user || data.loading || data.isTeacher || !data.myCompany) return null
  // Only the last week: nobody wants a stack of old news on a new computer.
  const news = (data.submissions ?? [])
    .filter((s) => s.reviewedAt && s.status !== 'pending' && Date.now() - s.reviewedAt < 7 * 86_400_000 && !seen.includes(tag(s)))
    .sort((a, b) => b.reviewedAt! - a.reviewedAt!)
  const s = news[0]
  if (!s) return null
  const lesson = getLesson(s.lessonId)
  const ok = s.status === 'approved'
  const close = () => {
    const next = [...seen, tag(s)].slice(-60)
    setSeen(next)
    try {
      localStorage.setItem(key(user.uid), JSON.stringify(next))
    } catch {
      /* it may show again next time */
    }
  }
  return (
    <div className="ask-backdrop" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div className="ask-box review-news" role="dialog" aria-modal="true" aria-label={ok ? 'Build approved' : 'Build sent back'}>
        <div className="news-icon" aria-hidden="true">
          {ok ? '🎉' : '🔧'}
        </div>
        <h2>{ok ? 'Your build is approved!' : 'One more fix to make'}</h2>
        <p>
          {lesson?.icon} {lesson?.title}
        </p>
        {s.rubric && <RubricView rubric={s.rubric} />}
        {s.feedback && (
          <div className={`alert ${ok ? 'good' : ''}`} style={{ textAlign: 'left' }}>
            💬 {s.feedback}
          </div>
        )}
        <div className="row" style={{ justifyContent: 'center' }}>
          {ok ? (
            <button className="go big" autoFocus onClick={close}>
              Nice!
            </button>
          ) : (
            <>
              <button onClick={close}>Later</button>
              <Link className="btn go big" to={`/class/${classId}/lesson/${s.lessonId}`} onClick={close}>
                Fix it ▶
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
