import { APPQUEST_DEFAULT_URL, cleanClassCode, cleanOrigin } from '../lib/builder'
import { ask } from '../components/confirm'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { backend } from '../data'
import type { useClassData } from '../data/hooks'
import { getLesson, LESSONS_IN_ORDER } from '../curriculum'
import { BRANCHES } from '../curriculum/tree'
import { Tree, TreeLegend } from '../components/Tree'
import { CompanyName, useAction } from '../components/ui'
import { ReviewQueue } from './ReviewQueue'
import { ClassroomTab } from './ClassroomTab'
import { GrowthTab } from './GrowthTab'
import { FeedbackTab } from './FeedbackTab'
import { setPreview } from '../data'
import { ArcadeControls } from '../components/ArcadeControls'
import { usePlayers } from '../game/hooks'
import { MANIFEST } from '../game/manifest'
import { levelOf } from '../game/rules.js'
import { Buddy } from '../components/Buddy'
import { backend as dataBackend } from '../data'

type Data = ReturnType<typeof useClassData>
type Tab = 'overview' | 'growth' | 'review' | 'companies' | 'students' | 'classroom' | 'feedback' | 'settings'

export function TeacherClass({ data }: { data: Data }) {
  const { cls, companies, members, submissions, progress } = data
  const c = cls!
  const [tab, setTab] = useState<Tab>('overview')
  const nav = useNavigate()
  const pending =
    (submissions ?? []).filter((s) => s.status === 'pending').length +
    (companies ?? []).reduce((n, c) => n + Object.values(c.plans ?? {}).filter((p) => !p.approved).length, 0)
  const noCompany = (members ?? []).filter((m) => !m.companyId)
  const cards = usePlayers(dataBackend.game ? c.id : undefined)
  const [gave, setGave] = useState('')
  const joinUrl = `${location.origin}${location.pathname}`

  return (
    <div className="page wide">
      <div className="spread">
        <div>
          <h1 style={{ marginBottom: 0 }}>{c.name}</h1>
          <div className="muted small">
            {members?.length ?? 0} students · {companies?.length ?? 0} companies
          </div>
        </div>
        <Link to={`/class/${c.id}/screen`} className="btn gold big">
          📺 Class Screen
        </Link>
        {dataBackend.pitch && (
          <Link to={`/class/${c.id}/pitch`} className="btn big">
            🦈 Pitch Day
          </Link>
        )}
        <button className="big" title="See the class the way a student does. Nothing is saved." onClick={() => setPreview(c)}>
          👀 Student view
        </button>
        <div className="card flat" style={{ padding: '10px 16px' }}>
          <div className="small muted">Students join at {joinUrl.replace(/^https?:\/\//, '')} with code</div>
          <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: '1.6rem', letterSpacing: '0.2em', fontWeight: 700 }}>{c.joinCode}</div>
        </div>
      </div>

      <div className="tabs" style={{ marginTop: 16 }}>
        {(
          [
            ['overview', '🌳 Overview'],
            ['review', '📥 Review'],
            ['companies', '🏢 Companies'],
            ['students', '🧑‍🎓 Students'],
            ['classroom', '📅 Assignments'],
            ...(dataBackend.diag ? ([['growth', '📈 Growth']] as [Tab, string][]) : []),
            ...(dataBackend.feedback ? ([['feedback', '🤔 Feedback']] as [Tab, string][]) : []),
            ['settings', '⚙️ Settings'],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            {label}
            {t === 'review' && pending > 0 && <span className="badge-count">{pending}</span>}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <UnitChoice cls={c} />
          {dataBackend.game && (
            <div className="card flat" style={{ marginBottom: 14 }}>
              <ArcadeControls classId={c.id} cls={c} compact />
            </div>
          )}
          {pending > 0 && (
            <div className="alert warn">
              📥 {pending} item{pending > 1 ? 's are' : ' is'} waiting for review.{' '}
              <button className="small" onClick={() => setTab('review')}>
                Review now
              </button>
            </div>
          )}
          {noCompany.length > 0 && (
            <div className="alert">
              👀 Not in a company yet: {noCompany.map((m) => m.name).join(', ')}
            </div>
          )}
          <p className="muted small">
            Every company's logo sits on the lesson they're working on. Green numbers show how many companies finished each lesson.
            Click a lesson to preview it.
          </p>
          <TreeLegend />
          <Tree companies={companies ?? []} progress={progress} showCounts settings={c.settings} onSelect={(id) => nav(`/class/${c.id}/lesson/${id}`)} />
        </>
      )}

      {tab === 'review' && <ReviewQueue classId={c.id} submissions={submissions ?? []} companies={companies ?? []} settings={c.settings} />}

      {tab === 'companies' && (
        <div className="card table-wrap">
          <table className="list">
            <thead>
              <tr>
                <th>Company</th>
                <th>Members</th>
                <th>Level</th>
                <th>XP</th>
                <th>Done</th>
                <th>Working on</th>
                <th>Path choices</th>
              </tr>
            </thead>
            <tbody>
              {(companies ?? []).map((co) => {
                const p = progress.get(co.id)!
                const pos = p.position.startsWith('fork:') ? `🔀 ${BRANCHES[p.position.slice(5)].label}` : getLesson(p.position)?.title
                return (
                  <tr key={co.id}>
                    <td>
                      <CompanyName company={co} sub={co.tagline} />
                    </td>
                    <td className="small">{Object.values(co.memberNames).join(', ')}</td>
                    <td className="small">
                      {p.level.icon} {p.level.name}
                    </td>
                    <td className="xp-num">{p.xp}</td>
                    <td>
                      {p.completedCount}/{p.requiredCount}
                    </td>
                    <td className="small">{pos}</td>
                    <td className="small">
                      {Object.keys(co.choices).length === 0 && <span className="muted">none yet</span>}
                      {Object.entries(co.choices).map(([b, l]) => (
                        <ResetChoice key={b} classId={c.id} companyId={co.id} branchId={b} lessonId={l} />
                      ))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {companies?.length === 0 && <p className="muted center">No companies yet. Students create them after joining.</p>}
        </div>
      )}

      {tab === 'students' && (
        <div className="card table-wrap">
          {gave && <div className="alert good">{gave}</div>}
          <table className="list">
            <thead>
              <tr>
                <th>Student</th>
                <th>Company</th>
                <th>Quizzes taken</th>
                {dataBackend.game && <th>Their XP</th>}
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(members ?? []).map((m) => {
                const co = companies?.find((x) => x.id === m.companyId)
                const quizzes = co ? Object.values(co.quizzes).filter((byUser) => byUser[m.uid] && !byUser[m.uid].excused).length : 0
                return (
                  <tr key={m.uid}>
                    <td>
                      {m.name}
                      {m.email && <div className="small muted">{m.email}</div>}
                    </td>
                    <td>{co ? <CompanyName company={co} size={24} /> : <span className="muted">none</span>}</td>
                    <td>{quizzes}</td>
                    {dataBackend.game &&
                      (() => {
                        const pc = cards?.find((x) => x.uid === m.uid)
                        return (
                          <td>
                            <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                              <Buddy avatar={pc?.avatar} size={34} />
                              <span className="small">
                                <span className="xp-num">{pc?.xp ?? 0} XP</span> · Lv {levelOf(pc?.xp ?? 0, MANIFEST).n}
                              </span>
                            </div>
                          </td>
                        )
                      })()}
                    <td style={{ textAlign: 'right' }}>
                      {dataBackend.setSimple && (
                        <button
                          className={`small ${m.simple ? 'primary' : ''}`}
                          aria-pressed={!!m.simple}
                          title="Bigger words, one instruction per step, fewer quiz choices. Classmates cannot see this."
                          onClick={() => void dataBackend.setSimple!(c.id, m.uid, !m.simple)}
                        >
                          {m.simple ? '✓ Simple mode' : 'Simple mode'}
                        </button>
                      )}{' '}
                      {dataBackend.game && (
                        <button
                          className="small"
                          title="Give the Teacher's Pick badge (+25 XP)"
                          onClick={() =>
                            void dataBackend.game!.giveBadge(c.id, m.uid).then((r) => setGave(r.given ? `🍎 ${m.name} got the Teacher's Pick badge.` : `${m.name} already has the Teacher's Pick badge.`))
                          }
                        >
                          🍎 Teacher's Pick
                        </button>
                      )}{' '}
                      {co && (
                        <button className="small" onClick={() => void ask(`Remove ${m.name} from ${co.name}?`).then((ok) => { if (ok) void backend.leaveCompany(c.id, co.id, m.uid) })}>
                          Remove from company
                        </button>
                      )}{' '}
                      <button className="small danger" onClick={() => void ask(`Remove ${m.name} from the class?`).then((ok) => { if (ok) void backend.removeMember(c.id, m.uid) })}>
                        Remove from class
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {members?.length === 0 && <p className="muted center">No students yet. Share the join code {c.joinCode}.</p>}
        </div>
      )}

      {tab === 'classroom' && <ClassroomTab data={data} />}
      {tab === 'growth' && <GrowthTab data={data} />}
      {tab === 'feedback' && <FeedbackTab classId={c.id} members={members ?? []} />}
      {tab === 'settings' && <Settings data={data} />}
    </div>
  )
}

/** Classes made before the 10-class unit keep the full course until the teacher picks. */
function UnitChoice({ cls }: { cls: NonNullable<Data['cls']> }) {
  const { busy, run } = useAction()
  if (cls.settings.unit) return null
  const pick = (unit: 'ten' | 'full') => void run(() => backend.updateClass(cls.id, { settings: { ...cls.settings, unit } }))
  return (
    <div className="alert warn">
      🗓 New: a <Link to={`/class/${cls.id}/unit`}>10-class unit</Link>. This class still follows the full course, about 40 classes. Nobody loses work or XP if you switch.
      <div className="row" style={{ marginTop: 8 }}>
        <button className="small go" disabled={busy} onClick={() => pick('ten')}>
          Switch to 10 classes
        </button>
        <button className="small" disabled={busy} onClick={() => pick('full')}>
          Keep the full course
        </button>
      </div>
    </div>
  )
}

function ResetChoice({ classId, companyId, branchId, lessonId }: { classId: string; companyId: string; branchId: string; lessonId: string }) {
  return (
    <div className="row" style={{ gap: 4 }}>
      <span>{getLesson(lessonId)?.title}</span>
      <button
        className="small ghost"
        title="Let this company choose again"
        onClick={() => void ask('Reset this choice so the company can pick a different path?').then((ok) => { if (ok) void backend.chooseBranch(classId, companyId, branchId, null) })}
      >
        ↺
      </button>
    </div>
  )
}

function Settings({ data }: { data: Data }) {
  const c = data.cls!
  const [name, setName] = useState(c.name)
  const [size, setSize] = useState(c.settings.maxCompanySize)
  const [pass, setPass] = useState(c.settings.quizPassPercent)
  const [unit, setUnit] = useState<'ten' | 'full'>(c.settings.unit ?? 'full')
  const [kind, setKind] = useState<'appinventor' | 'appquest'>(c.settings.builder?.kind ?? 'appinventor')
  const [aqUrl, setAqUrl] = useState(c.settings.builder?.url || APPQUEST_DEFAULT_URL)
  const [aqCode, setAqCode] = useState(c.settings.builder?.classCode ?? '')
  const aqOk = kind !== 'appquest' || !!cleanOrigin(aqUrl)
  const { busy, error, run } = useAction()
  const [saved, setSaved] = useState(false)
  const nav = useNavigate()
  return (
    <div className="grid cols-2">
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault()
          const ok = await run(() => backend.updateClass(c.id, { name, settings: { ...c.settings, maxCompanySize: size, quizPassPercent: pass, unit, builder: kind === 'appquest' ? { kind, url: cleanOrigin(aqUrl), classCode: cleanClassCode(aqCode) } : { kind } } }))
          if (ok) setSaved(true)
        }}
      >
        <h3>Class settings</h3>
        <label className="field">
          <span>Class name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Max people per company</span>
          <input type="number" min={1} max={6} value={size} onChange={(e) => setSize(+e.target.value)} />
        </label>
        <label className="field">
          <span>Quiz passing score (%)</span>
          <input type="number" min={0} max={100} step={5} value={pass} onChange={(e) => setPass(+e.target.value)} />
        </label>
        <fieldset className="field" style={{ border: 0, padding: 0 }}>
          <legend style={{ fontWeight: 800, marginBottom: 6 }}>How long is the unit?</legend>
          <label className="row" style={{ gap: 8, marginBottom: 4 }}>
            <input type="radio" name="unit" checked={unit === 'ten'} onChange={() => setUnit('ten')} /> 10 classes (<Link to={`/class/${c.id}/unit`}>see the plan</Link>)
          </label>
          <label className="row" style={{ gap: 8 }}>
            <input type="radio" name="unit" checked={unit === 'full'} onChange={() => setUnit('full')} /> Full course, about 40 classes
          </label>
        </fieldset>
        <fieldset className="field" style={{ border: 0, padding: 0 }}>
          <legend style={{ fontWeight: 800, marginBottom: 6 }}>Where students build their apps</legend>
          <label className="row" style={{ gap: 8, marginBottom: 4 }}>
            <input type="radio" name="builder" checked={kind === 'appinventor'} onChange={() => setKind('appinventor')} /> MIT App Inventor
          </label>
          <label className="row" style={{ gap: 8 }}>
            <input type="radio" name="builder" checked={kind === 'appquest'} onChange={() => setKind('appquest')} /> AppQuest (your own site)
          </label>
        </fieldset>
        {kind === 'appquest' && (
          <>
            <label className="field">
              <span>AppQuest address</span>
              <input value={aqUrl} onChange={(e) => setAqUrl(e.target.value)} placeholder={APPQUEST_DEFAULT_URL} inputMode="url" />
              {!aqOk && <span className="small error">Type an address that starts with https://</span>}
            </label>
            <label className="field">
              <span>AppQuest class code (students see it; never put PINs here)</span>
              <input value={aqCode} onChange={(e) => setAqCode(cleanClassCode(e.target.value))} maxLength={12} style={{ fontFamily: 'ui-monospace, monospace', letterSpacing: '0.1em' }} />
            </label>
            <p className="small muted">
              Every "Open App Inventor" button becomes "Open AppQuest" and fills in the class code. Students turn in their AppQuest share link, and you can view the project right in the Review tab.
            </p>
          </>
        )}
        <button className="primary" disabled={busy || !aqOk}>
          Save
        </button>
        {saved && <span className="small muted"> Saved ✓</span>}
        {error && <p className="error">{error}</p>}
      </form>
      <div className="card">
        <h3>How XP works</h3>
        <ul className="small">
          <li>Each lesson has a quiz (auto-graded) and a build (you review it).</li>
          <li>A lesson is complete when the quiz is passed AND the build is approved.</li>
          <li>Approving a build awards its build XP. Tick "bonus" to award challenge XP too.</li>
          <li>The .aia checker helps you review but never approves anything on its own.</li>
        </ul>
        <p className="small">
          <Link to="/lessons">Browse all lessons and teacher notes →</Link>
        </p>
        <h3 style={{ marginTop: 20 }}>Danger zone</h3>
        <button
          className="danger"
          onClick={async () => {
            if (await ask(`Delete "${c.name}"? Students will lose access to it.`, 'Delete class')) {
              await backend.deleteClass(c.id)
              nav('/teacher')
            }
          }}
        >
          Delete class
        </button>
      </div>
      <div style={{ gridColumn: '1 / -1' }}>
        <LessonPoints data={data} />
      </div>
    </div>
  )
}

type Xp = { quiz: number; build: number; bonus: number }

/** Teacher-adjustable XP for each lesson in this class. */
function LessonPoints({ data }: { data: Data }) {
  const c = data.cls!
  const [xp, setXp] = useState<Record<string, Xp>>(() => ({ ...(c.settings.xp ?? {}) }))
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction()
  const valueOf = (id: string, def: Xp) => xp[id] ?? def
  const set = (id: string, def: Xp, k: keyof Xp, v: string) => {
    const n = Math.max(0, Math.min(1000, Math.round(Number(v) || 0)))
    setXp({ ...xp, [id]: { ...valueOf(id, def), [k]: n } })
    setSaved(false)
  }
  const reset = (id: string) => {
    const next = { ...xp }
    delete next[id]
    setXp(next)
    setSaved(false)
  }
  const changed = (id: string, def: Xp) => !!xp[id] && (xp[id].quiz !== def.quiz || xp[id].build !== def.build || xp[id].bonus !== def.bonus)
  return (
    <div className="card">
      <div className="spread">
        <h3 style={{ margin: 0 }}>⭐ Lesson points (XP)</h3>
        <div className="row">
          <button className="small ghost" onClick={() => (setXp({}), setSaved(false))}>
            Reset all to defaults
          </button>
          <button
            className="go"
            disabled={busy}
            onClick={async () => {
              // Keep only lessons that differ from their defaults.
              const keep: Record<string, Xp> = {}
              for (const l of LESSONS_IN_ORDER) if (changed(l.id, l.xp)) keep[l.id] = xp[l.id]
              if (await run(() => backend.updateClass(c.id, { settings: { ...c.settings, xp: keep } }))) setSaved(true)
            }}
          >
            Save points
          </button>
          {saved && <span className="small muted">Saved ✓</span>}
        </div>
      </div>
      <p className="small muted">
        XP students earn for each part of a lesson in this class. Changes update everyone's XP, levels, the tree and the leaderboard right away. Grades sent to
        Google Classroom don't use XP; they use the points you set on each assignment.
      </p>
      {error && <p className="error">{error}</p>}
      <div className="table-wrap">
        <table className="list">
          <thead>
            <tr>
              <th>Lesson</th>
              <th>Quiz</th>
              <th>Build</th>
              <th>Bonus</th>
              <th>Total</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {LESSONS_IN_ORDER.map((l) => {
              const v = valueOf(l.id, l.xp)
              const isChanged = changed(l.id, l.xp)
              return (
                <tr key={l.id} style={isChanged ? { background: 'var(--warn-soft)' } : undefined}>
                  <td>
                    {l.icon} <strong>{l.title}</strong>
                  </td>
                  {(['quiz', 'build', 'bonus'] as const).map((k) => (
                    <td key={k}>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        step={10}
                        value={v[k]}
                        onChange={(e) => set(l.id, l.xp, k, e.target.value)}
                        style={{ width: 84 }}
                        aria-label={`${l.title} ${k} XP`}
                        title={`Default: ${l.xp[k]}`}
                      />
                    </td>
                  ))}
                  <td className="xp-num">{v.quiz + v.build}</td>
                  <td>
                    {isChanged && (
                      <button className="small ghost" onClick={() => reset(l.id)} title={`Back to ${l.xp.quiz} / ${l.xp.build} / ${l.xp.bonus}`}>
                        ↺ default
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ marginBottom: 0 }}>
        Levels start at 150, 400, 800, 1300, 2000 and 2700 XP. If you raise or lower points a lot, students reach levels faster or slower.
      </p>
    </div>
  )
}
