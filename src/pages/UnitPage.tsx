import { Link, useParams } from 'react-router-dom'
import { backend } from '../data'
import { useAuth, useClassData, useWatch } from '../data/hooks'
import type { ClassRoom } from '../types'
import { getLesson, LESSONS_IN_ORDER } from '../curriculum'
import { CLASS_MINUTES, UNIT_CLASSES, UNIT_DAYS, UNIT_FIT } from '../curriculum/unit'
import { alignmentFor } from '../curriculum/alignment'
import { getStandard } from '../curriculum/standards'

/** 🗓 The 10-class unit, one card per class. Prints for a sub or a plan book. */
export function UnitPage() {
  const { classId } = useParams()
  const { user } = useAuth()
  const data = useClassData(classId)
  const classes = useWatch<ClassRoom[]>(user?.role === 'teacher' ? (cb) => backend.watchMyClasses(cb) : null, [user?.role])
  const base = classId ? `/class/${classId}` : ''
  const lessonLink = (id: string) => (classId ? `${base}/lesson/${id}` : `/lessons/${id}`)
  const codes = [...new Set(Object.keys(UNIT_FIT).flatMap((id) => alignmentFor(id).map((a) => a.code)))].sort()
  const extras = LESSONS_IN_ORDER.filter((l) => !UNIT_FIT[l.id])
  return (
    <div className="page unit-page">
      <div className="spread">
        <h1>
          🗓 {UNIT_CLASSES}-class unit{data.cls ? ` · ${data.cls.name}` : ''}
        </h1>
        <button className="no-print" onClick={() => window.print()}>
          🖨 Print
        </button>
      </div>
      <p className="mission-text">
        Ten {CLASS_MINUTES}-minute classes. Every company learns events, variables, and conditionals, builds one product, and pitches it on day 10.
      </p>
      {!classId && !!classes?.length && (
        <div className="card soft no-print" style={{ marginBottom: 18 }}>
          <b>Your classes on this plan</b>
          <div className="row" style={{ marginTop: 8 }}>
            {classes.map((c) => (
              <Link key={c.id} to={`/class/${c.id}`} className={`chip ${c.settings.unit === 'ten' ? 'good' : ''}`}>
                {c.name}: {c.settings.unit === 'ten' ? '10 classes' : 'full course'}
              </Link>
            ))}
          </div>
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            Change a class under ⚙️ Settings in that class. Set due dates under 📅 Assignments with ✨ Spread.
          </p>
        </div>
      )}
      <div className="stack">
        {UNIT_DAYS.map((d) => (
          <section key={d.day} className="card unit-day">
            <div className="unit-n" aria-hidden="true">
              {d.day}
            </div>
            <div>
              <h2>
                Class {d.day}: {d.title}
              </h2>
              <p>
                <b>Goal:</b> {d.goal}
              </p>
              <table className="list unit-table">
                <tbody>
                  {d.plan.map((p) => (
                    <tr key={p.what}>
                      <td className="unit-min">{p.mins} min</td>
                      <td>{p.what}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small" style={{ margin: '8px 0' }}>
                <b>Running behind?</b> {d.behind}
              </p>
              <div className="row no-print" style={{ gap: 6 }}>
                {d.lessons.map((id) => {
                  const l = getLesson(id)!
                  return (
                    <span key={id} className="row" style={{ gap: 4 }}>
                      <Link className="chip brand" to={lessonLink(id)}>
                        {l.icon} {l.title}
                      </Link>
                      {user && (
                        <Link className="chip" to={`${base}/materials/${id}`}>
                          🖥 Slides and worksheet
                        </Link>
                      )}
                    </span>
                  )
                })}
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <h2>After Pitch Day</h2>
        <p>
          These {extras.length} lessons are not needed for the unit. They stay open for companies that finish early, or for a longer unit: {extras.map((l) => l.title).join(', ')}.
        </p>
      </div>
      <details className="card more" style={{ marginTop: 18 }}>
        <summary>📏 MA DLCS standards in these ten classes ({codes.length})</summary>
        <ul className="small" style={{ marginTop: 10 }}>
          {codes.map((c) => (
            <li key={c}>
              <b>{c}</b> <span translate="no">{getStandard(c)?.text}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
