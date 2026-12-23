import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { backend } from '../data'
import type { FeedbackRow, FlagReason } from '../game/types'
import type { Member } from '../types'
import { buildFeedback, FACES, feedbackMarkdown, REASONS } from '../lib/report'
import { copyText } from '../lib/copy'
import { shortDate, todayYmd } from '../lib/due'
import { useAction } from '../components/ui'

/** 🤔 Where students got confused, lesson by lesson. */
export function FeedbackTab({ classId, members }: { classId: string; members: Member[] }) {
  const [rows, setRows] = useState<FeedbackRow[] | null>(null)
  const [copied, setCopied] = useState(false)
  const { busy, error, run } = useAction()
  const load = useCallback(() => backend.feedback!.all(classId).then(setRows), [classId])
  useEffect(() => {
    void run(load)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load])
  const reports = useMemo(() => buildFeedback(rows ?? []), [rows])
  const text = () => feedbackMarkdown(reports, shortDate(todayYmd()))
  const nameOf = (uid: string) => members.find((m) => m.uid === uid)?.name ?? 'A student who left'
  const whoFlagged = (lesson: string, key: string) => (rows ?? []).filter((r) => r.fb[lesson]?.flags?.[key]).map((r) => nameOf(r.uid))
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text()], { type: 'text/markdown' }))
    a.download = `lesson-feedback-${todayYmd()}.md`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  if (error) return <div className="alert bad">{error}</div>
  if (!rows) return <div className="card">Loading feedback…</div>
  return (
    <div className="stack">
      <div className="card">
        <div className="spread">
          <h2 style={{ margin: 0 }}>🤔 Lesson feedback</h2>
          <div className="row">
            <button className="small primary" disabled={!reports.length} onClick={() => void copyText(text()).then(setCopied)}>
              {copied ? 'Copied ✓' : 'Copy report'}
            </button>
            <button className="small" disabled={!reports.length} onClick={download}>
              ⬇ Download (.md)
            </button>
            <button className="small" disabled={busy} onClick={() => void run(load)}>
              ↻ Refresh
            </button>
          </div>
        </div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          Places students flagged as confusing, asked for help, or missed on their first quiz try. The report leaves out names, so you can paste it to Claude to fix a lesson.
        </p>
      </div>
      {!reports.length && <div className="card center muted">No feedback yet. Students send it with 🤔 Confusing? on any step.</div>}
      {reports.map((r) => (
        <section key={r.lesson.id} className="card">
          <div className="spread">
            <h3 style={{ margin: 0 }}>
              <Link to={`/class/${classId}/lesson/${r.lesson.id}`}>
                {r.lesson.icon} {r.lesson.title}
              </Link>
            </h3>
            {r.average !== null && (
              <span className="chip">
                {FACES[Math.round(r.average) - 1]} {r.average} of 5 ({r.ratings})
              </span>
            )}
          </div>
          {r.spots.length > 0 && (
            <div className="table-wrap">
              <table className="list">
                <thead>
                  <tr>
                    <th>Where</th>
                    <th>🤔 Flags</th>
                    <th>✋ Help</th>
                    <th>Hardest</th>
                    <th>Missed first try</th>
                  </tr>
                </thead>
                <tbody>
                  {r.spots.map((s) => (
                    <tr key={s.key}>
                      <td>
                        <b>{s.label}</b>
                        {s.flags > 0 && (
                          <div className="small">
                            {Object.entries(s.reasons).map(([k, n]) => (
                              <span key={k} className="chip" style={{ marginRight: 4 }}>
                                {REASONS[k as FlagReason].icon} {REASONS[k as FlagReason].label}
                                {n > 1 ? ` ×${n}` : ''}
                              </span>
                            ))}
                            <span className="muted" translate="no">
                              {whoFlagged(r.lesson.id, s.key).join(', ')}
                            </span>
                          </div>
                        )}
                        {s.notes.map((n, i) => (
                          <div key={i} className="small" translate="no">
                            “{n}”
                          </div>
                        ))}
                      </td>
                      <td>{s.flags || ''}</td>
                      <td>{s.help || ''}</td>
                      <td>{s.hardest || ''}</td>
                      <td>{s.missed === null ? '' : `${s.missed}% of ${s.tried}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {r.changes.map((c, i) => (
            <p key={i} className="small" style={{ margin: '8px 0 0' }}>
              ✏️ <span translate="no">“{c}”</span>
            </p>
          ))}
        </section>
      ))}
    </div>
  )
}
