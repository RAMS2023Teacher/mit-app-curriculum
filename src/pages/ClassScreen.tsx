import '../styles/screen.css'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { backend } from '../data'
import { useClassData, useWatch } from '../data/hooks'
import { usePlayers } from '../game/hooks'
import { Buddy } from '../components/Buddy'
import { setSound, sfx, soundOn } from '../lib/fx'
import { lessMotion } from '../lib/display'
import { dueLabel, todayYmd } from '../lib/due'
import type { ClassBoard, ClassRoom, Company, Desk, Submission } from '../types'
import { ALL_LESSONS, LESSONS_IN_ORDER, getLesson } from '../curriculum'
import { BRANCHES } from '../curriculum/tree'
import { Logo } from '../components/Logo'
import { LevelBadge, Loading, timeAgo } from '../components/ui'
import { Skyline } from '../components/Skyline'
import { FundingBoard } from '../components/FundingBoard'
import { ArcadeControls } from '../components/ArcadeControls'
import { SpeakButton } from '../components/Speak'
import { ScreenReview, useDialogKeys } from '../components/ScreenReview'
import type { ReviewChoice } from '../components/ScreenReview'
import { usePref } from '../lib/prefs'
import {
  STAGE_W,
  addMinutes,
  cleanAgenda,
  clockAnnounce,
  clockParts,
  clockState,
  customQuestionLive,
  focusLessonId,
  formatLeft,
  formatTime,
  initials,
  nameSize,
  parseEndTime,
  peerHelpers,
  pickQuestion,
  pickWins,
  raceLayout,
  racePct,
  reviewQueue,
  safeName,
  stageFit,
  stopsFor,
  textSize,
  timeInputValue,
  waitInfo,
} from '../lib/screen'
import type { ClockPhase } from '../lib/screen'

const EMPTY_BOARD: ClassBoard = { goal: '', question: '', answer: '', timerEnd: null }
const DEFAULT_GOAL = 'Keep building! Finish your current lesson, then try the Remix.'
const ORDER = LESSONS_IN_ORDER.map((l) => l.id)
const END_CHIPS = [10, 15, 20, 30, 45]

// ------------------------------------------------------------------ small hooks

/** Scale the fixed stage to the window. Re-fit on resize, full screen, and when the fonts arrive. */
function useStage() {
  const [fit, setFit] = useState(() => stageFit(window.innerWidth, window.innerHeight))
  useEffect(() => {
    const on = () => setFit(stageFit(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', on)
    document.addEventListener('fullscreenchange', on)
    void document.fonts?.ready.then(on).catch(() => {})
    on()
    return () => {
      window.removeEventListener('resize', on)
      document.removeEventListener('fullscreenchange', on)
    }
  }, [])
  return fit
}

/** A slow tick for "3 min ago" texts. The second-by-second clock lives in ClockCard only. */
function useSlowNow(ms = 15_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** Things we just acted on: hidden at once, and for `ttl` ms so a slow poll cannot bring them back. */
function useTombs(ttl: number) {
  const [map, setMap] = useState<Record<string, number>>({})
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), [])
  const add = useCallback(
    (key: string) => {
      setMap((m) => ({ ...m, [key]: Date.now() + ttl }))
      timers.current.push(window.setTimeout(() => setMap((m) => Object.fromEntries(Object.entries(m).filter(([, until]) => until > Date.now()))), ttl + 100))
    },
    [ttl],
  )
  const remove = useCallback((key: string) => setMap((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== key))), [])
  const has = useCallback((key: string) => (map[key] ?? 0) > Date.now(), [map])
  return { add, remove, has }
}

/** Height of a box in stage pixels (a CSS transform does not change it). Null until measured. */
function useBoxHeight(on: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [h, setH] = useState<number | null>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!on || !box) return
    const read = () => setH(box.clientHeight)
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(box)
    return () => ro.disconnect()
  }, [on])
  return [ref, on ? h : null] as const
}

/** Hide the `[data-fit]` children that do not fit in the box (whole items, never half of one). */
function fitBox(box: HTMLElement): number {
  const items = [...box.querySelectorAll<HTMLElement>(':scope > [data-fit]')]
  for (const el of items) el.hidden = false
  if (box.scrollHeight <= box.clientHeight + 1) return 0
  const more = box.querySelector<HTMLElement>(':scope > [data-more]')
  const limit = box.clientHeight - (more ? more.offsetHeight : 0) + 1
  const first = items.findIndex((el) => el.offsetTop + el.offsetHeight > limit)
  if (first < 0) return 0
  for (const el of items.slice(first)) el.hidden = true
  return items.length - first
}

function FitList({ className = '', children, more }: { className?: string; children: ReactNode; more?: (cut: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [cut, setCut] = useState(0)
  // After every paint of the list: measure again (cheap: a handful of rows).
  useLayoutEffect(() => {
    const n = ref.current ? fitBox(ref.current) : 0
    if (n !== cut) setCut(n)
  })
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const again = () => setCut(fitBox(box))
    void document.fonts?.ready.then(again).catch(() => {})
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(again)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className={`cs-fit ${className}`}>
      {children}
      {cut > 0 && more && (
        <div data-more className="cs-more">
          {more(cut)}
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ the one clock

/**
 * Time now, or time left in class. It ticks by itself, so the rest of the screen
 * (every logo and avatar) is not drawn again each second.
 */
const ClockCard = memo(function ClockCard({
  timerEnd,
  timerStart,
  error,
  onSet,
}: {
  timerEnd: number | null
  timerStart: number | null
  error: string
  onSet: (end: number | null, start: number | null) => void
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  const [changing, setChanging] = useState(false)
  const [value, setValue] = useState('')
  const [formError, setFormError] = useState('')
  const [said, setSaid] = useState('')
  const state = clockState(timerEnd, timerStart, now)
  const phase = state.phase

  // State changes only: one soft chime and one polite line for screen readers. Never on first load.
  const before = useRef<ClockPhase | null>(null)
  useEffect(() => {
    const text = clockAnnounce(before.current, phase)
    before.current = phase
    if (!text) return
    setSaid(text)
    sfx.ready() // silent when sound is off
  }, [phase])

  const start = (end: number) => {
    setChanging(false)
    setFormError('')
    onSet(end, Date.now())
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = parseEndTime(value, Date.now())
    if ('error' in r) setFormError(r.error)
    else start(r.end)
  }
  const showForm = phase === 'none' || changing
  const t = clockParts(now)

  return (
    <div className={`card cs-clock ${showForm ? 'setting' : phase}`}>
      <div className="cs-sr" role="status" aria-live="polite">
        {said}
      </div>
      {showForm ? (
        <>
          <div className="cs-label">🕐 Time now</div>
          <div className="cs-clock-big" aria-label={`Time now ${t.time} ${t.ampm}`}>
            {t.time}
            <span className="cs-ampm">{t.ampm}</span>
          </div>
          <div className="cs-clock-sub">{new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</div>
          <form className="cs-end-form" onSubmit={submit}>
            <label htmlFor="cs-end">Class ends at</label>
            <input
              id="cs-end"
              type="time"
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                setFormError('')
              }}
            />
            <button className="go cs-btn-sm" type="submit">
              Start
            </button>
          </form>
          <div className="cs-chips" role="group" aria-label="Or class ends in">
            {END_CHIPS.map((m) => (
              <button key={m} type="button" className="cs-chip" onClick={() => start(Date.now() + m * 60_000)} aria-label={`Class ends in ${m} minutes`}>
                {m} min
              </button>
            ))}
            {changing && (
              <button type="button" className="cs-chip" onClick={() => (setChanging(false), setFormError(''))}>
                Cancel
              </button>
            )}
          </div>
          {(formError || error) && (
            <div className="cs-note bad" role="alert">
              {formError || error}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="cs-label">{phase === 'over' ? '🔔 Class is over' : '⏳ Time left in class'}</div>
          {phase === 'over' ? (
            <div className="cs-clock-over">Save and export your .aia</div>
          ) : (
            <div className="cs-clock-big" role="timer" aria-live="off" aria-label={`${Math.ceil(state.left / 60)} minutes left in class`}>
              {formatLeft(state.left)}
            </div>
          )}
          <div className="cs-clock-sub">
            Now {formatTime(now)} · Class {phase === 'over' ? 'ended' : 'ends'} {formatTime(timerEnd ?? now)}
          </div>
          {state.progress !== null && (
            <div className="cs-bar" role="progressbar" aria-label="Class time used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.progress * 100)}>
              <div style={{ width: `${state.progress * 100}%` }} />
            </div>
          )}
          {state.saveNote && <div className="cs-save">💾 Save your work</div>}
          <div className="cs-chips">
            <button type="button" className="cs-chip" onClick={() => onSet(addMinutes(timerEnd, Date.now()), timerStart ?? Date.now())} aria-label="Add 5 minutes">
              +5 min
            </button>
            <button
              type="button"
              className="cs-chip"
              onClick={() => {
                setValue(timerEnd && phase !== 'over' ? timeInputValue(timerEnd) : '')
                setChanging(true)
              }}
            >
              Change
            </button>
            <button type="button" className="cs-chip" onClick={() => onSet(null, null)}>
              Clear
            </button>
          </div>
          {error && (
            <div className="cs-note bad" role="alert">
              {error}
            </div>
          )}
        </>
      )}
    </div>
  )
})

// ------------------------------------------------------------------ the page

interface Win {
  key: string
  at: number
  icon: string
  name: string
  rest: string
  company: Company
  who: string
  group: string
}

export function ClassScreen() {
  const [sky, setSky] = usePref('screen-sky', false)
  const { classId } = useParams()
  const data = useClassData(classId)
  const stage = useStage()
  const now = useSlowNow()
  const serverBoard = data.cls?.board ?? EMPTY_BOARD
  const hide = serverBoard.hide ?? {}
  const boardRef = useRef(serverBoard)
  useEffect(() => {
    boardRef.current = serverBoard
  })

  // ---- small messages
  const [toast, setToast] = useState('')
  const toastTimer = useRef(0)
  const say = useCallback((text: string) => {
    setToast(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 5000)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  // ---- the timer: saves ONLY the timer fields, and paints at once
  const [timerNow, setTimerNow] = useState<{ timerEnd: number | null; timerStart: number | null } | null>(null)
  const [timerError, setTimerError] = useState('')
  const timerSeq = useRef(0)
  const setTimer = useCallback(
    (timerEnd: number | null, timerStart: number | null) => {
      if (!classId) return
      const seq = ++timerSeq.current
      setTimerNow({ timerEnd, timerStart })
      setTimerError('')
      backend
        .updateClass(classId, { board: { ...boardRef.current, timerEnd, timerStart } })
        .then(() => {
          // Keep our value until the next poll has surely caught up.
          setTimeout(() => seq === timerSeq.current && setTimerNow(null), 25_000)
        })
        .catch(() => {
          if (seq !== timerSeq.current) return
          setTimerNow(null)
          setTimerError('Could not save the timer. Try again.')
        })
    },
    [classId],
  )
  useEffect(() => {
    if (timerNow && serverBoard.timerEnd === timerNow.timerEnd) setTimerNow(null)
  }, [timerNow, serverBoard.timerEnd])
  const timer = timerNow ?? { timerEnd: serverBoard.timerEnd ?? null, timerStart: serverBoard.timerStart ?? null }

  // ---- ✋ help requests and 💤 idle students (checked every 10 seconds)
  const desk = useWatch<Desk>(classId && backend.help && data.isTeacher ? (cb) => backend.help!.watchDesk(classId, cb) : null, [classId, data.isTeacher])
  const cards = usePlayers(backend.game ? classId : undefined)
  const helpRef = useRef<HTMLElement>(null)
  const seen = useRef<Set<string> | null>(null)
  const [flash, setFlash] = useState(0)
  const [pulse, setPulse] = useState(false)
  const pulseTimer = useRef(0)
  const flashHelp = useCallback(() => {
    setFlash((n) => n + 1)
    setPulse(true)
    clearTimeout(pulseTimer.current)
    pulseTimer.current = window.setTimeout(() => setPulse(false), 6000)
  }, [])
  useEffect(() => () => clearTimeout(pulseTimer.current), [])
  useEffect(() => {
    if (!desk) return
    const keys = new Set(desk.help.map((h) => h.uid + ':' + h.at))
    // Ring the doorbell (twice) for each request that wasn't there a moment ago. Not on first load.
    if (seen.current && [...keys].some((k) => !seen.current!.has(k))) {
      sfx.doorbell()
      flashHelp()
    }
    seen.current = keys
  }, [desk, flashHelp])

  const helped = useTombs(20_000)
  const [helpError, setHelpError] = useState('')
  const helpList = useMemo(() => (desk?.help ?? []).filter((h) => !helped.has(h.uid + ':' + h.at)), [desk, helped.has])
  const needHelp = useMemo(() => new Set(helpList.map((h) => h.uid)), [helpList])
  const idle = useMemo(() => new Set(hide.idle ? [] : (desk?.idle ?? []).filter((u) => !needHelp.has(u))), [desk, needHelp, hide.idle])
  const markHelped = (uid: string, at: number, name: string) => {
    if (!classId || !backend.help) return
    const key = uid + ':' + at
    helped.add(key)
    setHelpError('')
    backend.help.done(classId, uid).catch(() => {
      helped.remove(key)
      setHelpError(`Could not save for ${name}. Try again.`)
    })
  }

  // ---- sound, full screen, offline
  const [sound, setSoundShown] = useState(soundOn)
  useEffect(() => {
    const on = () => setSoundShown(soundOn())
    window.addEventListener('appventure-sound', on)
    window.addEventListener('storage', on)
    return () => {
      window.removeEventListener('appventure-sound', on)
      window.removeEventListener('storage', on)
    }
  }, [])
  const testBell = () => {
    const wasOff = !soundOn()
    if (wasOff) setSound(true)
    sfx.doorbell()
    say(`${wasOff ? 'Sound is on now. ' : ''}This is the sound when a student asks for help`)
  }
  const [full, setFull] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const leaveFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {})
  }
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else {
        if (!document.documentElement.requestFullscreen) throw new Error('no full screen')
        await document.documentElement.requestFullscreen()
      }
    } catch {
      say('Press F11, or the full-screen key on a Chromebook')
    }
  }
  const [online, setOnline] = useState(true)
  useEffect(() => {
    const on = (e: Event) => setOnline((e as CustomEvent<boolean>).detail !== false)
    window.addEventListener('appventure-online', on)
    return () => window.removeEventListener('appventure-online', on)
  }, [])

  // ---- companies and the race
  const companies = useMemo(
    () => [...(data.companies ?? [])].sort((a, b) => (data.progress.get(b.id)?.xp ?? 0) - (data.progress.get(a.id)?.xp ?? 0) || a.name.localeCompare(b.name)),
    [data.companies, data.progress],
  )
  // A company that moved forward since the last update hops. Never on first load.
  const doneBefore = useRef<Map<string, number> | null>(null)
  const [hops, setHops] = useState<string[]>([])
  useEffect(() => {
    if (data.loading) return
    const cur = new Map(companies.map((c) => [c.id, data.progress.get(c.id)?.completedCount ?? 0]))
    const old = doneBefore.current
    doneBefore.current = cur
    if (!old || lessMotion()) return
    const moved = [...cur].filter(([id, n]) => old.has(id) && n > old.get(id)!).map(([id]) => id)
    if (moved.length === 0) return
    setHops(moved)
    const t = setTimeout(() => setHops([]), 2000)
    return () => clearTimeout(t)
  }, [companies, data.progress, data.loading])

  // ---- question of the day: a discussion question, never a graded quiz item
  const autoLesson = useMemo(() => {
    const id = focusLessonId(companies.map((c) => data.progress.get(c.id)?.position), ORDER)
    return getLesson(id ?? ORDER[0]) ?? LESSONS_IN_ORDER[0]
  }, [companies, data.progress])
  const focus = (serverBoard.lessonId ? getLesson(serverBoard.lessonId) : undefined) ?? autoLesson
  const today = todayYmd(new Date(now))
  const question = pickQuestion(serverBoard, today, focus)
  const [revealFor, setRevealFor] = useState<string | null>(null)
  const revealed = revealFor === question.text // a new question text is hidden again

  // ---- recent wins: approved builds and passed quizzes
  const wins = useMemo(() => {
    const out: Win[] = []
    const byId = new Map(companies.map((c) => [c.id, c]))
    for (const a of data.approvals ?? []) {
      const c = byId.get(a.companyId)
      const l = getLesson(a.lessonId)
      if (!c || !l) continue
      out.push({
        key: 'a:' + a.id,
        at: a.at,
        icon: a.bonus ? '⭐' : '🚀',
        company: c,
        name: a.uid ? safeName(c.memberNames[a.uid], c.name) : c.name,
        rest: `shipped ${l.project.name}${a.bonus ? ' + bonus quest' : ''}`,
        who: a.uid ?? c.id,
        group: c.id,
      })
    }
    const pass = (data.cls?.settings.quizPassPercent ?? 70) / 100
    for (const c of companies) {
      for (const [lessonId, byUser] of Object.entries(c.quizzes ?? {})) {
        const l = getLesson(lessonId)
        if (!l) continue
        for (const [uid, r] of Object.entries(byUser ?? {})) {
          if (!r || r.excused || r.total === 0 || r.score / r.total < pass) continue
          out.push({
            key: `q:${c.id}:${lessonId}:${uid}`,
            at: r.at,
            icon: r.score === r.total ? '💯' : '🧠',
            company: c,
            name: safeName(r.byName, safeName(c.memberNames[uid], 'A student')),
            rest: `passed the ${l.title} quiz`,
            who: uid,
            group: c.id,
          })
        }
      }
    }
    return pickWins(out, now)
  }, [companies, data.approvals, data.cls, now])

  // ---- peer help: for each lesson a company is on now, who has already finished it?
  const experts = useMemo(() => {
    const current = new Map<string, string[]>()
    for (const c of companies) {
      const pos = data.progress.get(c.id)?.position ?? ''
      if (!pos || !getLesson(pos)) continue
      current.set(pos, [...(current.get(pos) ?? []), c.id])
    }
    return [...current.entries()]
      .map(([lessonId, here]) => ({
        lesson: getLesson(lessonId)!,
        done: companies.filter((c) => !here.includes(c.id) && data.progress.get(c.id)?.lessons[lessonId]?.status === 'complete'),
      }))
      .filter((e) => e.done.length > 0)
      .sort((a, b) => Number(b.lesson.id === focus.id) - Number(a.lesson.id === focus.id) || ORDER.indexOf(a.lesson.id) - ORDER.indexOf(b.lesson.id))
  }, [companies, data.progress, focus])
  const helperList = useMemo(
    () =>
      companies.map((c) => ({
        id: c.id,
        name: c.name,
        completed: Object.entries(data.progress.get(c.id)?.lessons ?? {})
          .filter(([, l]) => l?.status === 'complete')
          .map(([id]) => id),
      })),
    [companies, data.progress],
  )

  // ---- work review from the display
  const reviewed = useTombs(30_000)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const queue = useMemo(() => reviewQueue(data.submissions, reviewed.has), [data.submissions, reviewed.has])
  const doReview = (sub: Submission, choice: ReviewChoice) => {
    if (!classId) return
    reviewed.add(sub.id)
    setReviewError('')
    if (choice.status === 'approved') sfx.coin()
    backend.review(classId, sub.id, choice).catch(() => {
      reviewed.remove(sub.id)
      setReviewError(`Could not save for ${safeName(sub.companyName, 'that company')}. Try again.`)
    })
  }

  const [setup, setSetup] = useState(false)
  const showExperts = !hide.experts && experts.length > 0
  const [rowsRef, rowsH] = useBoxHeight(!stage.narrow && !sky && !data.loading && !!data.cls && data.isTeacher)

  if (data.loading) return <Loading />
  if (!data.cls) return <div className="page">Class not found.</div>
  if (!data.isTeacher) return <div className="page">Only the teacher can open the Class Screen.</div>
  const cls = data.cls

  const layout = raceLayout(companies.length, stage.narrow ? null : rowsH)
  const required = Math.max(1, ...companies.map((c) => data.progress.get(c.id)?.requiredCount ?? 0)) || 14
  const stops = stopsFor(companies.length ? required : 14)
  const columns = layout.cols === 2 ? [companies.slice(0, layout.rows), companies.slice(layout.rows)] : [companies]
  const showHelp = helpList.length > 0 || !!helpError
  const showWins = !hide.wins
  const rightEmpty = !showHelp && !showWins
  const goal = serverBoard.goal.trim() || DEFAULT_GOAL
  const agenda = cleanAgenda(serverBoard.agenda)
  const stageStyle: CSSProperties | undefined = stage.narrow ? undefined : { width: STAGE_W, height: stage.height, transform: `translate(${stage.x}px, ${stage.y}px) scale(${stage.scale})` }

  const flag = (uid: string) => (needHelp.has(uid) ? 'help' : idle.has(uid) ? 'idle' : '')

  const raceRow = (c: Company) => {
    const p = data.progress.get(c.id) // may be missing for a moment after a company is made
    const pos = p?.position ?? ''
    const where = pos.startsWith('fork:') ? `🔀 ${BRANCHES[pos.slice(5)]?.label ?? 'Choosing a path'}` : (getLesson(pos)?.title ?? '')
    const pct = racePct(p?.completedCount, p?.requiredCount) * 100
    const hands = c.memberIds.filter((u) => needHelp.has(u)).length
    const sleepy = c.memberIds.filter((u) => idle.has(u)).length
    const hop = hops.includes(c.id)
    return (
      <div key={c.id} className="cs-row" data-company={c.id} style={{ height: stage.narrow ? undefined : layout.rowH }}>
        <div className="cs-row-name">
          {p && layout.badge > 0 && <LevelBadge level={p.level} size={layout.badge} />}
          <div className="cs-row-text">
            <div className={`cs-co ${nameSize(c.name, layout.cols === 2)}`}>
              <span translate="no">{c.name}</span>
              {!layout.crew && hands > 0 && (
                <span className="cs-flag help" aria-label={`${hands} need help`}>
                  ✋{hands > 1 ? hands : ''}
                </span>
              )}
              {!layout.crew && sleepy > 0 && (
                <span className="cs-flag" aria-label={`${sleepy} idle`}>
                  💤{sleepy > 1 ? sleepy : ''}
                </span>
              )}
            </div>
            {layout.now && where && <div className="cs-now">{where}</div>}
            {layout.crew && (
              <div className="cs-crew">
                {c.memberIds.map((uid) => {
                  const name = safeName(c.memberNames[uid])
                  const f = flag(uid)
                  return (
                    <span key={uid} className={`cs-member ${f}`} title={name}>
                      {backend.game ? <Buddy avatar={cards?.find((x) => x.uid === uid)?.avatar} size={26} title={name} /> : <span className="cs-initials" translate="no">{initials(name)}</span>}
                      {f === 'help' && <i aria-label="needs help">✋</i>}
                      {f === 'idle' && <i aria-label="idle">💤</i>}
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        </div>
        <div className="cs-track" style={{ '--n': p?.requiredCount || required } as CSSProperties}>
          <div className="cs-fill" style={{ width: `${pct}%` }} />
          <div className={`cs-logo ${hop ? 'hop' : ''}`} style={{ left: `${pct}%` }}>
            <Logo logo={c.logo} size={stage.narrow ? 40 : layout.logo} title={c.name} />
            {hop && <i aria-hidden="true">⭐</i>}
          </div>
        </div>
        <div className="cs-xp xp-num">⭐ {p?.xp ?? 0}</div>
      </div>
    )
  }

  return (
    <div className={`cs ${stage.narrow ? 'narrow' : 'staged'}`}>
      <div className="cs-stage" style={stageStyle}>
        <header className="cs-top">
          <div className="cs-class">
            <span className="brand-mark">⚡</span>
            <span className="cs-class-name" translate="no">
              {cls.name}
            </span>
          </div>
          <div className="cs-pills">
            {needHelp.size > 0 && (
              <button
                className={`cs-pill help ${pulse ? 'pulse' : ''}`}
                onClick={() => {
                  flashHelp()
                  helpRef.current?.focus({ preventScroll: !stage.narrow })
                  if (stage.narrow) helpRef.current?.scrollIntoView({ block: 'center' })
                }}
              >
                ✋ {needHelp.size} need{needHelp.size === 1 ? 's' : ''} help
              </button>
            )}
            {idle.size > 0 && <span className="cs-pill idle">💤 {idle.size} idle</span>}
            {queue.length > 0 && (
              <button className="cs-pill review" onClick={() => setReviewOpen(true)}>
                📥 {queue.length} to review
              </button>
            )}
          </div>
          <div className="cs-controls">
            {backend.help && (
              <>
                {!sound && <span className="cs-soundoff">🔇 Sound is off</span>}
                <button className="cs-btn-sm" onClick={testBell} title="Play the help sound. Turns sound on for this computer." aria-label="Test the help sound">
                  🔔
                </button>
              </>
            )}
            <button className="cs-btn-sm" onClick={() => setSetup(true)} aria-haspopup="dialog">
              ⚙ Setup
            </button>
            <button className="cs-btn-sm" onClick={() => void toggleFull()} aria-pressed={full}>
              ⛶ {full ? 'Exit full screen' : 'Full screen'}
            </button>
            <Link to={`/class/${cls.id}`} className="btn cs-btn-sm" onClick={leaveFull}>
              ✕ Exit
            </Link>
          </div>
        </header>

        {!online && (
          <div className="cs-offline" role="status">
            📡 Can't reach AppVenture. Retrying…
          </div>
        )}

        <div className={`cs-grid ${rightEmpty ? 'two' : ''} ${layout.cols === 2 ? 'wide' : ''}`}>
          <section className="cs-col cs-left">
            <ClockCard timerEnd={timer.timerEnd} timerStart={timer.timerStart} error={timerError} onSet={setTimer} />

            <div className="card cs-goal">
              <div className="cs-label">🎯 Today's mission</div>
              <div className={`cs-goal-text ${textSize(goal, [70, 120, 180])}`}>{goal}</div>
              {agenda.length > 0 && (
                <ol className="cs-agenda">
                  {agenda.map((line, i) => (
                    <li key={i}>
                      <b aria-hidden="true">{i + 1}</b>
                      <span>{line}</span>
                    </li>
                  ))}
                </ol>
              )}
              <DueStrip cls={cls} />
            </div>

            <div className="card cs-q">
              <div className="cs-label-row">
                <div className="cs-label">❓ Question of the day</div>
                <SpeakButton text={question.text} label="Read the question aloud" />
              </div>
              <FitList className="cs-q-body">
                <div className={`cs-q-text ${textSize(question.text)}`}>{question.text}</div>
                {question.from && <div className="cs-q-from">From {question.from}</div>}
                {revealed && question.answer && <div className="alert good pop cs-q-answer">{question.answer}</div>}
                {question.talk && !revealed && (
                  <div className="cs-q-talk" data-fit>
                    <b>👥 Talk with your partner</b>
                    {question.talk}
                  </div>
                )}
              </FitList>
              {question.kind === 'custom' && question.answer && (
                <button className="cs-btn-sm cs-reveal" onClick={() => setRevealFor(revealed ? null : question.text)} aria-pressed={revealed}>
                  {revealed ? 'Hide answer' : 'Reveal answer'}
                </button>
              )}
            </div>
          </section>

          <section className="card cs-race">
            {backend.pitch && (
              <div className="cs-funding">
                <FundingBoard classId={cls.id} companies={companies} big />
              </div>
            )}
            <div className="cs-label-row">
              <div className="cs-label">{sky ? '🏙️ Startup Street' : '🏁 Race to Launch Day'}</div>
              <button className="cs-btn-sm" onClick={() => setSky(!sky)} aria-pressed={sky}>
                {sky ? '🏁 Show the race' : '🏙️ Show the skyline'}
              </button>
            </div>
            {sky ? (
              <div className="cs-sky">
                <Skyline companies={companies} progress={data.progress} />
              </div>
            ) : (
              <div className={`cs-rows cols-${layout.cols} ${layout.crew ? '' : 'tight'}`} ref={rowsRef}>
                {companies.length === 0 && <p className="cs-empty">Companies show up here when students make them.</p>}
                {companies.length > 0 &&
                  columns.map((list, i) => (
                    <div key={i} className="cs-rows-col">
                      {layout.strip && <div className="cs-row cs-strip" aria-hidden="true">
                        <span />
                        <div className="cs-stops" style={{ '--n': stops.length } as CSSProperties}>
                          {stops.map((s, k) => (
                            <span key={k}>{s}</span>
                          ))}
                        </div>
                        <span />
                      </div>}
                      {list.map(raceRow)}
                    </div>
                  ))}
              </div>
            )}
            {showExperts && (
              <div className="cs-experts">
                <div className="cs-label">🙋 Stuck? Ask an expert</div>
                {experts.slice(0, companies.length > 6 ? 2 : 4).map(({ lesson, done }) => (
                  <div key={lesson.id} className="cs-expert">
                    <span className="cs-expert-lesson">
                      {lesson.icon} {lesson.title}
                    </span>
                    <span className="cs-expert-who">
                      {done.slice(0, 3).map((c) => (
                        <span key={c.id} className="chip" translate="no">
                          <Logo logo={c.logo} size={20} /> {c.name}
                        </span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {!rightEmpty && (
            <section className="cs-col cs-right">
              {showHelp && (
                <section className={`card cs-help ${flash ? (flash % 2 ? 'flash-a' : 'flash-b') : ''}`} ref={helpRef} tabIndex={-1} aria-label="Needs help">
                  <div className="cs-label">✋ Needs help</div>
                  {helpError && (
                    <div className="cs-note bad" role="alert">
                      {helpError}
                    </div>
                  )}
                  <FitList className="cs-help-list" more={(n) => `+${n} more`}>
                    {helpList.map((h) => {
                      const name = safeName(h.name)
                      const wait = waitInfo(h.at, now)
                      const ask = peerHelpers(h.where, h.companyId, ALL_LESSONS, helperList)
                      return (
                        <div key={h.uid + ':' + h.at} className={`help-row-item cs-help-row ${wait.level}`} data-fit>
                          {backend.game ? <Buddy avatar={h.avatar} size={40} /> : <span className="cs-initials big" translate="no">{initials(name)}</span>}
                          <div className="cs-help-text">
                            <div className="cs-help-name" translate="no">
                              {name}
                            </div>
                            {h.where && <div className="cs-help-where">{h.where}</div>}
                            {!hide.helpNotes && h.note && <div className="cs-help-note">“{h.note}”</div>}
                            {ask.length > 0 && (
                              <div className="cs-help-ask">
                                🙋 Ask: <span translate="no">{ask.join(', ')}</span>
                              </div>
                            )}
                          </div>
                          <div className="cs-help-side">
                            <span className={`cs-wait ${wait.level}`}>⏱ {wait.text}</span>
                            <button className="good cs-btn-sm" onClick={() => markHelped(h.uid, h.at, name)}>
                              ✓ Helped
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </FitList>
                </section>
              )}
              {showWins && (
                <section className="card cs-wins">
                  <div className="cs-label">🎉 Recent wins</div>
                  {wins.length === 0 ? (
                    <div className="cs-empty">
                      <span aria-hidden="true">🌱</span> The first win of the week is coming. Will it be yours?
                    </div>
                  ) : (
                    <FitList className="cs-wins-list">
                      {wins.map((w) => (
                        <div key={w.key} className="cs-win pop" data-fit>
                          <span className="cs-win-ic">{w.icon}</span>
                          <Logo logo={w.company.logo} size={32} />
                          <div className="cs-win-body">
                            <div className="cs-win-text">
                              <span translate="no">{w.name}</span> {w.rest}
                            </div>
                            <div className="cs-win-when">{timeAgo(w.at)}</div>
                          </div>
                        </div>
                      ))}
                    </FitList>
                  )}
                </section>
              )}
            </section>
          )}
        </div>

        {toast && (
          <div className="cs-toast pop" role="status">
            {toast}
          </div>
        )}
        {setup && (
          <SetupPanel
            cls={cls}
            board={serverBoard}
            autoLessonTitle={`${autoLesson.icon} ${autoLesson.title}`}
            bigQuestionFor={(id) => (getLesson(id) ?? autoLesson).bigQuestion ?? ''}
            onSave={(patch) => backend.updateClass(cls.id, { board: { ...boardRef.current, ...(timerNow ?? {}), ...patch } })}
            onClose={() => setSetup(false)}
          />
        )}
        {reviewOpen && <ScreenReview items={queue} companies={companies} error={reviewError} onReview={doReview} onClose={() => (setReviewOpen(false), setReviewError(''))} />}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ setup (⚙)

type BoardPatch = Pick<ClassBoard, 'goal' | 'question' | 'answer'> & { agenda: string[]; lessonId: string; questionDay: string; hide: NonNullable<ClassBoard['hide']> }

function SetupPanel({
  cls,
  board,
  autoLessonTitle,
  bigQuestionFor,
  onSave,
  onClose,
}: {
  cls: ClassRoom
  board: ClassBoard
  autoLessonTitle: string
  bigQuestionFor: (lessonId: string) => string
  onSave: (patch: BoardPatch) => Promise<void>
  onClose: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  useDialogKeys(box, onClose)
  // Yesterday's question is not carried over: the box starts blank.
  const live = customQuestionLive(board, todayYmd())
  const [goal, setGoal] = useState(board.goal ?? '')
  const [agenda, setAgenda] = useState(() => [0, 1, 2].map((i) => board.agenda?.[i] ?? ''))
  const [question, setQuestion] = useState(live ? board.question : '')
  const [answer, setAnswer] = useState(live ? (board.answer ?? '') : '')
  const [lessonId, setLessonId] = useState(board.lessonId && getLesson(board.lessonId) ? board.lessonId : '')
  const [hide, setHide] = useState<NonNullable<ClassBoard['hide']>>({ ...(board.hide ?? {}) })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const big = bigQuestionFor(lessonId)

  const done = async () => {
    setBusy(true)
    setError('')
    try {
      const q = question.trim()
      await onSave({ goal: goal.trim(), agenda: cleanAgenda(agenda), question: q, answer: q ? answer.trim() : '', lessonId, questionDay: q ? todayYmd() : '', hide })
      onClose()
    } catch {
      setError('Could not save. Try again.')
      setBusy(false)
    }
  }
  const toggle = (key: keyof NonNullable<ClassBoard['hide']>, label: string) => (
    <label className="cs-tick">
      <input type="checkbox" checked={!!hide[key]} onChange={(e) => setHide({ ...hide, [key]: e.target.checked })} />
      {label}
    </label>
  )

  return (
    <div
      className="cs-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="cs-modal cs-setup" role="dialog" aria-modal="true" aria-labelledby="cs-setup-title" ref={box} tabIndex={-1}>
        <div className="cs-modal-head">
          <h2 id="cs-setup-title">⚙ Set up the screen</h2>
          <button className="cs-x" onClick={onClose} aria-label="Close without saving">
            ✕
          </button>
        </div>
        <div className="cs-setup-grid">
          <div>
            <label className="field">
              <span>🎯 Today's mission</span>
              <textarea rows={2} maxLength={200} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Finish Loops & Timers. Done early? Do the Remix." data-autofocus />
            </label>
            <div className="field">
              <span className="cs-field-label">Steps for today (up to 3 short lines)</span>
              {agenda.map((line, i) => (
                <input key={i} value={line} maxLength={60} aria-label={`Step ${i + 1}`} placeholder={['Build steps 1 to 4', 'Test on your phone', 'Send your .aia'][i]} onChange={(e) => setAgenda(agenda.map((l, k) => (k === i ? e.target.value : l)))} />
              ))}
            </div>
            <fieldset className="cs-toggles">
              <legend>Show less</legend>
              {toggle('wins', 'Hide recent wins')}
              {toggle('experts', 'Hide ask an expert')}
              {toggle('idle', 'Hide 💤 idle markers')}
              {toggle('helpNotes', 'Hide help notes')}
            </fieldset>
          </div>
          <div>
            <label className="field">
              <span>❓ Question of the day (for today only)</span>
              <textarea rows={2} maxLength={240} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={big ? `Blank uses: ${big}` : 'Blank uses the lesson question'} />
            </label>
            <label className="field">
              <span>Answer (only shows when you tap Reveal)</span>
              <input value={answer} maxLength={240} disabled={!question.trim()} onChange={(e) => setAnswer(e.target.value)} />
            </label>
            <label className="field">
              <span>Lesson for the question and experts</span>
              <select value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
                <option value="">Automatic: the lesson most companies are on</option>
                {LESSONS_IN_ORDER.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.icon} {l.title}
                  </option>
                ))}
              </select>
              {!lessonId && <small className="cs-foot">Now: {autoLessonTitle}</small>}
            </label>
            {backend.game && (
              <div className="cs-arcade">
                <span className="cs-field-label">🎮 Arcade</span>
                <ArcadeControls classId={cls.id} cls={cls} />
              </div>
            )}
          </div>
        </div>
        {error && (
          <p className="cs-note bad" role="alert">
            {error}
          </p>
        )}
        <div className="cs-modal-foot">
          <span className="cs-foot">⏰ The clock is set on its own card.</span>
          <button className="go" disabled={busy} onClick={() => void done()}>
            ✓ Done
          </button>
        </div>
      </div>
    </div>
  )
}

/** 📅 The next two due dates, so they are on the board every day. */
function DueStrip({ cls }: { cls: ClassRoom }) {
  const today = todayYmd()
  const byDay = new Map<string, string[]>()
  for (const l of LESSONS_IN_ORDER) {
    const due = cls.assignments?.[l.id]?.due
    if (due && due >= today) byDay.set(due, [...(byDay.get(due) ?? []), l.title])
  }
  const next = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 2)
  if (!next.length) return null
  return (
    <div className="cs-due">
      {next.map(([due, titles]) => (
        <span key={due} className={`chip ${due === today ? 'warn' : ''}`}>
          📅 {dueLabel(due, today)}: {titles.length > 1 ? `${titles[0]} or ${titles.length - 1} more` : titles[0]}
        </span>
      ))}
    </div>
  )
}
