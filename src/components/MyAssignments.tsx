import { Link } from 'react-router-dom'
import type { ClassRoom } from '../types'
import type { CompanyProgress } from '../lib/progress'
import { LESSONS_IN_ORDER } from '../curriculum'
import { dueLabel, dueTone, todayYmd } from '../lib/due'

/** Student dashboard: what the teacher assigned and is not done yet, soonest first. */
export function MyAssignments({ classId, cls, progress, max = 4 }: { classId: string; cls: ClassRoom; progress?: CompanyProgress; max?: number }) {
  const assigned = cls.assignments ?? {}
  const today = todayYmd()
  // Lessons on a path the company did not pick are not theirs to do.
  const mine = LESSONS_IN_ORDER.filter((l) => assigned[l.id] && progress?.lessons[l.id]?.status !== 'not-taken')
  if (!mine.length) return null
  const done = mine.filter((l) => progress?.lessons[l.id]?.status === 'complete')
  const todo = mine
    .filter((l) => !done.includes(l))
    .map((l, order) => ({ l, order, due: assigned[l.id].due || '' }))
    // Dated ones first (soonest on top), then the rest in lesson order.
    .sort((a, b) => (a.due && b.due ? a.due.localeCompare(b.due) : a.due ? -1 : b.due ? 1 : 0) || a.order - b.order)
  const shown = todo.slice(0, Math.max(1, max))
  const more = todo.length - shown.length

  return (
    <section className="cr-mine" aria-label="My assignments">
      <div className="cr-mine-head">
        <h3>📌 To do</h3>
        {done.length > 0 && <span className="chip good">✓ {done.length} done</span>}
      </div>
      {todo.length === 0 ? (
        <p className="cr-mine-clear">🎉 All done!</p>
      ) : (
        <ul className="cr-mine-list">
          {shown.map(({ l, due }) => {
            const tone = dueTone(due, today)
            const status = progress?.lessons[l.id]?.status
            return (
              <li key={l.id}>
                <Link to={`/class/${classId}/lesson/${l.id}`} className={`cr-mine-item ${tone}`}>
                  <span className="cr-mine-icon" aria-hidden="true">
                    {l.icon}
                  </span>
                  <span className="cr-mine-text">
                    <strong>{l.title}</strong>
                    <span className="cr-mine-due">
                      {status === 'review' ? '⏳ Sent to teacher · ' : status === 'returned' ? '🔧 Fix it · ' : ''}
                      {dueLabel(due, today)}
                    </span>
                  </span>
                  {tone === 'late' && <span className="cr-pill late">⏰ Late</span>}
                  {tone === 'soon' && <span className="cr-pill soon">⚡ Due soon</span>}
                  <span className="cr-mine-go" aria-hidden="true">
                    ▶
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {more > 0 && <p className="cr-mine-more">+{more} more</p>}
    </section>
  )
}
