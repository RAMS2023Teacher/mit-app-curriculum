// Run with: npx tsx --test tests/hq.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Approval, Company } from '../src/types'
import { computeProgress } from '../src/lib/progress'
import { getLesson } from '../src/curriculum'
import { floorsFor, hqSummary } from '../src/lib/hq'

const PEOPLE: [string, string][] = [
  ['u1', 'Ada'],
  ['u2', 'Grace'],
]

/** A company that has finished `done` (every member passed the quiz, the build is approved). */
export function makeCompany(id: string, done: string[], choices: Record<string, string> = {}) {
  const company: Company = {
    id,
    classId: 'c1',
    name: `Company ${id}`,
    tagline: '',
    logo: { shape: 'circle', bg: '#3a5bff', fg: '#ffffff', ring: '#ffb400', icon: '🚀', initials: '', pattern: 'none' },
    memberIds: PEOPLE.map((p) => p[0]),
    memberNames: Object.fromEntries(PEOPLE),
    inviteCode: 'ABCDE',
    choices,
    quizzes: {},
    createdAt: 0,
  }
  const approvals: Approval[] = []
  done.forEach((lessonId, i) => {
    const lesson = getLesson(lessonId)
    assert.ok(lesson, `unknown lesson ${lessonId}`)
    const total = lesson.quiz.length
    company.quizzes[lessonId] = {}
    for (const [uid, name] of PEOPLE) company.quizzes[lessonId][uid] = { score: total, total, by: uid, byName: name, at: i }
    if (lesson.individual) {
      for (const [uid] of PEOPLE) approvals.push({ id: `${id}__${lessonId}__${uid}`, companyId: id, lessonId, uid, bonus: false, at: i })
    } else approvals.push({ id: `${id}__${lessonId}`, companyId: id, lessonId, bonus: false, at: i })
  })
  return { company, progress: computeProgress(company, [], approvals) }
}

const CORE_A = ['core-hello', 'core-events', 'core-variables', 'core-conditionals']
const CORE_B = ['core-loops', 'core-lists', 'core-procedures']
const MEDIA = ['media-camera', 'media-paint', 'media-sound', 'media-capstone']
const ALL_MEDIA = [...CORE_A, 'mini-sound', ...CORE_B, ...MEDIA, 'launch-day', 'solo-build']

test('a new company has only the garage, and core-hello is under construction', () => {
  const { company, progress } = makeCompany('new', [])
  const floors = floorsFor(company, progress)
  assert.equal(floors.length, 15)
  assert.equal(floors[0].kind, 'garage')
  assert.equal(floors[0].state, 'built')
  assert.equal(floors[1].lessonId, 'core-hello')
  assert.equal(floors[1].state, 'building')
  assert.ok(floors.slice(2).every((f) => f.state === 'planned'))
  const s = hqSummary(company, progress)
  assert.equal(s.built, 1)
  assert.equal(s.total, 15)
  assert.equal(s.next?.lessonId, 'core-hello')
  assert.equal(s.percent, 0)
  assert.deepEqual(s.extras, { garden: false, antenna: false })
  // Unchosen branches show generic floors.
  assert.equal(floors[5].kind, 'product')
  assert.equal(floors[5].lessonId, null)
  assert.deepEqual(floors.slice(9, 13).map((f) => f.kind), ['studio', 'studio', 'studio', 'capstone'])
  assert.ok(floors.slice(9, 13).every((f) => f.lessonId === null))
})

test('finishing lessons builds floors in order, bottom to top', () => {
  for (let n = 0; n <= ALL_MEDIA.length; n++) {
    const { company, progress } = makeCompany(`n${n}`, ALL_MEDIA.slice(0, n), { mini: 'mini-sound', path: 'media-camera' })
    const floors = floorsFor(company, progress)
    assert.equal(floors.length, 15, 'always 15 levels')
    assert.deepEqual(
      floors.map((f) => f.state),
      floors.map((_, i) => (i <= n ? 'built' : i === n + 1 ? 'building' : 'planned')),
      `after ${n} lessons`,
    )
    assert.equal(floors.filter((f) => f.state === 'building').length, n === ALL_MEDIA.length ? 0 : 1)
    const s = hqSummary(company, progress)
    assert.equal(s.built, n + 1)
    assert.equal(s.total, 15)
    assert.equal(s.built - 1, progress.completedCount)
  }
})

test('the floor order matches the lesson order', () => {
  const { company, progress } = makeCompany('order', [], { mini: 'mini-sound', path: 'media-camera' })
  assert.deepEqual(
    floorsFor(company, progress).map((f) => f.lessonId),
    [null, ...ALL_MEDIA],
  )
})

test('choosing the media path makes media floors', () => {
  const { company, progress } = makeCompany('media', [...CORE_A, 'mini-quiz', ...CORE_B], { mini: 'mini-quiz', path: 'media-camera' })
  const floors = floorsFor(company, progress)
  assert.deepEqual(floors.slice(9, 13).map((f) => f.lessonId), MEDIA)
  assert.deepEqual(floors.slice(9, 13).map((f) => f.label), ['Photo Studio', 'Art Loft', 'Sound Booth', 'Product Lab'])
  assert.deepEqual(floors.slice(9, 13).map((f) => f.kind), ['studio', 'studio', 'studio', 'capstone'])
  assert.equal(floors[9].state, 'building')
  assert.equal(floors[5].lessonId, 'mini-quiz')

  const games = makeCompany('games', [], { path: 'games-sprites' })
  assert.deepEqual(floorsFor(games.company, games.progress).slice(9, 12).map((f) => f.label), ['Arcade', 'Test Track', 'Trophy Room'])
  const tools = makeCompany('tools', [], { path: 'tools-forms' })
  assert.deepEqual(floorsFor(tools.company, tools.progress).slice(9, 12).map((f) => f.label), ['Front Desk', 'Records Room', 'Map Room'])
})

test('the penthouse is built only when launch-day is complete', () => {
  const choices = { mini: 'mini-sound', path: 'media-camera' }
  const before = makeCompany('pre', ALL_MEDIA.slice(0, 12), choices)
  const pent = floorsFor(before.company, before.progress)[13]
  assert.equal(pent.kind, 'penthouse')
  assert.equal(pent.lessonId, 'launch-day')
  assert.equal(pent.state, 'building')

  const after = makeCompany('post', ALL_MEDIA.slice(0, 13), choices)
  const floors = floorsFor(after.company, after.progress)
  assert.equal(floors[13].state, 'built')
  assert.equal(floors[14].kind, 'roof')
  assert.equal(floors[14].state, 'building')

  const all = makeCompany('all', ALL_MEDIA, choices)
  const s = hqSummary(all.company, all.progress)
  assert.equal(s.built, 15)
  assert.equal(s.next, null)
  assert.equal(s.percent, 1)
  assert.match(s.line, /^15 of 15 floors built/)
})

test('the summary line names the right next floor', () => {
  const two = makeCompany('two', CORE_A.slice(0, 2))
  assert.equal(hqSummary(two.company, two.progress).line, '3 of 15 floors built · Next: finish Variables to add The Vault')

  const fresh = makeCompany('fresh', [])
  assert.equal(hqSummary(fresh.company, fresh.progress).line, '1 of 15 floors built · Next: finish Hello, App Inventor to add the Welcome Lobby')

  const fork = makeCompany('fork', CORE_A)
  assert.equal(hqSummary(fork.company, fork.progress).line, '5 of 15 floors built · Next: choose your first product to add the Showroom')

  const loops = makeCompany('loops', [...CORE_A, 'mini-convert'], { mini: 'mini-convert' })
  assert.equal(hqSummary(loops.company, loops.progress).line, '6 of 15 floors built · Next: finish Loops & Timers to add the Engine Room')

  const studio = makeCompany('studio', [...CORE_A, 'mini-convert', ...CORE_B], { mini: 'mini-convert' })
  assert.match(hqSummary(studio.company, studio.progress).line, /^9 of 15 floors built · Next: choose your studio/)
})

test('side quests add no floor but unlock the garden and the antenna', () => {
  const { company, progress } = makeCompany('side', [...CORE_A, 'side-design', 'side-debug'])
  const s = hqSummary(company, progress)
  assert.equal(s.total, 15)
  assert.equal(s.built, 5)
  assert.deepEqual(s.extras, { garden: true, antenna: true })
  assert.ok(floorsFor(company, progress).every((f) => !f.lessonId?.startsWith('side-')))
})
