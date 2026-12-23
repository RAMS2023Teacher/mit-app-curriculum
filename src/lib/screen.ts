/**
 * Pure helpers for the projector Class Screen (src/pages/ClassScreen.tsx).
 * No React, no storage, no curriculum imports: everything comes in as plain values,
 * so it can be tested with `npx tsx --test tests/screen.test.ts`.
 */

// ---------------------------------------------------------------- stage

/** The logical size the screen is drawn at before it is scaled to the window. */
export const STAGE_W = 1600
export const STAGE_H = 900
/** Taller windows (4:3, 16:10) get a taller stage, up to this, instead of empty bars. */
export const STAGE_H_MAX = 1200
/** Below this window width the screen is a normal scrolling column. */
export const NARROW_BELOW = 900

export interface StageFit {
  narrow: boolean
  /** Logical stage height (STAGE_H … STAGE_H_MAX). */
  height: number
  scale: number
  x: number
  y: number
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function stageFit(winW: number, winH: number): StageFit {
  if (!(winW > 0) || !(winH > 0) || winW < NARROW_BELOW) return { narrow: true, height: STAGE_H, scale: 1, x: 0, y: 0 }
  const height = Math.round(clamp((STAGE_W * winH) / winW, STAGE_H, STAGE_H_MAX))
  const scale = Math.min(winW / STAGE_W, winH / height)
  return { narrow: false, height, scale, x: Math.max(0, (winW - STAGE_W * scale) / 2), y: Math.max(0, (winH - height * scale) / 2) }
}

// ---------------------------------------------------------------- focus lesson + question

/**
 * The lesson the question (and the experts list) follows.
 * `pinned` wins when it is a real lesson. Otherwise: the lesson most companies are on now.
 * Ties go to the earliest lesson in `order` (never to XP, so it cannot flip during class).
 * Fork positions ("fork:<branchId>"), unknown ids and missing positions are not counted.
 * Null when nobody is on a known lesson.
 */
export function focusLessonId(positions: readonly (string | null | undefined)[], order: readonly string[], pinned?: string | null): string | null {
  const index = new Map(order.map((id, i) => [id, i]))
  if (pinned && index.has(pinned)) return pinned
  const counts = new Map<string, number>()
  for (const p of positions) {
    if (!p || !index.has(p)) continue
    counts.set(p, (counts.get(p) ?? 0) + 1)
  }
  let best: string | null = null
  for (const [id, n] of counts) {
    if (best === null || n > counts.get(best)! || (n === counts.get(best)! && index.get(id)! < index.get(best)!)) best = id
  }
  return best
}

export interface QuestionBoard {
  question?: string
  answer?: string
  questionDay?: string
}
export interface QuestionLesson {
  title: string
  icon?: string
  bigQuestion?: string
  talk?: string
}
export interface ScreenQuestion {
  kind: 'custom' | 'lesson' | 'default'
  text: string
  /** Only a teacher's own question can have an answer to reveal. */
  answer: string
  /** "From <icon> <title>" (lesson questions only). */
  from: string
  /** The lesson's partner-talk prompt (lesson questions only). */
  talk: string
}

export const DEFAULT_QUESTION = 'What is one thing your app will do by the end of class?'

/** Is the teacher's typed question the one for today? (`today` is a local 'YYYY-MM-DD'.) */
export function customQuestionLive(board: QuestionBoard | null | undefined, today: string): boolean {
  return !!board && !!(board.question ?? '').trim() && !!board.questionDay && board.questionDay === today
}

/**
 * Today's question: the teacher's own (only on the day it was typed), else the focus lesson's
 * big question. Never a quiz item: students are graded on those.
 */
export function pickQuestion(board: QuestionBoard | null | undefined, today: string, lesson?: QuestionLesson | null): ScreenQuestion {
  if (customQuestionLive(board, today)) {
    return { kind: 'custom', text: board!.question!.trim(), answer: (board!.answer ?? '').trim(), from: '', talk: '' }
  }
  const big = (lesson?.bigQuestion ?? '').trim()
  if (lesson && big) {
    return { kind: 'lesson', text: big, answer: '', from: `${lesson.icon ? lesson.icon + ' ' : ''}${lesson.title}`, talk: (lesson.talk ?? '').trim() }
  }
  return { kind: 'default', text: DEFAULT_QUESTION, answer: '', from: '', talk: '' }
}

/** Long questions get smaller type: 'xl' | 'lg' | 'md' | 'sm'. */
export function textSize(text: string, steps: readonly [number, number, number] = [60, 110, 170]): 'xl' | 'lg' | 'md' | 'sm' {
  const n = text.trim().length
  return n <= steps[0] ? 'xl' : n <= steps[1] ? 'lg' : n <= steps[2] ? 'md' : 'sm'
}

/** Up to 3 short agenda lines: trimmed, blanks dropped. */
export function cleanAgenda(lines: readonly unknown[] | null | undefined): string[] {
  return (lines ?? [])
    .map((l) => (typeof l === 'string' ? l.trim() : ''))
    .filter(Boolean)
    .slice(0, 3)
}

// ---------------------------------------------------------------- the one clock

export const WARN_SECS = 5 * 60
export const SAVE_SECS = 3 * 60
/** An end time this far in the past is yesterday's timer: ignore it. */
export const STALE_MS = 3 * 3_600_000

export type ClockPhase = 'none' | 'counting' | 'warn' | 'over'
export interface ClockState {
  phase: ClockPhase
  /** Whole seconds left (0 when over or none). */
  left: number
  /** Show "Save your work" (3 minutes or less, not over). */
  saveNote: boolean
  /** 0–1 of the period used, or null when the start is unknown. */
  progress: number | null
  /** True when an end time was set but is too old to show. */
  stale: boolean
}

export function clockState(timerEnd: number | null | undefined, timerStart: number | null | undefined, now: number): ClockState {
  const none: ClockState = { phase: 'none', left: 0, saveNote: false, progress: null, stale: false }
  if (typeof timerEnd !== 'number' || !Number.isFinite(timerEnd) || timerEnd <= 0) return none
  if (now - timerEnd > STALE_MS) return { ...none, stale: true }
  const left = Math.max(0, Math.ceil((timerEnd - now) / 1000))
  const phase: ClockPhase = left === 0 ? 'over' : left <= WARN_SECS ? 'warn' : 'counting'
  const progress = typeof timerStart === 'number' && Number.isFinite(timerStart) && timerEnd > timerStart ? clamp((now - timerStart) / (timerEnd - timerStart), 0, 1) : null
  return { phase, left, saveNote: left > 0 && left <= SAVE_SECS, progress, stale: false }
}

/** What a screen reader hears when the clock changes state. '' = say nothing (also on first load). */
export function clockAnnounce(prev: ClockPhase | null | undefined, next: ClockPhase): string {
  if (!prev || prev === next) return ''
  if (next === 'warn' && prev === 'counting') return '5 minutes left'
  if (next === 'over') return 'Class is over'
  return ''
}

const two = (n: number) => String(n).padStart(2, '0')

/** 'h:mm:ss' at an hour or more, else 'm:ss'. */
export function formatLeft(secs: number): string {
  const s = Math.max(0, Math.floor(secs))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}

/** 12-hour clock parts, local time: { time: '2:18', ampm: 'PM' }. */
export function clockParts(ms: number): { time: string; ampm: 'AM' | 'PM' } {
  const d = new Date(ms)
  return { time: `${((d.getHours() + 11) % 12) + 1}:${two(d.getMinutes())}`, ampm: d.getHours() < 12 ? 'AM' : 'PM' }
}
export function formatTime(ms: number): string {
  const p = clockParts(ms)
  return `${p.time} ${p.ampm}`
}
/** Value for an <input type="time">: 'HH:MM', 24-hour, local. */
export function timeInputValue(ms: number): string {
  const d = new Date(ms)
  return `${two(d.getHours())}:${two(d.getMinutes())}`
}

/** "Class ends at 14:55" → today's timestamp, or a kind error when blank, bad, or already past. */
export function parseEndTime(hhmm: string, now: number): { end: number } | { error: string } {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm ?? '').trim())
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return { error: 'Pick the time class ends.' }
  const d = new Date(now)
  d.setHours(Number(m[1]), Number(m[2]), 0, 0)
  if (d.getTime() <= now) return { error: 'That time has passed today. Pick a later time.' }
  return { end: d.getTime() }
}

/** "+5 min": from the end time, or from now when the end has already passed. */
export function addMinutes(timerEnd: number | null | undefined, now: number, minutes = 5): number {
  return Math.max(typeof timerEnd === 'number' && Number.isFinite(timerEnd) ? timerEnd : 0, now) + minutes * 60_000
}

// ---------------------------------------------------------------- help

export interface WaitInfo {
  text: string
  level: 'ok' | 'amber' | 'red'
}
/** "just now" / "3 min", then "waiting 6 min" (amber, 5+) and red at 10+. */
export function waitInfo(at: number, now: number): WaitInfo {
  const mins = Math.max(0, Math.floor((now - at) / 60_000))
  const level = mins >= 10 ? 'red' : mins >= 5 ? 'amber' : 'ok'
  if (mins < 1) return { text: 'just now', level }
  return { text: level === 'ok' ? `${mins} min` : `waiting ${mins} min`, level }
}

/**
 * Which lesson a help request is about. The request's `where` text starts with the lesson
 * title ("Loops & Timers · Step 3: …"). The longest matching title wins.
 */
export function lessonFromWhere<L extends { id: string; title: string }>(where: string | null | undefined, lessons: readonly L[]): L | null {
  const w = (where ?? '').trim().toLowerCase()
  if (!w) return null
  let best: L | null = null
  for (const l of lessons) {
    const t = l.title.trim().toLowerCase()
    if (!t || !w.startsWith(t)) continue
    const next = w.charAt(t.length)
    if (next && /[a-z0-9]/.test(next)) continue // "Lists" must not match "Listsmania"
    if (!best || t.length > best.title.trim().length) best = l
  }
  return best
}

export interface HelperCompany {
  id: string
  name: string
  /** Lesson ids this company has completed. */
  completed: readonly string[]
}
/** Up to `max` OTHER companies that have finished the lesson a request is about. */
export function peerHelpers<L extends { id: string; title: string }>(
  where: string | null | undefined,
  askerCompanyId: string | null | undefined,
  lessons: readonly L[],
  companies: readonly HelperCompany[],
  max = 2,
): string[] {
  const lesson = lessonFromWhere(where, lessons)
  if (!lesson) return []
  return companies
    .filter((c) => c.id !== askerCompanyId && c.completed.includes(lesson.id))
    .slice(0, max)
    .map((c) => c.name)
}

/** Two letters for a student chip when there are no avatars. Never "undefined". */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const chars = parts.length === 1 ? [...parts[0]].slice(0, 2) : [[...parts[0]][0], [...parts[1]][0]]
  return chars.join('').toUpperCase()
}

/** A name that is always safe to show. */
export const safeName = (name: string | null | undefined, fallback = 'Student') => (typeof name === 'string' && name.trim() ? name.trim() : fallback)

// ---------------------------------------------------------------- recent wins

export interface WinLike {
  at: number
  /** The student (uid) or, for a team win, the company id. */
  who: string
  /** The company the win belongs to. */
  group: string
}
export const WIN_DAYS = 7
export const WIN_MAX = 6
export const WIN_EACH = 2

/** Newest first, last 7 days only, at most 2 per student and 2 per company, at most 6. */
export function pickWins<T extends WinLike>(wins: readonly T[], now: number, opts: { days?: number; max?: number; each?: number } = {}): T[] {
  const days = opts.days ?? WIN_DAYS
  const max = opts.max ?? WIN_MAX
  const each = opts.each ?? WIN_EACH
  const since = now - days * 86_400_000
  const seen = new Map<string, number>()
  const out: T[] = []
  for (const w of [...wins].sort((a, b) => b.at - a.at)) {
    if (out.length >= max) break
    if (!(w.at >= since) || w.at > now + 60_000) continue
    const a = seen.get('w:' + w.who) ?? 0
    const b = seen.get('g:' + w.group) ?? 0
    if (a >= each || b >= each) continue
    seen.set('w:' + w.who, a + 1)
    seen.set('g:' + w.group, b + 1)
    out.push(w)
  }
  return out
}

// ---------------------------------------------------------------- the race

const BASE_STOPS = ['👋', '⚡', '📦', '🔀', '🧪', '🔁', '📋', '🧩', '🏢', '🏢', '🏢', '🏆', '🚀', '🧗']

/** The 10-class unit: four core lessons, one product, Pitch Day. */
const UNIT_STOPS = ['👋', '⚡', '📦', '🔀', '🧪', '🚀']

/** One marker per required lesson. 14 is the course as written; other counts stretch the same strip. */
export function stopsFor(requiredCount: number): string[] {
  const n = Math.max(1, Math.min(40, Math.floor(requiredCount) || BASE_STOPS.length))
  if (n === BASE_STOPS.length) return [...BASE_STOPS]
  if (n === UNIT_STOPS.length) return [...UNIT_STOPS]
  if (n === 1) return [BASE_STOPS[BASE_STOPS.length - 1]]
  return Array.from({ length: n }, (_, i) => BASE_STOPS[Math.round((i * (BASE_STOPS.length - 1)) / (n - 1))])
}

/** 0–1 along the track. Safe when a count is missing or zero. */
export function racePct(completed: number | undefined, required: number | undefined): number {
  if (!required || !(required > 0) || !completed) return 0
  return clamp(completed / required, 0, 1)
}

export interface RaceLayout {
  cols: 1 | 2
  /** Rows per column. */
  rows: number
  rowH: number
  logo: number
  badge: number
  /** Show the row of member chips. */
  crew: boolean
  /** Show the "working on now" line. */
  now: boolean
  /** Show the strip of lesson markers above the tracks (one column only: too small in two). */
  strip: boolean
}
export const RACE_STRIP_H = 30
export const RACE_GAP = 6

/** How race rows shrink to fit `boxH` logical pixels (null = no fixed height: comfortable rows). */
export function raceLayout(count: number, boxH: number | null): RaceLayout {
  const cols: 1 | 2 = count > 8 ? 2 : 1
  const rows = Math.max(1, Math.ceil(count / cols))
  if (boxH === null || !(boxH > 0)) return { cols: 1, rows: Math.max(1, count), rowH: 76, logo: 44, badge: 30, crew: true, now: true, strip: false }
  const strip = cols === 1
  const rowH = clamp(Math.floor((boxH - (strip ? RACE_STRIP_H : 0) - RACE_GAP * (rows - 1)) / rows), 28, 104)
  return { cols, rows, rowH, logo: clamp(Math.round(rowH * 0.6), 22, 50), badge: cols === 2 ? 0 : clamp(Math.round(rowH * 0.42), 18, 32), crew: rowH >= 74, now: rowH >= 42, strip }
}

/** Company names shrink before they ellipsise: '' | 'sm' | 'xs'. */
export function nameSize(name: string, tight = false): '' | 'sm' | 'xs' {
  const n = [...(name ?? '')].length + (tight ? 6 : 0)
  return n <= 14 ? '' : n <= 21 ? 'sm' : 'xs'
}

// ---------------------------------------------------------------- work review

export const SEND_BACK_REASONS = ['Test it again and fix the bug', 'A required part is missing', 'Add the remix', 'Show me in person'] as const

/** "7 of 8 checks passed", or '' when there is nothing to count. */
export function checkSummary(checks: readonly { passed: boolean }[] | null | undefined): string {
  if (!checks || checks.length === 0) return ''
  const ok = checks.filter((c) => c.passed).length
  return `${ok} of ${checks.length} ${checks.length === 1 ? 'check' : 'checks'} passed`
}

export const isWebLink = (link: string | null | undefined): link is string => typeof link === 'string' && /^https?:\/\/\S+$/i.test(link.trim())

/** Pending work, oldest first, without the ones reviewed a moment ago. */
export function reviewQueue<S extends { id: string; status: string; submittedAt: number }>(subs: readonly S[] | null | undefined, justReviewed: (id: string) => boolean = () => false): S[] {
  return (subs ?? []).filter((s) => s.status === 'pending' && !justReviewed(s.id)).sort((a, b) => a.submittedAt - b.submittedAt)
}
