import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth, useClassData } from '../data/hooks'
import { getLesson } from '../curriculum'
import { fitLesson } from '../curriculum/unit'
import { answerKeyFor, checklistFor, slidesFor, worksheetFor, type Slide } from '../lib/materials'
import { Blocks } from '../components/Blocks'
import { Loading } from '../components/ui'

type Tab = 'slides' | 'worksheet' | 'key' | 'checklist'
const TABS: [Tab, string][] = [
  ['slides', '🖥 Slides'],
  ['worksheet', '📄 Worksheet'],
  ['key', '🔑 Answer key'],
  ['checklist', '☑️ Checklist'],
]

/** 🖥 Things to project and print for one lesson. Teacher only, because the key is here. */
export function MaterialsPage() {
  const { classId, lessonId } = useParams()
  const { user } = useAuth()
  const data = useClassData(classId)
  const [params, setParams] = useSearchParams()
  const raw = getLesson(lessonId ?? '')
  const tab = (TABS.find(([t]) => t === params.get('tab'))?.[0] ?? 'slides') as Tab
  if (classId && data.loading) return <Loading />
  if (!raw) return <div className="page">Lesson not found.</div>
  if (user?.role !== 'teacher') return <div className="page">This page is for teachers.</div>
  const settings = data.cls?.settings
  const lesson = fitLesson(raw, settings)
  return (
    <div className="page materials">
      <div className="spread no-print">
        <h1>
          {lesson.icon} {lesson.title}
        </h1>
        <Link className="btn" to={classId ? `/class/${classId}/lesson/${lesson.id}` : `/lessons/${lesson.id}`}>
          ← Lesson
        </Link>
      </div>
      <div className="tabs no-print">
        {TABS.map(([t, label]) => (
          <button key={t} className={tab === t ? 'active' : ''} onClick={() => setParams({ tab: t }, { replace: true })}>
            {label}
          </button>
        ))}
        <button onClick={() => window.print()}>🖨 Print this</button>
      </div>
      {tab === 'slides' && <Slides key={lesson.id} slides={slidesFor(lesson, settings)} />}
      {tab === 'worksheet' && <WorksheetView sheet={worksheetFor(lesson)} />}
      {tab === 'key' && <KeyView k={answerKeyFor(lesson)} />}
      {tab === 'checklist' && (
        <div className="two-up">
          <ChecklistView list={checklistFor(lesson, settings)} />
          <ChecklistView list={checklistFor(lesson, settings)} copy />
        </div>
      )}
    </div>
  )
}

function Slides({ slides }: { slides: Slide[] }) {
  const [at, setAt] = useState<number | null>(null)
  const [shown, setShown] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const close = useCallback(() => {
    setAt(null)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
  }, [])
  const step = useCallback(
    (by: 1 | -1) => {
      if (at === null) return
      // On a question, the first "next" shows the answer.
      if (by === 1 && slides[at].kind === 'question' && !shown) return setShown(true)
      setShown(false)
      setAt(Math.max(0, Math.min(slides.length - 1, at + by)))
    },
    [at, shown, slides],
  )
  useEffect(() => {
    if (at === null) return
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) step(1)
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) step(-1)
      else if (e.key === 'Escape') close()
      else return
      e.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [at, step, close])
  const present = (i: number) => {
    setAt(i)
    setShown(false)
    // Full screen may not be allowed inside Google's frame. The slide still fills the page.
    void document.documentElement.requestFullscreen?.().catch(() => undefined)
  }
  return (
    <>
      <div className="row no-print" style={{ margin: '14px 0' }}>
        <button className="go big" onClick={() => present(0)}>
          ▶ Present
        </button>
        <span className="small muted">Use the arrow keys or a clicker. On a question, the next press shows the answer.</span>
      </div>
      <div className="slide-grid">
        {slides.map((s, i) => (
          <button key={i} className="slide-thumb" onClick={() => present(i)} aria-label={`Present from slide ${i + 1}`}>
            <SlideView s={s} reveal={false} />
          </button>
        ))}
      </div>
      {at !== null && (
        <div className="presenter" ref={box} role="dialog" aria-label={`Slide ${at + 1} of ${slides.length}`}>
          <div className="presenter-stage" onClick={() => step(1)}>
            <SlideView s={slides[at]} reveal={shown} />
          </div>
          <div className="presenter-bar">
            <button className="small" onClick={() => step(-1)} disabled={at === 0} aria-label="Slide before">
              ◀
            </button>
            <span>
              {at + 1} / {slides.length}
            </span>
            <button className="small" onClick={() => step(1)} aria-label="Next">
              ▶
            </button>
            <button className="small" onClick={close}>
              ✕ Close
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function SlideView({ s, reveal }: { s: Slide; reveal: boolean }) {
  return (
    <div className={`slide kind-${s.kind}`}>
      {s.kind === 'title' && (
        <>
          <div className="s-icon">{s.icon}</div>
          <div className="s-title">{s.title}</div>
          <div className="s-big">{s.question}</div>
        </>
      )}
      {s.kind === 'build' && (
        <>
          <div className="s-label">Today you build</div>
          <div className="s-title">{s.name}</div>
          <div className="s-big">{s.mission}</div>
        </>
      )}
      {s.kind === 'question' && (
        <>
          <div className="s-label">{s.label}</div>
          <div className="s-q">{s.q}</div>
          <ol className="s-opts">
            {s.options.map((o, i) => (
              <li key={i} className={reveal ? (i === s.answer ? 'right' : 'dim') : ''}>
                <b>{'ABCD'[i]}</b> {o}
              </li>
            ))}
          </ol>
          {reveal && <div className="s-why">{s.explain}</div>}
        </>
      )}
      {s.kind === 'words' && (
        <>
          <div className="s-label">Words for today</div>
          <dl className="s-words">
            {s.words.map((w) => (
              <div key={w.term}>
                <dt>
                  {w.icon} {w.term}
                </dt>
                <dd>{w.def}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {s.kind === 'code' && (
        <>
          <div className="s-label">{s.title}</div>
          <Blocks lines={s.blocks} />
          <div className="s-note">{s.what}</div>
        </>
      )}
      {s.kind === 'talk' && (
        <>
          <div className="s-label">Talk with your partner</div>
          <div className="s-q">{s.text}</div>
        </>
      )}
      {s.kind === 'steps' && (
        <>
          <div className="s-label">Your steps</div>
          <ul className="s-steps">
            {s.steps.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}
      {s.kind === 'close' && (
        <>
          <div className="s-label">Before you go</div>
          <div className="s-title small-title">{s.question}</div>
          <div className="s-note">{s.frame}</div>
        </>
      )}
    </div>
  )
}

function WorksheetView({ sheet: w }: { sheet: ReturnType<typeof worksheetFor> }) {
  return (
    <article className="paper">
      <header className="paper-head">
        <h2>
          {w.icon} {w.title}
        </h2>
        <div className="paper-name">Name: ____________________ Class: ______</div>
      </header>
      <p>
        <b>{w.question}</b>
      </p>
      <h3>1. Match each word to its meaning. Write the letter.</h3>
      <div className="match">
        <ul>
          {w.terms.map((t) => (
            <li key={t}>____ {t}</li>
          ))}
        </ul>
        <ol type="A">
          {w.meanings.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ol>
      </div>
      {w.blocks.length > 0 && (
        <>
          <h3>2. Read these blocks. What do they do? Use your own words.</h3>
          <Blocks lines={w.blocks} />
          <div className="line" />
          <div className="line" />
        </>
      )}
      <h3>{w.blocks.length ? 3 : 2}. Circle the best answer.</h3>
      {w.questions.map((q) => (
        <div key={q.q} className="paper-q">
          <p>
            <i>{q.label}:</i> {q.q}
          </p>
          <ol type="A" className={q.options.join('').length < 60 ? 'inline' : ''}>
            {q.options.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ol>
        </div>
      ))}
      <h3>{w.blocks.length ? 4 : 3}. Think back.</h3>
      {w.write.slice(0, 1).map((r) => (
        <div key={r.q}>
          <p>
            {r.q} <i>{r.frame}</i>
          </p>
          <div className="line" />
          <div className="line" />
        </div>
      ))}
    </article>
  )
}

function KeyView({ k }: { k: ReturnType<typeof answerKeyFor> }) {
  return (
    <article className="paper">
      <header className="paper-head">
        <h2>Answer key: {k.title}</h2>
      </header>
      <h3>Words</h3>
      <p>
        {k.terms.map((t) => (
          <span key={t.term} style={{ marginRight: 18 }}>
            <b>{t.letter}</b> {t.term}
          </span>
        ))}
      </p>
      {k.blocks && (
        <>
          <h3>What the blocks do</h3>
          <p>{k.blocks} (Accept any answer that says this.)</p>
        </>
      )}
      <h3>Questions</h3>
      {k.questions.map((q) => (
        <div key={q.q} className="paper-q">
          <p>{q.q}</p>
          <p>
            <b>
              {q.letter}. {q.answer}
            </b>{' '}
            {q.explain}
          </p>
        </div>
      ))}
      <h3>MA DLCS standards</h3>
      <ul>
        {k.standards.map((s) => (
          <li key={s.code} translate="no">
            <b>{s.code}</b> {s.text}
          </li>
        ))}
      </ul>
    </article>
  )
}

function ChecklistView({ list, copy }: { list: ReturnType<typeof checklistFor>; copy?: boolean }) {
  return (
    <article className={`paper half ${copy ? 'copy' : ''}`} aria-hidden={copy}>
      <header className="paper-head">
        <h2>{list.title}</h2>
        <div className="paper-name">Name: ________________</div>
      </header>
      <ul className="checks">
        {list.items.map((i) => (
          <li key={i.label}>
            {i.day && <b className="paper-day">Class {i.day}</b>}☐ {i.label}
          </li>
        ))}
      </ul>
      <p style={{ margin: '8px 0 2px' }}>
        <b>Extra, if there is time</b>
      </p>
      <ul className="checks">
        {list.extra.map((e) => (
          <li key={e}>☐ {e}</li>
        ))}
      </ul>
    </article>
  )
}
