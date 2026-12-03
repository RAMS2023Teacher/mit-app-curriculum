// Run with: npx tsx --test tests/screen.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_QUESTION,
  addMinutes,
  checkSummary,
  cleanAgenda,
  clockAnnounce,
  clockParts,
  clockState,
  customQuestionLive,
  focusLessonId,
  formatLeft,
  formatTime,
  initials,
  isWebLink,
  lessonFromWhere,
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
} from '../src/lib/screen.ts'

const ORDER = ['hello', 'events', 'variables', 'loops', 'lists']
const MIN = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000

test('focus lesson: the lesson most companies are on', () => {
  assert.equal(focusLessonId(['events', 'loops', 'loops'], ORDER), 'loops')
  assert.equal(focusLessonId(['events'], ORDER), 'events')
})

test('focus lesson: ties go to the earliest lesson in tree order, whatever the company order', () => {
  assert.equal(focusLessonId(['loops', 'events', 'loops', 'events'], ORDER), 'events')
  assert.equal(focusLessonId(['events', 'loops', 'events', 'loops'], ORDER), 'events')
  assert.equal(focusLessonId(['lists', 'hello'], ORDER), 'hello')
})

test('focus lesson: empty class, unknown positions and forks', () => {
  assert.equal(focusLessonId([], ORDER), null)
  assert.equal(focusLessonId([undefined, null, '', 'not-a-lesson'], ORDER), null)
  assert.equal(focusLessonId(['fork:mini', 'fork:mini', 'fork:nope', 'lists'], ORDER), 'lists')
  assert.equal(focusLessonId(['fork:path'], ORDER), null)
})

test('focus lesson: a pinned lesson wins, a bad pin is ignored', () => {
  assert.equal(focusLessonId(['loops', 'loops'], ORDER, 'hello'), 'hello')
  assert.equal(focusLessonId(['loops', 'loops'], ORDER, 'gone'), 'loops')
  assert.equal(focusLessonId(['loops'], ORDER, ''), 'loops')
  assert.equal(focusLessonId([], ORDER, 'lists'), 'lists')
})

const LESSON = { title: 'Loops & Timers', icon: '🔁', bigQuestion: 'How does an app do one thing many times?', talk: 'Where have you seen a countdown?' }

test('question: the custom question shows only on the day it was typed', () => {
  const board = { question: ' Why stop a timer? ', answer: ' So it ends. ', questionDay: '2026-12-03' }
  const q = pickQuestion(board, '2026-12-03', LESSON)
  assert.deepEqual(q, { kind: 'custom', text: 'Why stop a timer?', answer: 'So it ends.', from: '', talk: '' })
  assert.equal(customQuestionLive(board, '2026-12-03'), true)
  // Yesterday's question never lingers.
  const next = pickQuestion(board, '2026-12-04', LESSON)
  assert.equal(next.kind, 'lesson')
  assert.equal(next.text, LESSON.bigQuestion)
  assert.equal(next.answer, '') // a lesson question never has an answer to reveal
  // No day saved (an old board) and blank text are not live.
  assert.equal(pickQuestion({ question: 'Old?', answer: 'x' }, '2026-12-03', LESSON).kind, 'lesson')
  assert.equal(pickQuestion({ question: '   ', questionDay: '2026-12-03' }, '2026-12-03', LESSON).kind, 'lesson')
  assert.equal(customQuestionLive(null, '2026-12-03'), false)
})

test('question: the lesson big question, with where it is from and the talk prompt', () => {
  const q = pickQuestion({ question: '' }, '2026-12-03', LESSON)
  assert.deepEqual(q, { kind: 'lesson', text: LESSON.bigQuestion, answer: '', from: '🔁 Loops & Timers', talk: LESSON.talk })
})

test('question: a lesson with no big question, or no lesson at all, still gives a question', () => {
  for (const l of [{ title: 'X' }, { title: 'X', bigQuestion: '  ' }, null, undefined]) {
    const q = pickQuestion(null, '2026-12-03', l)
    assert.equal(q.kind, 'default')
    assert.equal(q.text, DEFAULT_QUESTION)
    assert.equal(q.from, '')
  }
})

test('long text gets smaller type', () => {
  assert.equal(textSize('Short?'), 'xl')
  assert.equal(textSize('x'.repeat(61)), 'lg')
  assert.equal(textSize('x'.repeat(111)), 'md')
  assert.equal(textSize('x'.repeat(171)), 'sm')
  assert.deepEqual(cleanAgenda([' Build ', '', 'Test', 'Send', 'Extra', 5]), ['Build', 'Test', 'Send'])
  assert.deepEqual(cleanAgenda(undefined), [])
})

test('clock: none, counting, warn, save note, over, stale', () => {
  const now = 1_800_000_000_000
  assert.equal(clockState(null, null, now).phase, 'none')
  assert.equal(clockState(undefined, undefined, now).phase, 'none')
  assert.equal(clockState(Number.NaN, null, now).phase, 'none')

  const counting = clockState(now + 37 * MIN, now - 13 * MIN, now)
  assert.deepEqual(counting, { phase: 'counting', left: 37 * 60, saveNote: false, progress: 0.26, stale: false })

  assert.equal(clockState(now + 5 * MIN + 1000, null, now).phase, 'counting')
  const warn = clockState(now + 5 * MIN, null, now)
  assert.equal(warn.phase, 'warn')
  assert.equal(warn.saveNote, false)
  assert.equal(warn.progress, null)
  assert.equal(clockState(now + 3 * MIN + 1000, null, now).saveNote, false)
  assert.equal(clockState(now + 3 * MIN, null, now).saveNote, true)
  assert.equal(clockState(now + 500, null, now).left, 1) // never shows 0:00 early

  const over = clockState(now, now - HOUR, now)
  assert.deepEqual(over, { phase: 'over', left: 0, saveNote: false, progress: 1, stale: false })
  assert.equal(clockState(now - 2 * HOUR, null, now).phase, 'over')
  // More than 3 hours ago is yesterday's timer.
  const stale = clockState(now - 3 * HOUR - 1, now - 4 * HOUR, now)
  assert.equal(stale.phase, 'none')
  assert.equal(stale.stale, true)
})

test('clock: only state changes are announced, and never on first load', () => {
  assert.equal(clockAnnounce(null, 'warn'), '')
  assert.equal(clockAnnounce(null, 'over'), '')
  assert.equal(clockAnnounce('counting', 'counting'), '')
  assert.equal(clockAnnounce('counting', 'warn'), '5 minutes left')
  assert.equal(clockAnnounce('warn', 'over'), 'Class is over')
  assert.equal(clockAnnounce('counting', 'over'), 'Class is over')
  assert.equal(clockAnnounce('none', 'warn'), '') // a 5-minute timer was just set: nothing to warn about
  assert.equal(clockAnnounce('over', 'counting'), '')
  assert.equal(clockAnnounce('warn', 'none'), '')
})

test('clock: formatting', () => {
  assert.equal(formatLeft(0), '0:00')
  assert.equal(formatLeft(59), '0:59')
  assert.equal(formatLeft(600), '10:00')
  assert.equal(formatLeft(3599), '59:59')
  assert.equal(formatLeft(3600), '1:00:00')
  assert.equal(formatLeft(3725), '1:02:05')
  assert.equal(formatLeft(-5), '0:00')
  assert.deepEqual(clockParts(new Date(2026, 11, 3, 14, 5).getTime()), { time: '2:05', ampm: 'PM' })
  assert.equal(formatTime(new Date(2026, 11, 3, 0, 7).getTime()), '12:07 AM')
  assert.equal(formatTime(new Date(2026, 11, 3, 12, 0).getTime()), '12:00 PM')
  assert.equal(timeInputValue(new Date(2026, 11, 3, 9, 5).getTime()), '09:05')
})

test('clock: "class ends at" must be later today', () => {
  const now = new Date(2026, 11, 3, 14, 18, 30).getTime()
  assert.deepEqual(parseEndTime('14:55', now), { end: new Date(2026, 11, 3, 14, 55, 0, 0).getTime() })
  for (const bad of ['14:18', '09:00', '', 'soon', '25:00', '12:75']) {
    const r = parseEndTime(bad, now)
    assert.ok('error' in r && r.error.length > 0, bad)
  }
  assert.match((parseEndTime('09:00', now) as { error: string }).error, /passed/)
})

test('clock: +5 min counts from the end, or from now when it has passed', () => {
  const now = 1_800_000_000_000
  assert.equal(addMinutes(now + 10 * MIN, now), now + 15 * MIN)
  assert.equal(addMinutes(now - 10 * MIN, now), now + 5 * MIN)
  assert.equal(addMinutes(null, now), now + 5 * MIN)
})

test('help: wait time text and colour', () => {
  const now = 1_800_000_000_000
  assert.deepEqual(waitInfo(now - 20_000, now), { text: 'just now', level: 'ok' })
  assert.deepEqual(waitInfo(now - 3 * MIN, now), { text: '3 min', level: 'ok' })
  assert.deepEqual(waitInfo(now - 5 * MIN, now), { text: 'waiting 5 min', level: 'amber' })
  assert.deepEqual(waitInfo(now - 12 * MIN - 5000, now), { text: 'waiting 12 min', level: 'red' })
  assert.deepEqual(waitInfo(now + 5000, now), { text: 'just now', level: 'ok' }) // clock skew
})

const LESSONS = [
  { id: 'lists', title: 'Lists' },
  { id: 'loops', title: 'Loops & Timers' },
  { id: 'lists2', title: 'Lists & Pickers' },
]

test('help: the lesson a request is about', () => {
  assert.equal(lessonFromWhere('Loops & Timers · Step 3: The timer loop', LESSONS)?.id, 'loops')
  assert.equal(lessonFromWhere('loops & timers', LESSONS)?.id, 'loops')
  assert.equal(lessonFromWhere('Lists · Quiz', LESSONS)?.id, 'lists')
  assert.equal(lessonFromWhere('Lists & Pickers · Build', LESSONS)?.id, 'lists2') // the longest title wins
  assert.equal(lessonFromWhere('Listsmania · Build', LESSONS), null)
  assert.equal(lessonFromWhere('My company page', LESSONS), null)
  assert.equal(lessonFromWhere('', LESSONS), null)
  assert.equal(lessonFromWhere(undefined, LESSONS), null)
})

test('help: up to 2 OTHER companies that finished that lesson', () => {
  const cos = [
    { id: 'a', name: 'Orbit Apps', completed: ['lists', 'loops'] },
    { id: 'b', name: 'ByteSize Tools', completed: ['loops'] },
    { id: 'c', name: 'Pixel Pirates', completed: ['loops'] },
    { id: 'd', name: 'Neon Llama', completed: [] },
    { id: 'e', name: 'Snap Studio', completed: ['loops'] },
  ]
  assert.deepEqual(peerHelpers('Loops & Timers · Step 3', 'b', LESSONS, cos), ['Orbit Apps', 'Pixel Pirates'])
  assert.deepEqual(peerHelpers('Loops & Timers · Step 3', null, LESSONS, cos), ['Orbit Apps', 'ByteSize Tools'])
  assert.deepEqual(peerHelpers('Lists · Step 1', 'a', LESSONS, cos), []) // only the asker has done it
  assert.deepEqual(peerHelpers('The dashboard', 'b', LESSONS, cos), [])
  assert.deepEqual(peerHelpers('Loops & Timers', 'd', LESSONS, cos, 3), ['Orbit Apps', 'ByteSize Tools', 'Pixel Pirates'])
})

test('names are always safe to show', () => {
  assert.equal(safeName(undefined), 'Student')
  assert.equal(safeName('  '), 'Student')
  assert.equal(safeName(' Eli R. '), 'Eli R.')
  assert.equal(safeName(null, 'A company'), 'A company')
  assert.equal(initials('Eli R.'), 'ER')
  assert.equal(initials('sam'), 'SA')
  assert.equal(initials(undefined), '?')
})

test('wins: last 7 days, newest first, at most 2 per student and per company, at most 6', () => {
  const now = 1_800_000_000_000
  const w = (id: string, who: string, group: string, ago: number) => ({ id, who, group, at: now - ago })
  const wins = [
    w('old', 'u9', 'c9', 8 * DAY),
    w('edge', 'u8', 'c8', 7 * DAY),
    w('a1', 'u1', 'c1', 1 * HOUR),
    w('a2', 'u1', 'c1', 2 * HOUR),
    w('a3', 'u1', 'c1', 3 * HOUR), // third for the same student
    w('b1', 'u2', 'c1', 4 * HOUR), // third for the same company
    w('c1', 'u3', 'c2', 5 * HOUR),
    w('d1', 'u4', 'c3', 6 * HOUR),
    w('e1', 'c4', 'c4', 7 * HOUR), // a team win
    w('future', 'u5', 'c5', -DAY),
  ]
  assert.deepEqual(pickWins(wins, now).map((x) => x.id), ['a1', 'a2', 'c1', 'd1', 'e1', 'edge'])
  assert.deepEqual(pickWins(wins, now, { max: 2 }).map((x) => x.id), ['a1', 'a2'])
  assert.deepEqual(pickWins([], now), [])
  const many = Array.from({ length: 20 }, (_, i) => w('m' + i, 'u' + i, 'c' + i, i * MIN))
  assert.equal(pickWins(many, now).length, 6)
  assert.equal(pickWins(many, now)[0].id, 'm0')
})

test('race: markers and track come from the number of required lessons', () => {
  assert.equal(stopsFor(14).length, 14)
  assert.equal(stopsFor(14)[0], '👋')
  assert.equal(stopsFor(10).length, 10)
  assert.equal(stopsFor(10)[9], '🧗')
  assert.equal(stopsFor(20).length, 20)
  assert.equal(stopsFor(1).length, 1)
  assert.equal(stopsFor(0).length, 14)
  assert.equal(racePct(7, 14), 0.5)
  assert.equal(racePct(20, 14), 1)
  assert.equal(racePct(3, 0), 0)
  assert.equal(racePct(undefined, undefined), 0)
})

test('race: rows shrink to fit, two columns over 8 companies', () => {
  const five = raceLayout(5, 520)
  assert.equal(five.cols, 1)
  assert.equal(five.crew, true)
  assert.equal(five.strip, true)
  assert.ok(five.rowH * 5 + 30 + 6 * 4 <= 520)
  const eight = raceLayout(8, 420)
  assert.equal(eight.cols, 1)
  assert.equal(eight.crew, false) // the crew row goes first
  assert.ok(eight.rowH * 8 + 30 + 6 * 7 <= 420)
  const twelve = raceLayout(12, 450)
  assert.deepEqual([twelve.cols, twelve.rows, twelve.strip, twelve.badge], [2, 6, false, 0])
  assert.ok(twelve.rowH * 6 + 6 * 5 <= 450)
  assert.ok(twelve.logo < five.logo)
  const thirty = raceLayout(30, 450)
  assert.equal(thirty.rows, 15)
  assert.equal(thirty.now, false)
  assert.equal(raceLayout(0, 400).rows, 1)
  // No fixed height (the small-window page): comfortable rows in one column.
  assert.deepEqual([raceLayout(12, null).cols, raceLayout(12, null).crew], [1, true])
  assert.equal(nameSize('Zap'), '')
  assert.equal(nameSize('Team Moonlight Mak'), 'sm')
  assert.equal(nameSize('The Incredible Code Wizards'), 'xs')
  assert.equal(nameSize('Pixel Pirates', true), 'sm')
})

test('stage: 1600 x 900 scaled to the window, a scrolling page when small', () => {
  assert.deepEqual(stageFit(1600, 900), { narrow: false, height: 900, scale: 1, x: 0, y: 0 })
  assert.equal(stageFit(1280, 720).scale, 0.8)
  assert.equal(stageFit(1920, 1080).scale, 1.2)
  const chromebook = stageFit(1366, 768)
  assert.equal(chromebook.height, 900)
  assert.ok(1600 * chromebook.scale <= 1366 + 0.01 && 900 * chromebook.scale <= 768 + 0.01)
  const tall = stageFit(1024, 768) // 4:3: a taller stage, not empty bars
  assert.equal(tall.height, 1200)
  assert.equal(tall.scale, 0.64)
  const wide = stageFit(2560, 1080)
  assert.equal(wide.scale, 1.2)
  assert.equal(wide.x, 320)
  assert.equal(stageFit(899, 700).narrow, true)
  assert.equal(stageFit(390, 844).narrow, true)
  assert.equal(stageFit(900, 600).narrow, false)
})

test('review: summary, links and the queue', () => {
  assert.equal(checkSummary([{ passed: true }, { passed: false }, { passed: true }]), '2 of 3 checks passed')
  assert.equal(checkSummary([{ passed: true }]), '1 of 1 check passed')
  assert.equal(checkSummary([]), '')
  assert.equal(checkSummary(null), '')
  assert.equal(isWebLink('https://ai2.appinventor.mit.edu/x'), true)
  assert.equal(isWebLink('javascript:alert(1)'), false)
  assert.equal(isWebLink(''), false)
  assert.equal(isWebLink('see my file'), false)
  const subs = [
    { id: 'new', status: 'pending', submittedAt: 30 },
    { id: 'done', status: 'approved', submittedAt: 5 },
    { id: 'old', status: 'pending', submittedAt: 10 },
    { id: 'back', status: 'returned', submittedAt: 1 },
    { id: 'mid', status: 'pending', submittedAt: 20 },
  ]
  assert.deepEqual(reviewQueue(subs).map((s) => s.id), ['old', 'mid', 'new'])
  assert.deepEqual(reviewQueue(subs, (id) => id === 'old').map((s) => s.id), ['mid', 'new'])
  assert.deepEqual(reviewQueue(undefined), [])
})
