import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { backend } from '../data'
import { useAuth, useClassData } from '../data/hooks'
import type { AiaReport, ClassRoom, ClassSettings, Company, Lesson, Submission } from '../types'
import { assignmentFor } from './ClassroomTab'
import { getLesson, TRACK_INFO } from '../curriculum'
import { BRANCHES, nodeById } from '../curriculum/tree'
import { analyzeAia, runChecks } from '../lib/aia'
import { STATUS_LABEL, type LessonProgress } from '../lib/progress'
import { Md } from '../components/Md'
import { AiaReportView } from '../components/AiaReportView'
import { CompanyName, Loading, celebrate, timeAgo, useAction } from '../components/ui'
import { builderFor, shareLink, type Builder } from '../lib/builder'
import { ask } from '../components/confirm'
import { DevicesBox, IdeasAndPlan, RemixView, StepView } from '../components/LessonParts'
import { SpeakButton } from '../components/Speak'
import { withXp } from '../lib/xp'
import { LockedButton } from '../components/LockedButton'
import { HelpBox } from '../components/HelpBox'
import { usePlayer } from '../game/hooks'
import { sfx, showGain } from '../lib/fx'
import { alignmentFor, DISCUSS } from '../curriculum/alignment'
import { getStandard } from '../curriculum/standards'
import { fitLesson, inUnit, requiredSteps } from '../curriculum/unit'
import { warmupFor } from '../lib/materials'
import { wordsFor } from '../lib/words'
import { WordsContext } from '../components/Words'
import { QuickQuestion } from '../components/QuickQuestion'
import { VideoCard, VideoEditor } from '../components/VideoCard'
import { ConfusingButton, RatingBox } from '../components/Feedback'
import { RubricView } from '../components/Rubric'
import type { LessonFeedback } from '../game/types'

type Stage = 'brief' | 'build' | 'quiz' | 'submit'


function useStepsDone(key: string) {
  const [done, setDone] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]')
    } catch {
      return []
    }
  })
  const mark = (i: number) => {
    if (done.includes(i)) return
    const next = [...done, i]
    setDone(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  return { done, mark }
}

export function LessonPage() {
  const { classId, lessonId } = useParams()
  const lesson = getLesson(lessonId ?? '')
  if (!lesson) return <div className="page">Lesson not found.</div>
  return <LessonView key={lesson.id} lesson={lesson} classId={classId} />
}

function LessonView({ lesson: rawLesson, classId }: { lesson: Lesson; classId?: string }) {
  const data = useClassData(classId)
  // This class's XP values for the lesson (the teacher can change them in Settings).
  const settings = data.cls?.settings
  const lesson = useMemo(() => fitLesson(withXp(rawLesson, settings), settings), [rawLesson, settings])
  const need = requiredSteps(lesson, settings)
  const words = useMemo(() => wordsFor(rawLesson), [rawLesson])
  const warm = warmupFor(lesson)
  const builder = builderFor(data.cls?.settings)
  const { user } = useAuth()
  const steps = useStepsDone(`appventure-steps-${user?.uid ?? 'anon'}-${lesson.id}`)
  const company = classId ? data.myCompany : null
  const progress = company ? data.progress.get(company.id)?.lessons[lesson.id] : undefined
  const [stage, setStage] = useState<Stage | null>(null)
  const [stepAt, setStepAt] = useState(0)
  // Personal XP: only for a student working in their own class.
  const player = usePlayer(company ? classId : undefined)
  const game = company && classId ? backend.game : undefined
  const earn = (ev: { t: 'start'; lesson: string } | { t: 'step'; lesson: string; i: number }) => {
    if (!game || !canAct) return
    game.earn(classId!, [ev]).then(showGain, () => undefined)
  }
  // Steps count as done if this browser ticked them OR the server already paid for them (another device).
  const paidSteps = Object.keys(player?.awards ?? {})
    .filter((k) => k.startsWith(`step:${rawLesson.id}:`))
    .map((k) => Number(k.split(':')[2]))
  const stepsDone = [...new Set([...steps.done, ...paidSteps])]
  if (classId && data.loading) return <Loading />

  const isTeacher = classId ? data.isTeacher : user?.role === 'teacher'
  const node = nodeById(lesson.id)
  const color = TRACK_INFO[lesson.track].color
  const status = progress?.status
  const branch = node?.branchId ? BRANCHES[node.branchId] : null
  const needsChoice = !!(company && branch && !company.choices[branch.id] && status !== 'locked')
  const canAct = !!company && !!progress && !['locked', 'not-taken'].includes(progress.status) && !needsChoice
  const prereqTitles = node?.prereqs.map((p) => getLesson(p)?.title).filter(Boolean) ?? []
  const totalXp = lesson.xp.quiz + lesson.xp.build
  const myQuiz = progress?.quizBy.find((m) => m.uid === user?.uid)
  // Simple mode is set by the teacher for one student: one instruction at a time and fewer choices.
  const simple = !!data.myMember?.simple
  const fb = player?.fb?.[lesson.id]
  const feedbackIn = company && canAct && backend.feedback ? classId : undefined
  const starter = data.cls?.settings.starters?.[lesson.id]

  const current: Stage =
    stage ?? (myQuiz?.passed ? 'submit' : stepsDone.length > 0 ? 'build' : 'brief')
  const stageDone: Record<Stage, boolean> = {
    brief: stepsDone.length > 0 || !!myQuiz?.passed,
    build: need.every((i) => stepsDone.includes(i)),
    quiz: !!myQuiz?.passed,
    submit: !!progress?.buildApproved,
  }
  const go = (s: Stage) => {
    setStage(s)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className={`page wide ${simple ? 'simple-mode' : ''}`}>
      <div className="lesson-hero" style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${color} 85%, #fff), ${color} 55%, color-mix(in srgb, ${color} 70%, #000))` }}>
        <div className="row" style={{ flexWrap: 'nowrap', gap: 16 }}>
          <div className="big-icon">{lesson.icon}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 className="sky-title" style={{ margin: 0 }}>
              {lesson.title}
            </h1>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', opacity: 0.95 }}>{lesson.subtitle}</div>
            <div className="row small" style={{ marginTop: 8, gap: 6 }}>
              <span className="chip">⭐ {totalXp} XP</span>
              <span className="chip">{TRACK_INFO[lesson.track].label}</span>
              {node?.optional ? <span className="chip">Side quest</span> : !inUnit(lesson.id, settings) && <span className="chip">After Pitch Day</span>}
              {status && <span className="chip">{STATUS_LABEL[status]}</span>}
            </div>
          </div>
        </div>
      </div>

      {company && status === 'locked' && (
        <div className="alert" style={{ marginTop: 18 }}>
          🔒 Locked. Finish {prereqTitles.join(node?.prereqMode === 'any' ? ' or ' : ' and ')} first. You can peek ahead!
        </div>
      )}
      {company && status === 'not-taken' && (
        <div className="alert" style={{ marginTop: 18 }}>
          🛤 Your company picked a different path here. Just looking!
        </div>
      )}
      {needsChoice && branch && company && <ChoosePath classId={classId!} company={company} lesson={lesson} branch={branch} />}
      {!classId && !isTeacher && (
        <div className="alert" style={{ marginTop: 18 }}>
          👀 Preview. <Link to="/">Join a class</Link> to earn XP.
        </div>
      )}

      <StagePath current={current} done={stageDone} onPick={go} />

      <div className="lesson-layout">
        <div className="stack">
          {current === 'brief' && (
            <>
              <VideoCard url={settings?.videos?.[lesson.id]} />
              {warm && <QuickQuestion title="🔥 Warm-up" note={`From ${warm.from.title}. Not graded.`} q={warm.q} />}
              <Brief
                lesson={lesson}
                simple={simple}
                onStart={() => {
                  earn({ t: 'start', lesson: lesson.id })
                  go('build')
                }}
              />
              {lesson.devices && lesson.devices.length > 0 && <DevicesBox devices={lesson.devices} />}
              {lesson.ideas && lesson.ideas.length > 0 && <IdeasAndPlan lesson={lesson} company={company ?? null} classId={classId} />}
            </>
          )}
          {current === 'build' && (
            <WordsContext.Provider value={words}>
            <StepPlayer
              lesson={lesson}
              need={need}
              simple={simple}
              feedbackIn={feedbackIn}
              fb={fb}
              done={stepsDone}
              onDone={(i) => {
                steps.mark(i)
                earn({ t: 'step', lesson: lesson.id, i })
              }}
              onFinish={() => go('quiz')}
              onStep={setStepAt}
            />
            </WordsContext.Provider>
          )}
          {current === 'quiz' && (
            <Quiz
              lesson={lesson}
              simple={simple}
              feedbackIn={feedbackIn}
              fb={fb}
              disabled={!!company && !canAct}
              practice={!company}
              passPercent={data.cls?.settings.quizPassPercent ?? 70}
              best={myQuiz?.pct ?? null}
              onNext={() => go('submit')}
              onDone={
                company && canAct
                  ? async (score, total, answers) => {
                      // The server marks the quiz itself from `answers` and pays personal XP.
                      const r = await backend.recordQuiz(classId!, company.id, lesson.id, user!.uid, { score, total, by: user!.uid, byName: user!.name, at: Date.now(), answers })
                      showGain(r)
                    }
                  : undefined
              }
            />
          )}
          {current === 'submit' && (
            <>
              {lesson.apply && <QuickQuestion title="🌍 Use it somewhere else" note="Not graded. Talk about it with your partner." q={lesson.apply} />}
              {DISCUSS[lesson.id] && !simple && (
                <div className="card" style={{ background: 'linear-gradient(180deg, #eef4ff, #dfe9ff)' }}>
                  <h3 style={{ marginBottom: 6 }}>💬 Talk it over with your partner</h3>
                  <p className="mission-text" style={{ margin: 0 }}>
                    {DISCUSS[lesson.id]}
                  </p>
                </div>
              )}
              {!simple && <BonusQuest lesson={lesson} />}
              {company && progress ? (
                <SubmitBuild
                  classId={classId!}
                  company={company}
                  lesson={lesson}
                  progress={progress}
                  disabled={!canAct}
                  builder={builder}
                  me={user!.uid}
                  submissions={(data.submissions ?? []).filter((s) => s.lessonId === lesson.id && (!lesson.individual || s.submittedBy === user?.uid))}
                />
              ) : (
                <div className="card center muted">Students upload their App Inventor project here.</div>
              )}
              {feedbackIn && myQuiz?.passed && <RatingBox classId={feedbackIn} lesson={lesson} fb={fb} />}
            </>
          )}
        </div>

        <aside className="side-sticky stack">
          <a className="btn go big" href={builder.openUrl} target="_blank" rel="noreferrer" style={{ width: '100%', justifyContent: 'center' }}>
            🧰 Open {builder.name}
          </a>
          {builder.kind === 'appquest' && builder.classCode && (
            <div className="small muted center" style={{ marginTop: -6, fontWeight: 800 }}>
              Class code: <span translate="no">{builder.classCode}</span> · your teacher gives you a username and PIN
            </div>
          )}
          {company && classId && (
            <HelpBox
              classId={classId}
              where={
                current === 'build'
                  ? {
                      lesson: lesson.id,
                      stage: 'build',
                      step: stepAt,
                      label: `${lesson.title} · ${stepAt < lesson.steps.length ? `Step ${stepAt + 1}: ${lesson.steps[stepAt].title}` : `Remix: ${lesson.remix?.title ?? ''}`}`,
                    }
                  : { lesson: lesson.id, stage: current, label: `${lesson.title} · ${{ brief: 'Mission', quiz: 'Quiz', submit: 'Ship it', build: 'Build' }[current]}` }
              }
            />
          )}
          {starter && (
            <a className="btn" href={starter} target="_blank" rel="noreferrer" style={{ width: '100%', justifyContent: 'center' }}>
              📦 Starter project
            </a>
          )}
          {company && progress && <Rewards lesson={lesson} progress={progress} me={user?.uid} />}
          <p className="center small" style={{ margin: 0 }}>
            <Link to="/phone">📱 Phone won't connect?</Link>
          </p>
          {isTeacher && (
            <Link className="btn" to={`${classId ? `/class/${classId}` : ''}/materials/${lesson.id}`} style={{ width: '100%', justifyContent: 'center' }}>
              🖥 Slides, worksheet, key, checklist
            </Link>
          )}
          {isTeacher && <TeacherPanel lesson={lesson} />}
          {isTeacher && <StandardsPanel lessonId={lesson.id} />}
          {isTeacher && classId && data.cls?.classroom && backend.classroom && <ClassroomAssign classId={classId} lesson={lesson} cls={data.cls} />}
          {isTeacher && classId && data.cls && <StarterEditor classId={classId} lessonId={lesson.id} settings={data.cls.settings} />}
          {isTeacher && classId && data.cls && <VideoEditor classId={classId} lessonId={lesson.id} settings={data.cls.settings} />}
          {isTeacher && classId && <CompaniesHere data={data} lessonId={lesson.id} classId={classId} />}
        </aside>
      </div>
    </div>
  )
}

function StagePath({ current, done, onPick }: { current: Stage; done: Record<Stage, boolean>; onPick: (s: Stage) => void }) {
  const stages: { id: Stage; icon: string; label: string }[] = [
    { id: 'brief', icon: '🗺️', label: 'Mission' },
    { id: 'build', icon: '🛠️', label: 'Build' },
    { id: 'quiz', icon: '🧠', label: 'Quiz' },
    { id: 'submit', icon: '🚀', label: 'Ship it' },
  ]
  return (
    <nav className="stages" aria-label="Lesson stages">
      {stages.map((s, i) => (
        <div key={s.id} style={{ display: 'contents' }}>
          {i > 0 && <div className={`stage-line ${done[stages[i - 1].id] ? 'done' : ''}`} />}
          <button className={`stage ${current === s.id ? 'on' : ''} ${done[s.id] ? 'done' : ''}`} onClick={() => onPick(s.id)} aria-current={current === s.id ? 'step' : undefined}>
            <span className="dot">{done[s.id] && current !== s.id ? '✔' : s.icon}</span>
            {s.label}
          </button>
        </div>
      ))}
    </nav>
  )
}

function Brief({ lesson, simple, onStart }: { lesson: Lesson; simple?: boolean; onStart: () => void }) {
  const [flipped, setFlipped] = useState<string[]>([])
  return (
    <>
      <div className="card">
        <div className="small muted" style={{ fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Today you build
        </div>
        <div className="spread" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <h2 style={{ fontSize: '2rem', marginBottom: 6 }}>{lesson.project.name}</h2>
          <SpeakButton text={`${lesson.project.name}. ${lesson.mission ?? lesson.project.description} ${lesson.bigQuestion ?? ''}`} />
        </div>
        <p className="mission-text">{lesson.mission ?? lesson.project.description}</p>
        {lesson.bigQuestion && (
          <div className="big-q">
            <span aria-hidden="true">❓</span> {lesson.bigQuestion}
          </div>
        )}
        <div className="row" style={{ gap: 8, marginBottom: 16 }}>
          {lesson.concepts.map((c) => (
            <span key={c} className="chip brand" style={{ fontSize: '0.9rem' }}>
              🔓 {c}
            </span>
          ))}
        </div>
        <button className="go big" onClick={onStart} data-nudge="Press Start building">
          Start building ▶
        </button>
      </div>

      {lesson.talk && !simple && (
        <div className="card talk-card">
          <h3>🗣️ Talk with your partner</h3>
          <p style={{ margin: 0 }}>{lesson.talk}</p>
        </div>
      )}

      {lesson.vocab.length > 0 && (
        <div className="card">
          <h3>🃏 Word cards</h3>
          <p className="small muted">Tap a card to flip it.</p>
          <div className="grid cols-4" style={{ gap: 12 }}>
            {lesson.vocab.map((v) => {
              const on = flipped.includes(v.term)
              return (
                <button
                  key={v.term}
                  className={`flip ${on ? 'flipped' : ''}`}
                  onClick={() => setFlipped(on ? flipped.filter((t) => t !== v.term) : [...flipped, v.term])}
                  aria-label={on ? `${v.term}: ${v.def}` : `${v.term}. Tap to see what it means`}
                >
                  <span className="flip-inner">
                    <span className="flip-face flip-front">
                      <span>
                        {v.icon && <span className="flip-icon" aria-hidden="true">{v.icon}</span>}
                        {v.term}
                        <small>tap to flip</small>
                      </span>
                    </span>
                    <span className="flip-face flip-back">{v.def}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {!simple && <details className="card more">
        <summary>📖 Read the full mission story</summary>
        <div style={{ marginTop: 12 }}>
          <Md text={lesson.intro} />
          {lesson.project.description !== lesson.mission && <p>{lesson.project.description}</p>}
          <h3>You'll be able to…</h3>
          <ul>
            {lesson.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
      </details>}
    </>
  )
}

function StepPlayer({
  lesson,
  need,
  simple,
  feedbackIn,
  fb,
  done,
  onDone,
  onFinish,
  onStep,
}: {
  lesson: Lesson
  /** Steps this class has to do; the others are extras. */
  need: number[]
  simple?: boolean
  /** The class to send "Confusing?" flags to, when they can be sent. */
  feedbackIn?: string
  fb?: LessonFeedback
  done: number[]
  onDone: (i: number) => void
  onFinish: () => void
  onStep?: (i: number) => void
}) {
  const count = lesson.steps.length + (lesson.remix ? 1 : 0)
  const [i, setI] = useState(() => need.find((k) => !done.includes(k)) ?? 0)
  const extra = !need.includes(i)
  const isRemix = !!lesson.remix && i === lesson.steps.length
  // The next step the class has to do. Extras are opened from the step dots.
  const next = need.find((k) => k > i)
  const last = next === undefined
  const nextIsRemix = next === lesson.steps.length
  useEffect(() => onStep?.(i), [i]) // eslint-disable-line react-hooks/exhaustive-deps
  // Steps with a "Test now" box wait for the student to tick that they tested.
  const [tested, setTested] = useState<number[]>([])
  const ready = isRemix || !lesson.steps[i].check || done.includes(i) || tested.includes(i)
  return (
    <div className="card">
      <div className="spread" style={{ marginBottom: 14 }}>
        <div className="step-dots" aria-label="Steps">
          {Array.from({ length: count }, (_, k) => (
            <span key={k} style={{ display: 'contents' }}>
              {k > 0 && lesson.steps[k]?.day && <span className="day-sep" aria-hidden="true" title={`Day ${lesson.steps[k].day}`} />}
              <button
                className={`${k === i ? 'on' : ''} ${done.includes(k) && k !== i ? 'done' : ''} ${need.includes(k) ? '' : 'extra'}`}
                onClick={() => setI(k)}
                aria-label={`${k === lesson.steps.length ? 'Remix' : `Step ${k + 1}`}${need.includes(k) ? '' : ' (extra)'}`}
              >
                {done.includes(k) && k !== i ? '✔' : k === lesson.steps.length ? '🎛' : k + 1}
              </button>
            </span>
          ))}
        </div>
        <span className="small muted" style={{ fontWeight: 900 }}>
          {isRemix ? 'Remix' : `Step ${i + 1} of ${lesson.steps.length}`}
        </span>
      </div>
      <div key={i} className="pop">
        {extra && <div className="extra-note">⭐ Extra: do this one if you have time.</div>}
        {isRemix ? (
          <RemixView remix={lesson.remix!} />
        ) : (
          <StepView
            step={lesson.steps[i]}
            simple={simple}
            unit={need.length < count}
            tested={done.includes(i) || tested.includes(i)}
            onTested={(v) => {
              if (v) sfx.tick()
              setTested(v ? [...tested, i] : tested.filter((x) => x !== i))
            }}
          />
        )}
        {feedbackIn && <ConfusingButton classId={feedbackIn} lessonId={lesson.id} at={`step:${i}`} fb={fb} />}
      </div>
      <div className="spread" style={{ marginTop: 16 }}>
        <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>
          ◀ Back
        </button>
        <LockedButton
          className={last ? 'gold big' : 'go big'}
          ready={ready}
          missing='test your app, then tick "I tested it"'
          nudge={last ? 'Finished? Go to the quiz' : 'Done with this step? Go to the next one'}
          target={() => document.getElementById('tested-box')}
          onClick={() => {
            onDone(i)
            if (last) onFinish()
            else setI(next)
          }}
        >
          {last ? 'Done! Quiz time 🧠' : nextIsRemix ? 'Got it! Remix ▶' : 'Got it! Next ▶'}
        </LockedButton>
      </div>
    </div>
  )
}

function ChoosePath({ classId, company, lesson, branch }: { classId: string; company: Company; lesson: Lesson; branch: { id: string; label: string; description: string } }) {
  const { busy, run } = useAction()
  return (
    <div className="alert warn" style={{ marginTop: 18 }}>
      <div style={{ fontFamily: 'var(--display)', fontSize: '1.3rem' }}>🔀 {branch.label}: pick one!</div>
      <div className="row" style={{ marginTop: 10 }}>
        <button
          className="gold"
          disabled={busy}
          onClick={() =>
            void ask(`Pick "${lesson.title}" for ${company.name}? Decide with your partner. Only your teacher can undo it.`, 'Pick it!').then((ok) => {
              if (ok) void run(() => backend.chooseBranch(classId, company.id, branch.id, lesson.id))
            })
          }
        >
          ✅ Pick {lesson.title}
        </button>
        <Link to={`/class/${classId}/tree`} className="btn">
          🌳 Compare on the tree
        </Link>
      </div>
    </div>
  )
}

function Quiz({
  lesson,
  simple,
  feedbackIn,
  fb,
  disabled,
  practice,
  passPercent,
  best,
  onDone,
  onNext,
}: {
  lesson: Lesson
  /** Simple mode takes one wrong choice away. */
  simple?: boolean
  feedbackIn?: string
  fb?: LessonFeedback
  disabled: boolean
  practice: boolean
  passPercent: number
  best: number | null
  onDone?: (score: number, total: number, answers: number[]) => Promise<void>
  onNext: () => void
}) {
  const shuffle = () =>
    lesson.quiz.map((q) => {
      const order = q.options.map((_, i) => i).sort(() => Math.random() - 0.5)
      const drop = simple && order.length > 3 ? order.find((i) => i !== q.answer) : undefined
      return order.filter((i) => i !== drop)
    })
  const [order, setOrder] = useState(shuffle)
  const [q, setQ] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>(() => lesson.quiz.map(() => null))
  const [finished, setFinished] = useState(false)
  const { busy, error, run } = useAction()
  const total = lesson.quiz.length
  const score = lesson.quiz.reduce((s, qq, i) => s + (answers[i] === qq.answer ? 1 : 0), 0)
  const pct = Math.round((score / total) * 100)
  const passed = pct >= passPercent

  if (disabled)
    return (
      <div className="card center">
        <div style={{ fontSize: '3rem' }}>🔒</div>
        <h2>Quiz locked</h2>
        <p className="muted">It opens when your company reaches this lesson.</p>
      </div>
    )

  const restart = () => {
    setOrder(shuffle())
    setAnswers(lesson.quiz.map(() => null))
    setQ(0)
    setFinished(false)
  }

  if (finished) {
    const stars = pct === 100 ? 3 : passed ? 2 : pct >= 50 ? 1 : 0
    return (
      <div className="card center pop">
        <div className="stars" aria-label={`${stars} of 3 stars`}>
          {[0, 1, 2].map((k) => (
            <span key={k} className={k < stars ? '' : 'off'}>
              ⭐
            </span>
          ))}
        </div>
        <h2 style={{ fontSize: '2.2rem' }}>{passed ? (pct === 100 ? 'Perfect!' : 'You passed!') : 'So close!'}</h2>
        <p className="mission-text">
          {score} of {total} right
          {passed && !practice && (
            <>
              {' '}
              · <span className="xp-num">+{lesson.xp.quiz} XP</span>
            </>
          )}
        </p>
        {!passed && <p className="muted">You need {passPercent}% to pass. Try again, the answers get shuffled.</p>}
        <div className="row" style={{ justifyContent: 'center' }}>
          <button onClick={restart}>↺ Try again</button>
          {passed && (
            <button className="gold big" onClick={onNext} data-nudge="Next: ship your build">
              Ship your build 🚀
            </button>
          )}
        </div>
      </div>
    )
  }

  const item = lesson.quiz[q]
  const picked = answers[q]
  const answered = picked !== null
  return (
    <div className="card">
      <div className="spread" style={{ marginBottom: 10 }}>
        <div className="step-dots">
          {lesson.quiz.map((qq, k) => (
            <button
              key={k}
              disabled
              className={k === q ? 'on' : answers[k] === null ? '' : answers[k] === qq.answer ? 'done' : ''}
              style={answers[k] !== null && answers[k] !== qq.answer && k !== q ? { background: 'var(--bad)', color: '#fff', opacity: 1, filter: 'none' } : { opacity: 1, filter: 'none' }}
              aria-label={`Question ${k + 1}`}
            >
              {k + 1}
            </button>
          ))}
        </div>
        <span className="small muted" style={{ fontWeight: 900 }}>
          {practice ? 'Practice' : `Pass: ${passPercent}%`}
          {best !== null && ` · best ${best}%`}
        </span>
      </div>
      <div key={q} className="pop" id="quiz-options" data-nudge={answered ? undefined : 'Pick an answer'}>
        <div className="spread" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <h2 style={{ fontSize: '1.45rem' }}>{item.q}</h2>
          <SpeakButton text={`${item.q} ${order[q].map((j, pos) => `${String.fromCharCode(65 + pos)}: ${item.options[j]}.`).join(' ')}`} />
        </div>
        {order[q].map((j, pos) => {
          const cls = answered ? (j === item.answer ? 'right' : picked === j ? 'wrong' : '') : ''
          return (
            <button key={j} className={`quiz-opt ${cls}`} disabled={answered && cls === ''} style={answered && cls === '' ? { opacity: 0.5, filter: 'none' } : undefined} onClick={() => !answered && setAnswers(answers.map((a, k) => (k === q ? j : a)))}>
              <span className="letter">{answered && j === item.answer ? '✔' : answered && picked === j ? '✖' : String.fromCharCode(65 + pos)}</span>
              {item.options[j]}
            </button>
          )
        })}
      </div>
      {answered && (
        <div className={`alert ${picked === item.answer ? 'good' : 'bad'} pop`} style={{ marginTop: 12 }}>
          {picked === item.answer ? '🎉 Nice! ' : '💡 '}
          {item.explain}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
        <LockedButton
          className="go big"
          ready={answered}
          missing="pick an answer"
          nudge={q < total - 1 ? 'Go to the next question' : 'See your score'}
          target={() => document.getElementById('quiz-options')}
          disabled={busy}
          onClick={() => {
            if (q < total - 1) setQ(q + 1)
            else
              void run(async () => {
                await onDone?.(score, total, answers as number[])
                setFinished(true)
                if (passed) {
                  sfx.pass()
                  celebrate()
                }
              })
          }}
        >
          {q < total - 1 ? 'Next ▶' : 'See my score ⭐'}
        </LockedButton>
      </div>
      {feedbackIn && <ConfusingButton key={q} classId={feedbackIn} lessonId={lesson.id} at={`quiz:${q}`} fb={fb} />}
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function BonusQuest({ lesson }: { lesson: Lesson }) {
  return (
    <details className="card more" style={{ background: 'linear-gradient(180deg, #fff9df, #fff1b8)' }}>
      <summary>
        ⭐ Bonus quest: {lesson.challenge.title.replace(/^Bonus:\s*/, '')} <span className="xp-num">+{lesson.xp.bonus} XP</span>
      </summary>
      <div style={{ marginTop: 10 }}>
        <Md text={lesson.challenge.body} />
      </div>
    </details>
  )
}

function Rewards({ lesson, progress, me }: { lesson: Lesson; progress: LessonProgress; me?: string }) {
  const row = (ok: boolean, icon: string, label: string, xp: number) => (
    <div className="spread" style={{ padding: '6px 0', fontWeight: 800 }}>
      <span>
        {ok ? '✅' : icon} {label}
      </span>
      <span className={ok ? 'xp-num' : 'muted'}>+{xp}</span>
    </div>
  )
  return (
    <div className="card">
      <h3>🎁 Rewards</h3>
      {row(progress.quizPassed, '🧠', 'Whole team passes quiz', lesson.xp.quiz)}
      <div className="row" style={{ gap: 6, margin: '0 0 6px 26px' }}>
        {progress.quizBy.map((m) => (
          <span key={m.uid} className={`chip ${m.passed ? 'good' : ''}`} title={m.excused ? 'Excused by teacher' : m.pct !== null ? `Best: ${m.pct}%` : 'Not taken yet'}>
            {m.passed ? '✔' : '…'} {m.uid === me ? 'You' : m.name}
          </span>
        ))}
      </div>
      {row(progress.buildApproved, '🚀', lesson.individual ? 'Each solo build approved' : 'Build approved', lesson.xp.build)}
      {lesson.individual && (
        <div className="row" style={{ gap: 6, margin: '0 0 6px 26px' }}>
          {progress.quizBy.map((m) => (
            <span key={m.uid} className={`chip ${progress.soloApproved.includes(m.uid) ? 'good' : ''}`}>
              {progress.soloApproved.includes(m.uid) ? '✔' : '…'} {m.uid === me ? 'You' : m.name}
            </span>
          ))}
        </div>
      )}
      {row(progress.bonusApproved, '⭐', 'Bonus quest', lesson.xp.bonus)}
      <div className="spread" style={{ borderTop: '2px solid var(--line)', marginTop: 6, paddingTop: 8 }}>
        <strong>{STATUS_LABEL[progress.status]}</strong>
        <span className="xp-num">{progress.xp} XP</span>
      </div>
    </div>
  )
}

function SubmitBuild({
  classId,
  company,
  lesson,
  progress,
  submissions,
  disabled,
  builder,
  me,
}: {
  classId: string
  company: Company
  lesson: Lesson
  progress: LessonProgress
  submissions: Submission[]
  disabled: boolean
  builder: Builder
  me: string
}) {
  // Team capstones and Launch Day log what each partner did.
  const needsLog = !lesson.individual && (!!lesson.ideas?.length || lesson.track === 'launch')
  const [log, setLog] = useState<Record<string, string>>(() => Object.fromEntries(company.memberIds.map((u) => [u, ''])))
  const logOk = !needsLog || company.memberIds.every((u) => (log[u] ?? '').trim().length >= 10)
  const [report, setReport] = useState<AiaReport | null>(null)
  const [link, setLink] = useState('')
  const [notes, setNotes] = useState('')
  const [reflect, setReflect] = useState<string[]>([])
  const [bonus, setBonus] = useState(false)
  const [over, setOver] = useState(false)
  const [sent, setSent] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { busy, error, run, setError } = useAction()
  // With AppQuest, a pasted link only counts when it really is a share link from the class's site.
  const hasWork = !!report || (builder.kind === 'appquest' ? !!shareLink(link, builder) : !!link.trim())
  const pending = submissions.some((s) => s.status === 'pending')
  const mineApproved = lesson.individual ? progress.soloApproved.includes(me) : progress.buildApproved
  const allEarned = mineApproved && progress.bonusApproved

  const onFile = async (f: File | undefined) => {
    if (!f) return
    setError('')
    try {
      const base = await analyzeAia(f, f.name)
      setReport({ ...base, checks: runChecks(base, lesson.checks) })
    } catch (e) {
      setReport(null)
      setError(e instanceof Error ? e.message : 'Could not read that file.')
    }
  }

  return (
    <div className="card" id="submit">
      <h2>🚀 Ship your build</h2>
      {disabled ? (
        <p className="muted">Opens when your company reaches this lesson.</p>
      ) : allEarned ? (
        <div className="alert good">🏆 Maxed out! You earned every XP in this lesson.</div>
      ) : pending || sent ? (
        <div className="center" style={{ padding: '10px 0' }}>
          <div className="bob" style={{ fontSize: '3rem' }}>
            ⏳
          </div>
          <h3>Sent to your teacher!</h3>
          <p className="muted">You'll get XP when it's approved.</p>
        </div>
      ) : (
        <>
          {lesson.individual && <div className="alert">🧗 This one is just you. Upload your own project.</div>}
          {mineApproved && <div className="alert good">✅ Approved! Did the bonus quest? Send the new version.</div>}
          {builder.kind === 'appquest' && (
            <label className="field share-field" id="share-box">
              <span>🔗 Paste your AppQuest share link</span>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={`${builder.origin}/s/…`} type="url" inputMode="url" autoComplete="off" />
              {link.trim() !== '' &&
                (shareLink(link, builder) ? (
                  <span className="small" style={{ color: 'var(--good, #1a8f4c)', fontWeight: 800 }}>✓ That is an AppQuest share link</span>
                ) : (
                  <span className="small error">That is not a share link. In AppQuest, press Share and copy the link. It looks like {builder.origin}/s/…</span>
                ))}
              <span className="small muted">You can also add your exported .aia file below so it gets checked.</span>
            </label>
          )}
          <div
            className={`dropzone ${over ? 'over' : ''}`}
            data-nudge={report || link.trim() ? undefined : 'Add your .aia file here'}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => (e.preventDefault(), setOver(true))}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(false)
              void onFile(e.dataTransfer.files[0])
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
          >
            <span className="ic">📦</span>
            {report ? `${report.fileName} (tap to change)` : 'Drop your .aia file here, or tap to pick it'}
            <input ref={fileRef} type="file" accept=".aia" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
          </div>
          <details className="more small" style={{ marginTop: 8 }}>
            <summary>Where's my .aia file?</summary>
            <p style={{ margin: '6px 0 0' }}>
              In App Inventor: <strong>Projects → Export selected project (.aia) to my computer</strong>. It lands in your Downloads folder.
            </p>
          </details>
          {report && (
            <div className="card soft pop" style={{ marginTop: 12 }}>
              <AiaReportView report={report} compact />
              {report.checks.some((c) => !c.passed) && <p className="small" style={{ margin: '8px 0 0' }}>⚠️ Fix the ❌ items, export again, and re-upload.</p>}
            </div>
          )}
          {needsLog && (
            <div className="callout frames">
              <span className="t">🤝 Who did what?</span>
              <p className="small" style={{ margin: '0 0 8px' }}>
                Each partner: one or two sentences. Start with "I built…" or "I designed…".
              </p>
              {company.memberIds.map((u) => (
                <label key={u} className="field" style={{ marginBottom: 8 }}>
                  <span>{company.memberNames[u]}</span>
                  <textarea rows={2} value={log[u] ?? ''} onChange={(e) => setLog({ ...log, [u]: e.target.value })} placeholder="I built… I fixed… I designed…" />
                </label>
              ))}
            </div>
          )}
          {lesson.reflect && lesson.reflect.length > 0 && (
            <div className="callout reflect">
              <span className="t">🪞 Think back (optional)</span>
              {lesson.reflect.map((r, k) => (
                <label key={r.q} className="field" style={{ marginTop: 8 }}>
                  <span>{r.q}</span>
                  <input value={reflect[k] ?? ''} placeholder={r.frame} maxLength={200} onChange={(e) => setReflect(Object.assign([...reflect], { [k]: e.target.value }))} />
                </label>
              ))}
            </div>
          )}
          <label className="row" id="bonus-box" style={{ gap: 8, margin: '14px 0', fontWeight: 800 }}>
            <input type="checkbox" checked={bonus} onChange={(e) => setBonus(e.target.checked)} style={{ width: 22, height: 22 }} />
            ⭐ We did the bonus quest
          </label>
          <details className="more small" style={{ marginBottom: 14 }}>
            <summary>Add a link or a note (optional)</summary>
            {builder.kind !== 'appquest' && (
              <label className="field" style={{ marginTop: 8 }}>
                <span>Link: Gallery, Drive or a video</span>
                <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" type="url" />
              </label>
            )}
            <label className="field">
              <span>Note for your teacher</span>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you add?" />
            </label>
          </details>
          <LockedButton
            className="gold big"
            ready={hasWork && !(mineApproved && !bonus) && logOk}
            missing={
              !hasWork
                ? builder.kind === 'appquest' ? 'paste your AppQuest share link' : 'add your .aia file (or a link)'
                : !logOk
                  ? 'fill in "Who did what?" for every partner'
                  : 'tick the bonus quest box (your build is already approved)'
            }
            target={() => document.querySelector(!hasWork ? (builder.kind === 'appquest' ? '#share-box' : '.dropzone') : !logOk ? '.callout.frames' : '#bonus-box')}
            nudge="Send your build to your teacher"
            disabled={busy}
            onClick={async () => {
              const ok = await run(() =>
                backend.submit(classId, company, {
                  lessonId: lesson.id,
                  link: shareLink(link, builder) || link.trim(),
                  notes: [notes.trim(), ...(lesson.reflect ?? []).map((r, k) => ((reflect[k] ?? '').trim() ? `${r.q} ${reflect[k].trim()}` : ''))].filter(Boolean).join('\n'),
                  claimsBonus: bonus,
                  aia: report,
                  ...(needsLog ? { contributions: log } : {}),
                }),
              )
              if (ok) {
                setSent(true)
                celebrate()
              }
            }}
          >
            Send to teacher 🚀
          </LockedButton>
          {error && <p className="error">{error}</p>}
        </>
      )}

      {submissions.some((s) => s.feedback || s.rubric) && (
        <div style={{ marginTop: 18 }}>
          <h3>💬 Teacher says</h3>
          {submissions
            .filter((s) => s.feedback || s.rubric)
            .slice(0, 3)
            .map((s) => (
              <div key={s.id} className={`alert ${s.status === 'approved' ? 'good' : 'bad'}`} style={{ marginBottom: 10 }}>
                <div className="small muted">
                  {s.status === 'approved' ? '✅ Approved' : '✏️ Fix this'} · {timeAgo(s.reviewedAt ?? s.submittedAt)}
                </div>
                {s.rubric && <RubricView rubric={s.rubric} />}
                {s.feedback}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

function TeacherPanel({ lesson }: { lesson: Lesson }) {
  return (
    <details className="card more" style={{ background: 'var(--warn-soft)' }}>
      <summary>👩‍🏫 Teacher notes</summary>
      <p className="small" style={{ marginTop: 8 }}>
        {lesson.teacherNotes}
      </p>
      <p className="small" style={{ margin: '0 0 4px', fontWeight: 900 }}>
        Auto-checks on the .aia
      </p>
      <ul className="small" style={{ paddingLeft: '1.2em', margin: 0 }}>
        {lesson.checks.map((c) => (
          <li key={c.label}>{c.label}</li>
        ))}
      </ul>
      <p className="small muted" style={{ margin: '8px 0 0' }}>
        ⏱ About {lesson.periods} class period{lesson.periods > 1 ? 's' : ''}
      </p>
    </details>
  )
}

function StarterEditor({ classId, lessonId, settings }: { classId: string; lessonId: string; settings: ClassSettings }) {
  const [url, setUrl] = useState(settings.starters?.[lessonId] ?? '')
  const [saved, setSaved] = useState(false)
  const { busy, run } = useAction()
  return (
    <details className="card more">
      <summary>📦 Starter project link</summary>
      <p className="small" style={{ marginTop: 8 }}>
        Paste a share link to a starter .aia (for example in Google Drive). Students see a "Starter project" button. Useful after absences or to skip Designer setup.
      </p>
      <input value={url} type="url" placeholder="https://drive.google.com/…" onChange={(e) => (setUrl(e.target.value), setSaved(false))} aria-label="Starter project link" />
      <button
        className="small"
        style={{ marginTop: 8 }}
        disabled={busy}
        onClick={async () => {
          const starters = { ...(settings.starters ?? {}) }
          if (url.trim()) starters[lessonId] = url.trim()
          else delete starters[lessonId]
          if (await run(() => backend.updateClass(classId, { settings: { ...settings, starters } }))) setSaved(true)
        }}
      >
        Save link
      </button>
      {saved && <span className="small muted"> Saved ✓</span>}
    </details>
  )
}

function CompaniesHere({ data, lessonId, classId }: { data: ReturnType<typeof useClassData>; lessonId: string; classId: string }) {
  const nav = useNavigate()
  const { user } = useAuth()
  const rows = (data.companies ?? [])
    .map((c) => ({ c, lp: data.progress.get(c.id)?.lessons[lessonId] }))
    .filter((r) => r.lp && r.lp.status !== 'locked' && r.lp.status !== 'not-taken')
  const excuse = (companyId: string, uid: string, name: string) =>
    void ask(`Excuse ${name} from this quiz? Their company can finish the lesson without it.`, 'Excuse').then((ok) => {
      if (ok) void backend.recordQuiz(classId, companyId, lessonId, uid, { score: 0, total: 0, by: user!.uid, byName: 'Teacher', at: Date.now(), excused: true })
    })
  return (
    <div className="card">
      <h3>🏢 Companies here</h3>
      {rows.length === 0 && <p className="small muted">Nobody has reached this lesson yet.</p>}
      {rows.map(({ c, lp }) => {
        const st = lp!.status
        const plan = c.plans?.[lessonId]
        return (
          <div key={c.id} style={{ marginBottom: 12 }}>
            <div className="spread">
              <CompanyName company={c} size={26} />
              <span
                className={`chip ${st === 'complete' ? 'good' : st === 'review' ? 'warn' : st === 'returned' ? 'bad' : ''}`}
                style={{ cursor: st === 'review' ? 'pointer' : undefined }}
                onClick={() => st === 'review' && nav(`/class/${classId}`)}
              >
                {STATUS_LABEL[st]}
              </span>
            </div>
            <div className="row small" style={{ gap: 4, marginTop: 4 }}>
              {lp!.quizBy.map((m) => (
                <span key={m.uid} className={`chip ${m.passed ? 'good' : ''}`}>
                  {m.name}: {m.excused ? 'excused' : m.pct !== null ? `${m.pct}%` : 'no quiz'}
                  {!m.passed && (
                    <button className="ghost" style={{ padding: '0 0 0 4px', fontSize: '0.75rem' }} onClick={() => excuse(c.id, m.uid, m.name)} title="Excuse from this quiz">
                      excuse
                    </button>
                  )}
                </span>
              ))}
              {plan && <span className={`chip ${plan.approved ? 'good' : 'warn'}`}>plan {plan.approved ? 'approved' : 'waiting'}</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StandardsPanel({ lessonId }: { lessonId: string }) {
  const list = alignmentFor(lessonId)
  if (!list.length) return null
  return (
    <details className="card more" open>
      <summary>📏 MA DLCS standards ({list.length})</summary>
      <div className="stack" style={{ marginTop: 10 }}>
        {list.map((a) => {
          const st = getStandard(a.code)
          return (
            <div key={a.code} className="small">
              <span className="chip brand">{a.code}</span>
              <div style={{ marginTop: 4 }}>{st?.text}</div>
              <div className="muted" style={{ marginTop: 2 }}>
                ↳ {a.how}
              </div>
            </div>
          )
        })}
        <Link to="/standards" className="small">
          See coverage for all standards →
        </Link>
      </div>
    </details>
  )
}

function ClassroomAssign({ classId, lesson, cls }: { classId: string; lesson: Lesson; cls: ClassRoom }) {
  const cw = cls.classroom?.coursework[lesson.id]
  const { busy, error, run } = useAction()
  return (
    <div className="card">
      <h3>🎓 Google Classroom</h3>
      {cw ? (
        <a className="btn small" href={cw.link} target="_blank" rel="noreferrer">
          Open assignment ↗ ({cw.points} pts)
        </a>
      ) : (
        <button className="small primary" disabled={busy} onClick={() => void run(() => backend.classroom!.createAssignments(classId, [assignmentFor(lesson, 100)], false))}>
          Create assignment (draft, 100 pts)
        </button>
      )}
      {error && <p className="error small">{error}</p>}
    </div>
  )
}
