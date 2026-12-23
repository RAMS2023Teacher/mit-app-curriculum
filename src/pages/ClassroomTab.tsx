import { Fragment, useEffect, useMemo, useState } from 'react'
import { backend } from '../data'
import type { useClassData } from '../data/hooks'
import type { ClassroomCourse, Company, Lesson, Member, Submission, Tracking, TrackState } from '../types'
import type { PlayerCard } from '../game/types'
import type { CompanyProgress } from '../lib/progress'
import { LESSONS_IN_ORDER, TRACK_INFO } from '../curriculum'
import { alignmentFor } from '../curriculum/alignment'
import { getStandard } from '../curriculum/standards'
import { GRADE_MODES, gradePoints, gradeRuleText, gradesFor, loadGradeMode, saveGradeMode } from '../lib/grades'
import type { GradeMode } from '../lib/grades'
import { dueLabel, dueTone, isLate, shortDate, todayYmd, wasLate } from '../lib/due'
import { usePlayers } from '../game/hooks'
import { AssignCalendar } from '../components/AssignCalendar'
import { timeAgo, useAction } from '../components/ui'

type Data = ReturnType<typeof useClassData>

/** Text for the Classroom assignment that goes with a lesson. */
export function assignmentFor(lesson: Lesson, points: number, due = '', mode: GradeMode = 'standard') {
  return {
    lessonId: lesson.id,
    title: `AppVenture: ${lesson.title}`,
    points,
    due,
    description: [
      lesson.subtitle,
      '',
      `Build: ${lesson.project.name}. ${lesson.project.description}`,
      '',
      'You will:',
      ...lesson.objectives.map((o) => `• ${o}`),
      '',
      // The state's own words, never shortened.
      'Massachusetts DLCS standards:',
      ...alignmentFor(lesson.id).map((a) => `${a.code}: ${getStandard(a.code)?.text ?? ''}`),
      '',
      `Grade: ${gradeRuleText(mode)}.`,
      'Open the lesson with the "Open in AppVenture" link.',
    ].join('\n'),
  }
}

export function CourseList({ onPick, busyLabel }: { onPick: (c: ClassroomCourse) => void; busyLabel: string }) {
  const [courses, setCourses] = useState<ClassroomCourse[] | null>(null)
  const { busy, error, run } = useAction()
  useEffect(() => {
    void run(async () => setCourses((await backend.classroom!.listCourses()) ?? []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (error) return <p className="error">{error}</p>
  if (!courses) return <p className="muted">Loading your Google Classroom courses…</p>
  if (!courses.length) return <p className="muted">No active Classroom courses where you're a teacher.</p>
  return (
    <div className="stack">
      {courses.map((c) => (
        <div key={c.id} className="spread card soft" style={{ padding: 12 }}>
          <div>
            <strong>{c.name}</strong>
            {c.section && <span className="muted"> · {c.section}</span>}
          </div>
          <button className="small primary" disabled={busy} onClick={() => onPick(c)}>
            {busyLabel}
          </button>
        </div>
      ))}
    </div>
  )
}

type Sub = 'plan' | 'post' | 'track' | 'grades'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function ClassroomTab({ data }: { data: Data }) {
  const cls = data.cls!
  const [tab, setTab] = useState<Sub>('plan')
  const players = usePlayers(cls.id)
  const rows = useTracking(data, players)
  const missing = rows.cells.filter((c) => c.flag === 'missing').length
  const posted = Object.keys(cls.classroom?.coursework ?? {}).length

  return (
    <div className="cr-root">
      <div className="tabs cr-tabs" role="tablist" aria-label="Assignments">
        {(
          [
            ['plan', '📅 Plan', 0],
            ['post', '🎓 Post to Classroom', 0],
            ['track', '👀 Tracking', missing],
            ['grades', '📊 Grades', 0],
          ] as [Sub, string, number][]
        ).map(([id, label, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`small${tab === id ? ' active' : ''}`} onClick={() => setTab(id)}>
            {label}
            {n > 0 && (
              <span className="badge-count" aria-label={`${n} missing`}>
                {n}
              </span>
            )}
          </button>
        ))}
      </div>
      {tab === 'plan' && <AssignCalendar cls={cls} />}
      {tab === 'post' && (backend.classroom ? cls.classroom ? <PostPanel data={data} /> : <LinkCard data={data} /> : <NoClassroom />)}
      {tab === 'track' && <TrackingPanel data={data} rows={rows} onPlan={() => setTab('plan')} />}
      {tab === 'grades' && <GradesPanel data={data} onGo={setTab} posted={posted} />}
    </div>
  )
}

function NoClassroom() {
  return (
    <div className="card">
      🎓 Google Classroom works in the Google Apps Script version (see DEPLOY.md). Plan and Tracking work here without it.
    </div>
  )
}

function LinkCard({ data }: { data: Data }) {
  const cls = data.cls!
  const { error, run } = useAction()
  const [msg, setMsg] = useState('')
  return (
    <div className="card">
      <h3>🎓 Link to Google Classroom</h3>
      <p className="muted">Pick the course this class matches. Its students are added here with their first name and last initial.</p>
      {msg && <div className="alert good">{msg}</div>}
      <CourseList
        busyLabel="Link"
        onPick={(c) =>
          void run(async () => {
            const r = await backend.classroom!.importCourse(c.id, cls.id)
            setMsg(`Linked. ${r.added} new student${r.added === 1 ? '' : 's'} added (${r.total} in the course).`)
          })
        }
      />
      {error && <p className="error">{error}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ Post to Classroom */

const STATE_CHIP: Record<string, [string, string]> = {
  DRAFT: ['warn', '📝 Draft'],
  PUBLISHED: ['good', '✅ Published'],
  DELETED: ['bad', '🗑 Deleted'],
}

function PostPanel({ data }: { data: Data }) {
  const cls = data.cls!
  const link = cls.classroom!
  const made = link.coursework
  const assigned = cls.assignments ?? {}
  const today = todayYmd()
  const { busy, error, run } = useAction()
  const [msg, setMsg] = useState('')
  const [warn, setWarn] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [points, setPoints] = useState(100)
  const [pointsBy, setPointsBy] = useState<Record<string, number>>({})
  const [publish, setPublish] = useState(false)
  const [checked, setChecked] = useState<{ before: typeof made } | null>(null)

  // What "Check Classroom" found different, compared with what we had before the check.
  const changes: string[] = []
  for (const [id, was] of Object.entries(checked?.before ?? {})) {
    const cw = made[id]
    if (!cw) continue
    const title = LESSONS_IN_ORDER.find((l) => l.id === id)?.title ?? id
    if (cw.points !== was.points) changes.push(`${title}: ${was.points} → ${cw.points} pts`)
    if ((cw.due ?? '') !== (was.due ?? '')) changes.push(`${title}: due ${cw.due ? shortDate(cw.due, today) : 'no date'}`)
    if ((cw.state ?? '') !== (was.state ?? '')) changes.push(`${title}: ${(STATE_CHIP[cw.state ?? ''] ?? ['', cw.state ?? ''])[1]}`)
  }

  const remaining = LESSONS_IN_ORDER.filter((l) => !made[l.id])
  const toggle = (id: string) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  const add = (ids: string[]) => setSelected([...new Set([...selected, ...ids])])
  const say = (good: string, bad = '') => {
    setMsg(good)
    setWarn(bad)
  }

  return (
    <div className="stack">
      {msg && <div className="alert good">{msg}</div>}
      {warn && <div className="alert warn">{warn}</div>}
      {error && <div className="alert bad">{error}</div>}

      <div className="card cr-course">
        <div>
          <h3 style={{ margin: 0 }}>🎓 {link.courseName}</h3>
          <span className="small muted">Roster synced {link.lastRosterSync ? timeAgo(link.lastRosterSync) : 'never'}</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button
            className="small"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const r = await backend.classroom!.syncRoster(cls.id)
                say(`Roster synced: ${r.added} new, ${r.total} in the course.`)
              })
            }
          >
            🔄 Sync roster
          </button>
          <button
            className="small"
            disabled={busy || !Object.keys(made).length}
            onClick={() =>
              void run(async () => {
                const before = { ...made }
                const r = await backend.classroom!.check(cls.id)
                const names = r.gone.map((id) => LESSONS_IN_ORDER.find((l) => l.id === id)?.title ?? id)
                say(
                  `Checked ${plural(r.checked, 'assignment')}.${r.gone.length ? '' : ' All still in Classroom.'}`,
                  r.gone.length ? `Deleted in Classroom: ${names.join(', ')}. You can post ${r.gone.length === 1 ? 'it' : 'them'} again.` : '',
                )
                setChecked({ before })
              })
            }
          >
            🔍 Check Classroom
          </button>
        </div>
      </div>
      {changes.length > 0 && (
        <div className="alert">
          🔍 Changed in Classroom:
          <ul className="cr-changes">
            {changes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <div className="spread">
          <h3 style={{ margin: 0 }}>📝 Classroom assignments</h3>
          <div className="row small" style={{ gap: 6 }}>
            <button className="small" onClick={() => add(remaining.filter((l) => assigned[l.id]).map((l) => l.id))}>
              Select planned
            </button>
            <button className="small" onClick={() => add(remaining.filter((l) => l.track === 'core').map((l) => l.id))}>
              Select core lessons
            </button>
            <button className="small" onClick={() => setSelected(remaining.map((l) => l.id))}>
              Select all
            </button>
            <button className="small ghost" onClick={() => setSelected([])}>
              Clear
            </button>
          </div>
        </div>
        <details className="more small" style={{ margin: '8px 0' }}>
          <summary>How it works</summary>
          <p className="muted">
            Each assignment gets the lesson summary, its due date from the Plan tab, and an "Open in AppVenture" link, under an "AppVenture" topic. For branch
            lessons, post only the ones your companies picked. Points can't be changed here after posting; change them in Classroom, then press Check Classroom.
          </p>
        </details>
        <div className="table-wrap">
          <table className="list cr-post">
            <thead>
              <tr>
                <th></th>
                <th>Lesson</th>
                <th>Classroom</th>
                <th>Due</th>
                <th>Points</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {LESSONS_IN_ORDER.map((l) => {
                const cw = made[l.id]
                const due = cw ? cw.due || assigned[l.id]?.due || '' : (assigned[l.id]?.due ?? '')
                const [tone, label] = cw ? (STATE_CHIP[cw.state ?? ''] ?? ['good', '✅ Posted']) : ['', 'Not posted']
                return (
                  <tr key={l.id} className={cw ? 'posted' : ''}>
                    <td style={{ width: 36 }}>
                      {cw ? (
                        <span aria-hidden="true">🎓</span>
                      ) : (
                        <input type="checkbox" checked={selected.includes(l.id)} onChange={() => toggle(l.id)} style={{ width: 20, height: 20 }} aria-label={`Select ${l.title}`} />
                      )}
                    </td>
                    <td>
                      <span className="cr-dot" style={{ background: TRACK_INFO[l.track].color }} title={TRACK_INFO[l.track].label} /> {l.icon} <strong>{l.title}</strong>
                    </td>
                    <td>
                      <span className={`chip ${tone}`}>{label}</span>
                    </td>
                    <td className="small">{due ? <span className={dueTone(due, today) === 'late' ? 'muted' : ''}>{shortDate(due, today)}</span> : <span className="muted">no date</span>}</td>
                    <td style={{ width: 110 }}>
                      {cw ? (
                        <span className="small">{cw.points} pts</span>
                      ) : (
                        selected.includes(l.id) && (
                          <input
                            type="number"
                            min={1}
                            max={1000}
                            value={pointsBy[l.id] ?? points}
                            onChange={(e) => setPointsBy({ ...pointsBy, [l.id]: Math.max(1, Number(e.target.value) || points) })}
                            style={{ width: 90 }}
                            aria-label={`Points for ${l.title}`}
                          />
                        )
                      )}
                    </td>
                    <td className="small">
                      {cw && (
                        <a href={cw.link} target="_blank" rel="noreferrer" aria-label={`Open ${l.title} in Classroom`}>
                          Open ↗
                        </a>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <label className="row small" style={{ gap: 6, fontWeight: 800 }}>
            Default points
            <input type="number" min={1} max={1000} value={points} onChange={(e) => setPoints(Number(e.target.value) || 100)} style={{ width: 90 }} />
          </label>
          <label className="row small" style={{ gap: 6, fontWeight: 800 }}>
            <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} style={{ width: 20, height: 20 }} />
            Publish now (otherwise saved as drafts)
          </label>
          <button
            className="go"
            disabled={busy || !selected.length}
            onClick={() =>
              void run(async () => {
                const mode = loadGradeMode(cls.id)
                const items = LESSONS_IN_ORDER.filter((l) => selected.includes(l.id)).map((l) => assignmentFor(l, pointsBy[l.id] ?? points, assigned[l.id]?.due ?? '', mode))
                const r = await backend.classroom!.createAssignments(cls.id, items, publish)
                const bad = r.filter((x) => !x.ok)
                setSelected([])
                say(`Created ${r.filter((x) => x.ok && !x.error).length} assignment(s)${publish ? '' : ' as drafts'}.`, bad.length ? 'Problems: ' + bad.map((b) => b.error).join('; ') : '')
              })
            }
          >
            Create {selected.length || ''} assignment{selected.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Tracking */

type CellKey = 'none' | 'started' | 'quiz' | 'review' | 'returned' | 'done' | 'na'
interface Cell {
  uid: string
  lessonId: string
  key: CellKey
  /** Build steps done (from the student's own game record). */
  steps: number
  flag: '' | 'missing' | 'late'
}

const CELL_LOOK: Record<CellKey, [string, string]> = {
  none: ['○', 'Not started'],
  started: ['✏️', 'Started'],
  quiz: ['🧠', 'Quiz passed'],
  review: ['📥', 'To review'],
  returned: ['↩️', 'Returned'],
  done: ['✅', 'Done'],
  na: ['·', 'Other path'],
}

interface Rows {
  lessons: Lesson[]
  students: { m: Member; company?: Company }[]
  cells: Cell[]
  cell: (uid: string, lessonId: string) => Cell | undefined
}

/** One student's standing on one lesson, from AppVenture's own data. */
export function cellFor(
  uid: string,
  lesson: Lesson,
  due: string,
  today: string,
  company: Company | undefined,
  progress: CompanyProgress | undefined,
  prog: [number, number] | undefined,
  submissions: Submission[],
): Cell {
  const lp = progress?.lessons[lesson.id]
  const mq = lp?.quizBy.find((q) => q.uid === uid)
  const subs = company ? submissions.filter((s) => s.companyId === company.id && s.lessonId === lesson.id && (!lesson.individual || s.submittedBy === uid)) : []
  const latest = subs.reduce<Submission | null>((a, s) => (!a || s.submittedAt > a.submittedAt ? s : a), null)
  const first = subs.reduce<Submission | null>((a, s) => (!a || s.submittedAt < a.submittedAt ? s : a), null)
  const built = !!lp && (lesson.individual ? lp.soloApproved.includes(uid) : lp.buildApproved)
  const steps = prog?.[1] ?? 0
  let key: CellKey = 'none'
  if (built && mq?.passed) key = 'done'
  else if (lp?.status === 'not-taken') key = 'na'
  else if (latest?.status === 'pending') key = 'review'
  else if (latest?.status === 'returned' && !built) key = 'returned'
  else if (mq?.passed) key = 'quiz'
  else if (built || steps > 0 || !!prog?.[0] || (mq && mq.pct !== null) || latest) key = 'started'
  let flag: Cell['flag'] = ''
  if (key === 'done' || key === 'review') flag = wasLate(due, first?.submittedAt) ? 'late' : ''
  else if (key !== 'na' && isLate(due, today)) flag = 'missing'
  return { uid, lessonId: lesson.id, key, steps, flag }
}

function useTracking(data: Data, players: PlayerCard[] | undefined): Rows {
  const { cls, members, companies, progress, submissions } = data
  return useMemo(() => {
    const assigned = cls?.assignments ?? {}
    const today = todayYmd()
    const lessons = LESSONS_IN_ORDER.filter((l) => assigned[l.id])
    const progOf = new Map((players ?? []).map((p) => [p.uid, p.prog ?? {}]))
    const students = [...(members ?? [])]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((m) => ({ m, company: (companies ?? []).find((c) => c.memberIds.includes(m.uid)) }))
    const cells: Cell[] = []
    const index = new Map<string, Cell>()
    for (const { m, company } of students)
      for (const l of lessons) {
        const c = cellFor(m.uid, l, assigned[l.id].due, today, company, company ? progress.get(company.id) : undefined, progOf.get(m.uid)?.[l.id], submissions ?? [])
        cells.push(c)
        index.set(`${m.uid}/${l.id}`, c)
      }
    return { lessons, students, cells, cell: (uid: string, lessonId: string) => index.get(`${uid}/${lessonId}`) }
  }, [cls, members, companies, progress, submissions, players])
}

const CR_LOOK: Record<TrackState, string> = {
  graded: 'Graded',
  done: 'Turned in',
  late: 'Turned in late',
  missing: 'Missing',
  assigned: 'Assigned',
}

type Filter = 'missing' | 'late' | 'review'

function TrackingPanel({ data, rows, onPlan }: { data: Data; rows: Rows; onPlan: () => void }) {
  const cls = data.cls!
  const assigned = cls.assignments ?? {}
  const posted = cls.classroom?.coursework ?? {}
  const today = todayYmd()
  const [filters, setFilters] = useState<Filter[]>([])
  const [grouped, setGrouped] = useState(false)
  const [cmp, setCmp] = useState<Tracking | null>(null)
  const { busy, error, run } = useAction()

  if (!rows.lessons.length)
    return (
      <div className="card center">
        <p style={{ fontSize: '2rem', margin: 0 }}>📅</p>
        <p>
          <strong>Nothing assigned yet.</strong>
        </p>
        <button className="primary" onClick={onPlan}>
          Go to Plan
        </button>
      </div>
    )

  const matches = (c: Cell | undefined, f: Filter) => !!c && (f === 'review' ? c.key === 'review' : c.flag === f)
  const hit = (c: Cell | undefined) => !filters.length || filters.some((f) => matches(c, f))
  const count = (f: Filter) => rows.cells.filter((c) => matches(c, f)).length
  const students = rows.students
    .filter(({ m }) => !filters.length || rows.lessons.some((l) => filters.some((f) => matches(rows.cell(m.uid, l.id), f))))
    .sort((a, b) => (grouped ? (a.company?.name ?? '￿').localeCompare(b.company?.name ?? '￿') : 0) || a.m.name.localeCompare(b.m.name))
  const canCompare = !!backend.classroom && !!cls.classroom && Object.keys(posted).length > 0
  const load = (fresh: boolean) => run(async () => setCmp(await backend.classroom!.tracking(cls.id, fresh)))

  const mismatch = (c: Cell, theirs: { state: TrackState; grade: number | null } | undefined) => {
    if (!theirs) return false
    const turnedIn = theirs.state === 'graded' || theirs.state === 'done' || theirs.state === 'late'
    // Done here but nothing in Classroom (no grade sent, not turned in), or turned in there but not done here.
    return c.key === 'done' ? !turnedIn && theirs.grade === null : c.key !== 'na' && turnedIn
  }
  let mismatches = 0
  if (cmp) for (const c of rows.cells) if (posted[c.lessonId] && mismatch(c, cmp.students[c.uid]?.[c.lessonId])) mismatches++

  const FILTERS: [Filter, string, string][] = [
    ['missing', '⚠️ Missing', 'bad'],
    ['late', '⏰ Late', 'warn'],
    ['review', '📥 Needs review', 'brand'],
  ]

  return (
    <div className="card cr-track-card">
      <div className="spread" style={{ marginBottom: 10 }}>
        <div className="row" style={{ gap: 8 }} role="group" aria-label="Show only">
          {FILTERS.map(([f, label, tone]) => {
            const on = filters.includes(f)
            return (
              <button key={f} type="button" className={`cr-filter ${tone}${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setFilters(on ? filters.filter((x) => x !== f) : [...filters, f])}>
                {label} <span className="cr-filter-n">{count(f)}</span>
              </button>
            )
          })}
          {filters.length > 0 && (
            <button className="small ghost" onClick={() => setFilters([])}>
              Show all
            </button>
          )}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <label className="row small" style={{ gap: 6, fontWeight: 800 }}>
            <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} style={{ width: 20, height: 20 }} />
            By company
          </label>
          {canCompare && (
            <>
              <button className={`small${cmp ? '' : ' primary'}`} disabled={busy} onClick={() => (cmp ? setCmp(null) : void load(false))}>
                {cmp ? 'Hide Classroom' : busy ? 'Loading…' : '🎓 Compare with Classroom'}
              </button>
              {cmp && (
                <button className="small" disabled={busy} onClick={() => void load(true)} aria-label="Read Classroom again" title="Read Classroom again">
                  ↻
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {error && <div className="alert bad">{error}</div>}
      {cmp && (
        <p className="small cr-cmp-note" aria-live="polite">
          🎓 Classroom as of {timeAgo(cmp.at)} ·{' '}
          {mismatches ? (
            <strong className="cr-neq-text">≠ {mismatches} do not match</strong>
          ) : (
            <strong>All match</strong>
          )}
        </p>
      )}

      {students.length === 0 ? (
        <p className="center muted" style={{ padding: 24 }}>
          🎉 Nobody here.
        </p>
      ) : (
        <div className="cr-grid-wrap" tabIndex={0} role="region" aria-label="Tracking grid">
          <table className="cr-grid">
            <thead>
              <tr>
                <th className="cr-name" scope="col">
                  Student
                </th>
                {rows.lessons.map((l) => {
                  const due = assigned[l.id].due
                  const col = rows.cells.filter((c) => c.lessonId === l.id && c.key !== 'na')
                  const done = col.filter((c) => c.key === 'done').length
                  const miss = col.filter((c) => c.flag === 'missing').length
                  const tone = dueTone(due, today)
                  return (
                    <th key={l.id} scope="col" style={{ ['--c' as string]: TRACK_INFO[l.track].color }}>
                      <span className="cr-col-title" title={l.title}>
                        <span aria-hidden="true">{l.icon}</span> {l.title}
                      </span>
                      <span className={`cr-col-due ${tone}`}>{due ? (tone === 'late' ? `Was due ${shortDate(due, today).split(', ').slice(1).join(', ')}` : dueLabel(due, today)) : 'No due date'}</span>
                      <span className="cr-col-count">
                        <span>
                          ✅ {done}/{col.length}
                        </span>
                        {miss > 0 && <span className="miss">⚠️ {miss}</span>}
                      </span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {students.map(({ m, company }, i) => {
                const mine = rows.lessons.map((l) => rows.cell(m.uid, l.id)!)
                const miss = mine.filter((c) => c.flag === 'missing').length
                const head = grouped && (i === 0 || students[i - 1].company?.id !== company?.id)
                return (
                  <Fragment key={m.uid}>
                    {head && (
                      <tr className="cr-group">
                        <th className="cr-name" scope="rowgroup">
                          🏢 <span translate="no">{company?.name ?? 'No company'}</span>
                        </th>
                        <td colSpan={rows.lessons.length}></td>
                      </tr>
                    )}
                    <tr>
                      <th className="cr-name" scope="row">
                        <span className="cr-student" translate="no">
                          {m.name}
                        </span>
                        {miss > 0 ? <span className="cr-miss-n">missing: {miss}</span> : !grouped && company && <span className="cr-co" translate="no">{company.name}</span>}
                      </th>
                      {mine.map((c) => {
                        const l = rows.lessons.find((x) => x.id === c.lessonId)!
                        const [icon, label] = CELL_LOOK[c.key]
                        const theirs = cmp && posted[c.lessonId] ? cmp.students[m.uid]?.[c.lessonId] : undefined
                        const neq = mismatch(c, theirs)
                        return (
                          <td key={c.lessonId} className={`cr-cell ${c.key}${c.flag ? ' ' + c.flag : ''}${hit(c) ? '' : ' dim'}`}>
                            <span className="cr-state">
                              <span aria-hidden="true">{icon}</span> {c.key === 'started' && c.steps > 0 ? `Step ${Math.min(c.steps, l.steps.length)}/${l.steps.length}` : label}
                            </span>
                            {c.flag === 'missing' && <span className="cr-flag missing">⚠️ Missing</span>}
                            {c.flag === 'late' && <span className="cr-flag late">⏰ Late</span>}
                            {cmp && posted[c.lessonId] && (
                              <span className={`cr-theirs${neq ? ' neq' : ''}`}>
                                {neq && (
                                  <span className="cr-neq" title="Does not match Classroom">
                                    ≠<span className="cr-sr"> does not match </span>
                                  </span>
                                )}
                                🎓{' '}
                                {theirs ? (
                                  <a href={theirs.link || undefined} target="_blank" rel="noreferrer">
                                    {CR_LOOK[theirs.state]}
                                    {theirs.grade !== null ? ` ${theirs.grade}` : ''}
                                  </a>
                                ) : (
                                  'Not in course'
                                )}
                              </span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <ul className="cr-legend" aria-label="Key">
        {(Object.keys(CELL_LOOK) as CellKey[]).map((k) => (
          <li key={k} className={`cr-cell ${k}`}>
            <span aria-hidden="true">{CELL_LOOK[k][0]}</span> {CELL_LOOK[k][1]}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------------ Grades */

interface SendResult {
  what: string
  updated: number
  unchanged: number
  skipped: number
  errors: string[]
}

function GradesPanel({ data, onGo, posted }: { data: Data; onGo: (t: Sub) => void; posted: number }) {
  const cls = data.cls!
  const link = cls.classroom
  const assigned = cls.assignments ?? {}
  const live = !!backend.classroom && !!link && posted > 0
  const [mode, setMode] = useState<GradeMode>(() => loadGradeMode(cls.id))
  const { busy, error, run } = useAction()
  const [result, setResult] = useState<SendResult | null>(null)
  const [note, setNote] = useState('')

  // Posted lessons when linked; otherwise a preview of the assigned lessons out of 100.
  const lessons = LESSONS_IN_ORDER.filter((l) => (live ? link!.coursework[l.id] : assigned[l.id]))
  const maxOf = (id: string) => (live ? link!.coursework[id].points : 100)
  const companies = data.companies ?? []
  const students = [...(data.members ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  const grid = useMemo(() => {
    const out = new Map<string, number | null>()
    for (const l of lessons)
      for (const c of companies) {
        const lp = data.progress.get(c.id)?.lessons[l.id]
        if (!lp) continue
        for (const q of lp.quizBy) {
          const built = l.individual ? lp.soloApproved.includes(q.uid) : lp.buildApproved
          out.set(`${q.uid}/${l.id}`, gradePoints(mode, { quizPct: q.pct, excused: q.excused, passed: q.passed, built, bonus: lp.bonusApproved }, maxOf(l.id)))
        }
      }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, companies, data.progress, lessons.map((l) => `${l.id}:${maxOf(l.id)}`).join()])

  const send = (only?: Lesson) =>
    run(async () => {
      setResult(null)
      setNote('')
      const grades = lessons.filter((l) => !only || l.id === only.id).flatMap((l) => gradesFor(l.id, maxOf(l.id), companies, data.progress, !!l.individual, mode))
      if (!grades.length) {
        setNote('No grades to send yet. Students need a quiz attempt or an approved build on a lesson that has an assignment.')
        return
      }
      const r = await backend.classroom!.pushGrades(cls.id, grades)
      setResult({ what: only ? only.title : 'All lessons', ...r })
    })

  const pick = (m: GradeMode) => {
    setMode(m)
    saveGradeMode(cls.id, m)
  }
  const tone = (pts: number, max: number) => (pts >= max * 0.9 ? 'a' : pts >= max * 0.7 ? 'b' : 'c')

  return (
    <div className="stack">
      <div className="card">
        <div className="spread" style={{ alignItems: 'flex-start' }}>
          <div>
            <h3 style={{ margin: '0 0 8px' }}>📊 How to grade</h3>
            <div className="cr-modes" role="radiogroup" aria-label="Grade mode">
              {GRADE_MODES.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={`small${mode === m.id ? ' primary' : ''}`} onClick={() => pick(m.id)}>
                  {m.icon} {m.label}
                </button>
              ))}
            </div>
            <p className="small muted" style={{ margin: '8px 0 0' }}>
              {gradeRuleText(mode)}. Not started = blank.
            </p>
          </div>
          {live && (
            <div className="cr-send">
              <button className="gold" disabled={busy} onClick={() => void send()}>
                📤 Send draft grades
              </button>
              {link!.lastGradeSync && <span className="small muted">Last sent {timeAgo(link!.lastGradeSync)}</span>}
            </div>
          )}
        </div>
        {error && <div className="alert bad" style={{ margin: '14px 0 0' }}>{error}</div>}
        {note && <div className="alert" style={{ margin: '14px 0 0' }}>{note}</div>}
        {result && (
          <div className="alert good cr-result" role="status">
            <div>
              <strong>
                {result.what}: Sent {result.updated} draft grade{result.updated === 1 ? '' : 's'}
              </strong>
            </div>
            <div className="row" style={{ gap: 6, margin: '6px 0' }}>
              <span className="chip good">✅ {result.updated} updated</span>
              {result.unchanged > 0 && <span className="chip">➖ {result.unchanged} already up to date</span>}
              {result.skipped > 0 && <span className="chip warn">⏭ {result.skipped} skipped (not in the Classroom course)</span>}
              {result.errors.length > 0 && <span className="chip bad">⚠️ {plural(result.errors.length, 'error')}</span>}
            </div>
            {result.errors.length > 0 && (
              <ul className="cr-changes">
                {result.errors.slice(0, 5).map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <div className="small">
              👉 Grades are <strong>drafts</strong>. Open each assignment in Classroom, check, and click <strong>Return</strong>.
            </div>
          </div>
        )}
        {!live && (
          <div className="alert" style={{ margin: '14px 0 0' }}>
            {!backend.classroom ? (
              '👀 Preview only. Sending grades needs the Google Apps Script version.'
            ) : (
              <>
                👀 Preview out of 100.{' '}
                <button className="small" onClick={() => onGo('post')}>
                  {link ? 'Post assignments' : 'Link Classroom'}
                </button>{' '}
                to send grades.
              </>
            )}
          </div>
        )}
      </div>

      {!lessons.length ? (
        <div className="card center">
          <p style={{ fontSize: '2rem', margin: 0 }}>📅</p>
          <p>
            <strong>Nothing assigned yet.</strong>
          </p>
          <button className="primary" onClick={() => onGo('plan')}>
            Go to Plan
          </button>
        </div>
      ) : (
        <div className="card cr-track-card">
          <div className="cr-grid-wrap" tabIndex={0} role="region" aria-label="Gradebook">
            <table className="cr-grid cr-gradebook">
              <thead>
                <tr>
                  <th className="cr-name" scope="col">
                    Student
                  </th>
                  {lessons.map((l) => (
                    <th key={l.id} scope="col" style={{ ['--c' as string]: TRACK_INFO[l.track].color }}>
                      <span className="cr-col-title" title={l.title}>
                        <span aria-hidden="true">{l.icon}</span> {l.title}
                      </span>
                      <span className="cr-col-count">
                        <span>{maxOf(l.id)} pts</span>
                        {live && (
                          <button type="button" className="cr-send-one" disabled={busy} onClick={() => void send(l)} aria-label={`Send grades for ${l.title}`} title={`Send grades for ${l.title}`}>
                            📤
                          </button>
                        )}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="cr-avg">
                    <span className="cr-col-title">Average</span>
                    <span className="cr-col-count">
                      <span>of graded</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((m) => {
                  const got = lessons.map((l) => [grid.get(`${m.uid}/${l.id}`) ?? null, maxOf(l.id)] as const)
                  const graded = got.filter(([p]) => p !== null)
                  const avg = graded.length ? Math.round((graded.reduce((s, [p]) => s + p!, 0) / graded.reduce((s, [, mx]) => s + mx, 0)) * 100) : null
                  return (
                    <tr key={m.uid}>
                      <th className="cr-name" scope="row">
                        <span className="cr-student" translate="no">
                          {m.name}
                        </span>
                      </th>
                      {got.map(([p, mx], i) => (
                        <td key={lessons[i].id} className={`cr-grade ${p === null ? 'blank' : tone(p, mx)}`}>
                          {p === null ? <span aria-label="blank">·</span> : p}
                        </td>
                      ))}
                      <td className={`cr-grade cr-avg ${avg === null ? 'blank' : tone(avg, 100)}`}>{avg === null ? <span aria-label="blank">·</span> : `${avg}%`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
