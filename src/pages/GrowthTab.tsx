// 📈 Growth: the teacher's view of the 🧪 Skill Check. Opens and closes the two checks and shows
// growth by student, by standard and by question, for a Student Learning Goal (SLG).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { backend } from '../data'
import type { useClassData } from '../data/hooks'
import { ask } from '../components/confirm'
import { useAction } from '../components/ui'
import { ALIGNMENT } from '../curriculum/alignment'
import { getLesson } from '../curriculum'
import { getStandard, STANDARDS } from '../curriculum/standards'
import { buildReport, pct, questionsFor, reportCsv, type StandardRow, type Which } from '../lib/diag'
import type { DiagRecord } from '../types'

type Data = ReturnType<typeof useClassData>

const FLAGS: Record<StandardRow['flag'], [string, string]> = {
  reteach: ['bad', '🔁 Reteach'],
  watch: ['warn', '👀 Needs more practice'],
  strong: ['good', '✅ Strong'],
  start: ['brand', '🌱 New to most'],
  '': ['', ''],
}

/** Lessons that teach a standard, from the alignment table. */
const lessonsFor = (code: string) =>
  Object.entries(ALIGNMENT)
    .filter(([, list]) => list.some((a) => a.code === code))
    .map(([id]) => getLesson(id)?.title)
    .filter((t): t is string => !!t)

const Pct = ({ v }: { v: number | null }) => (v === null ? <span className="muted">·</span> : <b>{v}%</b>)
const Change = ({ v }: { v: number | null }) =>
  v === null ? <span className="muted">·</span> : <b style={{ color: v > 0 ? 'var(--go-edge)' : v < 0 ? 'var(--bad-edge)' : undefined }}>{v > 0 ? '+' : ''}{v}</b>

export function GrowthTab({ data }: { data: Data }) {
  const c = data.cls!
  const members = useMemo(() => data.members ?? [], [data.members])
  const [records, setRecords] = useState<DiagRecord[] | null>(null)
  const { busy, error, run } = useAction()
  const [showQs, setShowQs] = useState(false)
  const open = c.settings.diag ?? {}

  const load = useCallback(() => backend.diag!.all(c.id).then(setRecords), [c.id])
  useEffect(() => {
    load().catch(() => setRecords([]))
  }, [load])

  const questions = useMemo(() => questionsFor(c.settings), [c.settings])
  const rep = useMemo(() => buildReport(records ?? [], members.map((m) => m.uid), questions), [records, members, questions])
  const names = useMemo(() => Object.fromEntries(members.map((m) => [m.uid, m.name])), [members])
  const uncovered = useMemo(() => STANDARDS.filter((s) => lessonsFor(s.code).length === 0), [])

  const toggle = (w: Which) =>
    run(async () => {
      await backend.updateClass(c.id, { settings: { ...c.settings, diag: { ...open, [w]: !open[w] } } })
      await load()
    })
  const reset = async (uid: string, w: Which) => {
    if (!(await ask(`Let ${names[uid]} take the ${w === 'pre' ? 'before' : 'after'} check again? Their saved answers for it are erased.`, 'Yes, reset'))) return
    await run(async () => {
      await backend.diag!.reset(c.id, uid, w)
      await load()
    })
  }
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([reportCsv(rep, names)], { type: 'text/csv' }))
    a.download = `skill-check-${c.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  if (!records) return <div className="card">Loading results…</div>
  const n = members.length
  const hasPost = rep.taken.post > 0
  const weakest = [...rep.standards].filter((s) => (hasPost ? s.post : s.pre) !== null).sort((a, b) => (hasPost ? a.post! - b.post! : a.pre! - b.pre!))
  const missed = [...rep.items].filter((i) => (hasPost ? i.post : i.pre) !== null).sort((a, b) => (hasPost ? a.post! - b.post! : a.pre! - b.pre!)).slice(0, 6)

  return (
    <div className="growth">
      {error && <div className="alert bad">{error}</div>}

      <div className="card no-print">
        <h2 style={{ marginTop: 0 }}>🧪 Skill Check</h2>
        <p className="muted small" style={{ marginTop: 0 }}>
          The same {questions.length} questions before and after the unit, each tied to a Massachusetts DLCS standard. About {Math.ceil((questions.length * 45) / 60)} minutes. One try each. Students get 40 XP for
          finishing, whatever they score. It is never a grade.
        </p>
        <div className="grid cols-2">
          {(['pre', 'post'] as Which[]).map((w) => (
            <div key={w} className="check-control">
              <div>
                <b>{w === 'pre' ? '① Before the unit' : '② After the unit'}</b>
                <div className="small muted" style={{ fontWeight: 800 }}>
                  {rep.taken[w]} of {n} done
                </div>
              </div>
              <button className={open[w] ? 'danger' : 'go'} disabled={busy} onClick={() => toggle(w)}>
                {open[w] ? 'Close it' : 'Open it'}
              </button>
            </div>
          ))}
        </div>
        <label className="row small check-required" style={{ gap: 8, marginTop: 12, fontWeight: 800 }}>
          <input
            type="checkbox"
            checked={!!open.required}
            disabled={busy}
            onChange={(e) => {
              const required = e.target.checked
              void run(() => backend.updateClass(c.id, { settings: { ...c.settings, diag: { ...open, required } } }))
            }}
          />
          Students must finish an open check before they can do anything else in the class
        </label>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="small" onClick={() => setShowQs(!showQs)}>
            {showQs ? 'Hide the questions' : 'See the questions and answers'}
          </button>
          <button className="small" onClick={() => window.print()}>
            🖨 Print this report
          </button>
          <button className="small" onClick={download}>
            ⬇ Spreadsheet (CSV)
          </button>
          <button className="small" disabled={busy} onClick={() => run(load)}>
            ↻ Refresh
          </button>
        </div>
        {showQs && (
          <ol className="check-key">
            {questions.map((q) => (
              <li key={q.id}>
                <b>{q.q}</b> <span className="chip">{q.standard}</span>
                {q.code && <pre className="check-code">{q.code}</pre>}
                <div className="small">
                  {q.choices.map((ch, i) => (
                    <span key={i} className={i === q.answer ? 'key-right' : 'muted'}>
                      {i === q.answer ? '✓ ' : ''}
                      {ch}
                      {i < q.choices.length - 1 ? '  ·  ' : ''}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Class growth · {c.name}</h2>
        <div className="grid cols-4">
          <div className="stat">
            <div className="n">{rep.avg.pre === null ? '·' : rep.avg.pre + '%'}</div>
            <div className="l">Before (avg)</div>
          </div>
          <div className="stat">
            <div className="n">{rep.avg.post === null ? '·' : rep.avg.post + '%'}</div>
            <div className="l">After (avg)</div>
          </div>
          <div className="stat">
            <div className="n" style={{ color: 'var(--go-edge)' }}>
              {rep.avg.matchedPre === null ? '·' : `${rep.avg.matchedPost! - rep.avg.matchedPre >= 0 ? '+' : ''}${rep.avg.matchedPost! - rep.avg.matchedPre}`}
            </div>
            <div className="l">Points grown</div>
          </div>
          <div className="stat">
            <div className="n">{rep.taken.both ? `${rep.met}/${rep.taken.both}` : '·'}</div>
            <div className="l">Met their target</div>
          </div>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Growth and targets count only the {rep.taken.both} students who took both checks. A student meets the goal by scoring 80% or higher on the after check, or by growing 30
          percentage points or more.
          {rep.taken.both > 0 && ` ${pct(rep.met, rep.taken.both)}% met it.`}
        </p>
      </div>

      <div className="card table-wrap">
        <h2 style={{ marginTop: 0 }}>By standard</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          Weakest first. This is where to spend reteaching time.
        </p>
        <table className="list">
          <thead>
            <tr>
              <th>Standard</th>
              <th>Before</th>
              <th>After</th>
              <th>Change</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {weakest.map((s) => {
              const lessons = lessonsFor(s.code)
              return (
                <tr key={s.code}>
                  <td>
                    <b>{s.code}</b> <span className="small muted">({s.questions} questions)</span>
                    <div className="small">{getStandard(s.code)?.text}</div>
                    <div className="small muted">Taught in: {lessons.slice(0, 5).join(', ') || 'no lesson yet'}{lessons.length > 5 ? ` and ${lessons.length - 5} more` : ''}</div>
                  </td>
                  <td><Pct v={s.pre} /></td>
                  <td><Pct v={s.post} /></td>
                  <td><Change v={s.change} /></td>
                  <td>{s.flag && <span className={`chip ${FLAGS[s.flag][0]}`}>{FLAGS[s.flag][1]}</span>}</td>
                </tr>
              )
            })}
            {weakest.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  No results yet. Open the first check above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {missed.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Most missed questions {hasPost ? '(after)' : '(before)'}</h2>
          <p className="small muted" style={{ marginTop: 0 }}>
            What the wrong answers say about the teaching, and one thing to try.
          </p>
          {missed.map((i) => (
            <div key={i.q.id} className="missed">
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <b>{i.q.q}</b>
                <span className="chip bad" style={{ flex: 'none' }}>
                  {hasPost ? i.post : i.pre}% correct
                </span>
              </div>
              <div className="small">
                <span className="chip">{i.q.standard}</span> Right answer: <b>{i.q.choices[i.q.answer]}</b>
                {i.wrong && (
                  <>
                    {' '}
                    · Most picked wrong answer: <b>{i.wrong.choice}</b> ({i.wrong.pct}%)
                  </>
                )}
                {i.unsure > 0 && <> · "I don't know yet": {i.unsure}%</>}
              </div>
              <div className="small tip">💡 {i.q.tip}</div>
            </div>
          ))}
        </div>
      )}

      <div className="card table-wrap">
        <h2 style={{ marginTop: 0 }}>By student</h2>
        <table className="list">
          <thead>
            <tr>
              <th>Student</th>
              <th>Before</th>
              <th>After</th>
              <th>Growth</th>
              <th>Target</th>
              <th className="no-print"></th>
            </tr>
          </thead>
          <tbody>
            {rep.students.map((s) => (
              <tr key={s.uid}>
                <td translate="no">{names[s.uid]}</td>
                <td>{s.pre === null ? <span className="muted">not yet</span> : `${s.pre}/${rep.total}`}</td>
                <td>{s.post === null ? <span className="muted">not yet</span> : `${s.post}/${rep.total}`}</td>
                <td><Change v={s.growth} /></td>
                <td>
                  {s.target === null ? '' : `${s.target}/${rep.total} `}
                  {s.met !== null && <span className={`chip ${s.met ? 'good' : 'warn'}`}>{s.met ? 'Met' : 'Not yet'}</span>}
                </td>
                <td className="no-print">
                  {s.pre !== null && (
                    <button className="small ghost" disabled={busy} onClick={() => reset(s.uid, 'pre')}>
                      Reset before
                    </button>
                  )}
                  {s.post !== null && (
                    <button className="small ghost" disabled={busy} onClick={() => reset(s.uid, 'post')}>
                      Reset after
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Standards this unit does not teach</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          {uncovered.length} of the {STANDARDS.length} grade 6 to 8 DLCS standards have no AppVenture lesson, so the Skill Check does not measure them. Cover these in another
          unit. <Link to="/standards">See the full standards map</Link>
        </p>
        <details>
          <summary style={{ fontWeight: 800, cursor: 'pointer' }}>Show the {uncovered.length} standards</summary>
          <ul className="small">
            {uncovered.map((s) => (
              <li key={s.code}>
                <b>{s.code}</b> {s.text}
              </li>
            ))}
          </ul>
        </details>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Taught in lessons but not on the Skill Check:{' '}
          {STANDARDS.filter((s) => lessonsFor(s.code).length > 0 && !rep.standards.some((r) => r.code === s.code))
            .map((s) => s.code)
            .join(', ')}
          . These are judged from builds, not from this quiz.
        </p>
      </div>
    </div>
  )
}
