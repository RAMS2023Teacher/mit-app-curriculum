// 🧪 Skill Check: the same short quiz before and after the unit. Never a grade.
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { backend } from '../data'
import { useAuth, useClassData } from '../data/hooks'
import { Loading, celebrate, useAction } from '../components/ui'
import { DONT_KNOW, type DiagQuestion } from '../curriculum/diagnostic'
import { questionsFor, scoreOf, shuffled, type Which } from '../lib/diag'
import type { ClassSettings, DiagRecord } from '../types'

const LETTERS = 'ABCDEF'

/** The student's own checks, or undefined while loading. */
export function useMyChecks(classId: string | undefined, on = true) {
  const [rec, setRec] = useState<DiagRecord | undefined>()
  useEffect(() => {
    if (!classId || !on || !backend.diag) return
    let live = true
    backend.diag.mine(classId).then((r) => live && setRec(r), () => live && setRec({ uid: '' }))
    return () => {
      live = false
    }
  }, [classId, on])
  return [rec, setRec] as const
}

/** A card on the student's home page when a check is open and not done yet. */
export function CheckBanner({ classId, settings }: { classId: string; settings: ClassSettings }) {
  const open = settings.diag
  const any = !!(open?.pre || open?.post)
  const [rec] = useMyChecks(classId, any)
  if (!any || !rec) return null
  const which: Which | null = open?.pre && !rec.pre ? 'pre' : open?.post && !rec.post ? 'post' : null
  if (!which) return null
  return (
    <Link to={`/class/${classId}/check/${which}`} className="card check-banner" id="check-banner">
      <span className="check-emoji">🧪</span>
      <span style={{ flex: 1 }}>
        <b>{which === 'pre' ? 'Skill Check: show what you know' : 'Skill Check: see how much you grew'}</b>
        <span className="small muted" style={{ display: 'block', fontWeight: 800 }}>
          {questionsFor(settings).length} quick questions. Not a grade. +40 XP
        </span>
      </span>
      <span className="btn go">Start ▶</span>
    </Link>
  )
}

export function CheckPage() {
  const { classId, which: w } = useParams()
  const which: Which = w === 'post' ? 'post' : 'pre'
  const data = useClassData(classId)
  const { user } = useAuth()
  const [rec, setRec] = useMyChecks(classId)
  const draftKey = `appventure-check-${classId}-${which}`
  const [picks, setPicks] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(draftKey) ?? '{}')
    } catch {
      return {}
    }
  })
  const [at, setAt] = useState(0)
  const [started, setStarted] = useState(false)
  const { busy, error, run } = useAction()

  const short = data.cls?.settings.unit
  const all = useMemo(() => questionsFor({ unit: short } as ClassSettings), [short])
  const questions = useMemo(() => shuffled(all, `${user?.uid}-${which}`), [user?.uid, which, all])
  const q = questions[Math.min(at, questions.length - 1)]
  const order = useMemo(() => shuffled(q.choices.map((_, i) => i), `${user?.uid}-${which}-${q.id}`), [user?.uid, which, q])

  if (data.loading || !rec) return <Loading />
  const home = `/class/${classId}`
  const done = rec[which]

  if (done) return <Result rec={rec} which={which} home={home} all={all} />
  if (data.isTeacher) return <div className="page">This is the student page. See the results in your class under 📈 Growth.</div>
  if (!data.cls?.settings.diag?.[which])
    return (
      <div className="page check-page">
        <div className="card center">
          <div className="check-emoji big">🔒</div>
          <h1>Not open yet</h1>
          <p className="muted">Your teacher will open the Skill Check.</p>
          <Link className="btn" to={home}>
            ← Back
          </Link>
        </div>
      </div>
    )

  if (!started && at === 0 && Object.keys(picks).length === 0)
    return (
      <div className="page check-page">
        <div className="card center">
          <div className="check-emoji big">🧪</div>
          <h1>Skill Check</h1>
          <p style={{ fontWeight: 800 }}>
            {which === 'pre' ? 'Show what you know before we start.' : 'Show how much you grew!'}
          </p>
          <div className="row" style={{ justifyContent: 'center', margin: '14px 0' }}>
            <span className="chip brand">{questions.length} questions</span>
            <span className="chip good">Not a grade</span>
            <span className="chip warn">+40 XP</span>
          </div>
          <p className="muted small">Work alone. No guessing: if you have not learned it yet, pick "I don't know yet".</p>
          <button className="go big" onClick={() => setStarted(true)}>
            Start ▶
          </button>
        </div>
      </div>
    )

  const pick = (choice: number) => {
    const next = { ...picks, [q.id]: choice }
    setPicks(next)
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(next))
    } catch {
      /* the draft is only a convenience */
    }
  }
  const answered = questions.filter((x) => picks[x.id] !== undefined).length
  const last = at >= questions.length - 1
  const send = () =>
    run(async () => {
      const saved = await backend.diag!.submit(classId!, which, picks)
      try {
        sessionStorage.removeItem(draftKey)
      } catch {
        /* nothing to clear */
      }
      celebrate()
      setRec(saved)
      window.dispatchEvent(new Event('appventure-check-done'))
    })

  return (
    <div className="page check-page">
      <div className="check-top">
        <b>🧪 Skill Check</b>
        <span className="muted small" style={{ fontWeight: 800 }}>
          {at + 1} of {questions.length}
        </span>
      </div>
      <div className="check-bar" role="progressbar" aria-valuenow={at + 1} aria-valuemin={1} aria-valuemax={questions.length}>
        <div style={{ width: `${((at + 1) / questions.length) * 100}%` }} />
      </div>
      <div className="card" key={q.id}>
        <span className="chip brand">{q.skill}</span>
        <h2 style={{ margin: '10px 0' }}>{q.q}</h2>
        {q.code && <pre className="check-code">{q.code}</pre>}
        <div id="check-options">
          {order.map((i, n) => (
            <button key={i} className={`quiz-opt ${picks[q.id] === i ? 'picked' : ''}`} onClick={() => pick(i)}>
              <span className="letter">{LETTERS[n]}</span>
              <span>{q.choices[i]}</span>
            </button>
          ))}
          <button className={`quiz-opt unsure ${picks[q.id] === DONT_KNOW ? 'picked' : ''}`} onClick={() => pick(DONT_KNOW)}>
            <span className="letter">?</span>
            <span>I don't know yet</span>
          </button>
        </div>
        {error && <div className="alert bad">{error}</div>}
        <div className="spread" style={{ marginTop: 14 }}>
          <button className="ghost" disabled={at === 0} onClick={() => setAt(at - 1)}>
            ← Back
          </button>
          {last ? (
            <button className="go big" disabled={busy || answered < questions.length} onClick={send}>
              {busy ? 'Sending…' : answered < questions.length ? `${questions.length - answered} left to answer` : 'Turn it in ✓'}
            </button>
          ) : (
            <button className="primary big" disabled={picks[q.id] === undefined} onClick={() => setAt(at + 1)}>
              Next →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Result({ rec, which, home, all }: { rec: DiagRecord; which: Which; home: string; all: DiagQuestion[] }) {
  const total = all.length
  const post = scoreOf(rec.post, all)
  const pre = scoreOf(rec.pre, all)
  const skills = [...new Set(all.map((q) => q.skill))].map((skill) => {
    const qs = all.filter((q) => q.skill === skill)
    return { skill, of: qs.length, pre: scoreOf(rec.pre, qs), post: scoreOf(rec.post, qs) }
  })
  return (
    <div className="page check-page">
      <div className="card center">
        <div className="check-emoji big">{which === 'pre' ? '✅' : '🚀'}</div>
        <h1>{which === 'pre' ? 'Done! Nice work.' : 'Look how far you came!'}</h1>
        {which === 'pre' ? (
          <p style={{ fontWeight: 800 }}>You will take this again at the end. Then you will see how much you grew.</p>
        ) : (
          <>
            <div className="row" style={{ justifyContent: 'center', gap: 28, margin: '10px 0' }}>
              {rec.pre && (
                <div className="stat">
                  <div className="n">
                    {pre}/{total}
                  </div>
                  <div className="l">Before</div>
                </div>
              )}
              <div className="stat">
                <div className="n" style={{ color: 'var(--go-edge)' }}>
                  {post}/{total}
                </div>
                <div className="l">Now</div>
              </div>
              {rec.pre && (
                <div className="stat">
                  <div className="n">
                    {post - pre >= 0 ? '+' : ''}
                    {post - pre}
                  </div>
                  <div className="l">Growth</div>
                </div>
              )}
            </div>
            <div className="check-skills">
              {skills.map((s) => (
                <div key={s.skill} className="check-skill">
                  <b>{s.skill}</b>
                  <span className={`chip ${s.post === s.of ? 'good' : s.post > s.pre ? 'brand' : 'warn'}`}>
                    {s.post === s.of ? '⭐ Got it' : s.post > s.pre ? '📈 Growing' : '🎯 Keep practicing'}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
        <div className="chip warn" style={{ margin: '12px 0' }}>
          +40 XP
        </div>
        <div>
          <Link className="btn primary big" to={home}>
            Back to HQ
          </Link>
        </div>
      </div>
    </div>
  )
}
