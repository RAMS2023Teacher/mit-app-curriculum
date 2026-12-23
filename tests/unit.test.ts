// The 10-class unit: it must fit in ten 42-minute classes and still make sense to a student.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CLASS_MINUTES, UNIT_CHECK, UNIT_CLASSES, UNIT_DAYS, UNIT_FIT, fitLesson, periodsFor, requiredSteps } from '../src/curriculum/unit'
import { DIAGNOSTIC } from '../src/curriculum/diagnostic'
import { LESSONS_IN_ORDER, getLesson } from '../src/curriculum'
import { TREE } from '../src/curriculum/tree'
import { computeProgress } from '../src/lib/progress'
import { buildReport, questionsFor } from '../src/lib/diag'
import { hqSummary } from '../src/lib/hq'
import { spreadDue } from '../src/lib/due'
import type { Approval, ClassSettings, Company } from '../src/types'

const TEN: ClassSettings = { maxCompanySize: 3, quizPassPercent: 70, unit: 'ten' }
const FULL: ClassSettings = { maxCompanySize: 3, quizPassPercent: 70 }

test('ten days, each exactly one class long', () => {
  assert.deepEqual(UNIT_DAYS.map((d) => d.day), Array.from({ length: UNIT_CLASSES }, (_, i) => i + 1))
  for (const d of UNIT_DAYS) assert.equal(d.plan.reduce((n, p) => n + p.mins, 0), CLASS_MINUTES, `class ${d.day}`)
})

test('every lesson of the unit is taught on the days its steps are marked for, and no others', () => {
  for (const [id, fit] of Object.entries(UNIT_FIT)) {
    const taught = UNIT_DAYS.filter((d) => d.lessons.includes(id)).map((d) => d.day)
    assert.deepEqual(Object.values(fit.starts), taught, id)
    assert.ok(getLesson(id), id)
    assert.equal(fit.starts[0], taught[0], `${id} starts with its first step`)
  }
})

test('extra steps are left out, and the step numbers never change', () => {
  const l = getLesson('core-events')!
  assert.deepEqual(requiredSteps(l, TEN), [0, 1, 2, 4, 5])
  assert.equal(requiredSteps(l, FULL).length, l.steps.length + 1)
  const fit = fitLesson(l, TEN)
  assert.deepEqual(fit.steps.map((s) => s.title), l.steps.map((s) => s.title))
  assert.equal(fitLesson(l, FULL), l)
})

test('a step never tells students to finish a Remix that is extra', () => {
  for (const [id, f] of Object.entries(UNIT_FIT)) {
    if (!f.remixExtra) continue
    for (const s of fitLesson(getLesson(id)!, TEN).steps) assert.ok(!/(finish|do) the \**remix/i.test(`${s.short} ${s.body}`), `${id}: ${s.title}`)
  }
})

test('due dates: ten class days from the first to the last', () => {
  const items = LESSONS_IN_ORDER.filter((l) => UNIT_FIT[l.id]).map((l) => ({ id: l.id, periods: periodsFor(l, TEN), slot: TREE.find((n) => n.lessonId === l.id)!.row }))
  const due = spreadDue(items, { start: '2027-01-04' })
  assert.equal(due['core-hello'], '2027-01-05')
  assert.equal(due['mini-quiz'], due['mini-convert'])
  assert.equal(due['launch-day'], '2027-01-15') // the 10th school day
})

const company = (done: string[]): Company => ({
  id: 'c', classId: 'k', name: 'C', tagline: '', logo: {} as Company['logo'], memberIds: ['a'], memberNames: { a: 'A' }, inviteCode: '',
  choices: { mini: 'mini-sound' }, createdAt: 0,
  quizzes: Object.fromEntries(done.map((id) => [id, { a: { score: 4, total: 4, by: 'a', byName: 'A', at: 0 } }])),
})
const approvals = (done: string[]): Approval[] => done.map((id) => ({ id: `c__${id}`, companyId: 'c', lessonId: id, bonus: false, at: 0 }))

test('progress: four core lessons, one product, then straight to Launch Day', () => {
  const done = ['core-hello', 'core-events', 'core-variables', 'core-conditionals', 'mini-sound']
  const ten = computeProgress(company(done), [], approvals(done), 70, TEN)
  assert.equal(ten.position, 'launch-day')
  assert.equal(ten.requiredCount, 6)
  assert.equal(ten.completedCount, 5)
  const full = computeProgress(company(done), [], approvals(done), 70, FULL)
  assert.equal(full.position, 'core-loops')
  assert.equal(full.lessons['launch-day'].status, 'locked')
  assert.equal(full.requiredCount, 14)
  // Finished the unit: the rest of the tree is still there.
  const all = [...done, 'launch-day']
  const after = computeProgress(company(all), [], approvals(all), 70, TEN)
  assert.equal(after.completedCount, 6)
  assert.equal(after.position, 'core-loops')
})

test('switching a class to ten never lowers its XP', () => {
  const done = ['core-hello', 'core-events', 'core-variables', 'core-conditionals', 'mini-sound', 'core-loops', 'core-lists']
  assert.equal(computeProgress(company(done), [], approvals(done), 70, TEN).xp, computeProgress(company(done), [], approvals(done), 70, FULL).xp)
})

test('the short Skill Check only asks what the unit teaches, and growth is out of that many', () => {
  for (const id of UNIT_CHECK) assert.ok(DIAGNOSTIC.some((q) => q.id === id), id)
  const qs = questionsFor(TEN)
  assert.equal(qs.length, UNIT_CHECK.length)
  assert.equal(questionsFor(FULL).length, DIAGNOSTIC.length)
  for (const q of qs) assert.ok(!['Lists', 'Loops', 'Procedures', 'Sensors'].includes(q.skill), q.id)
  const right = Object.fromEntries(qs.map((q) => [q.id, q.answer]))
  const rep = buildReport([{ uid: 'a', post: { at: 1, answers: right } }], ['a'], qs)
  assert.equal(rep.avg.post, 100)
  assert.ok(rep.standards.every((s) => s.questions > 0))
})

test('the headquarters is finished on Pitch Day, and extra lessons add floors', () => {
  const done = ['core-hello', 'core-events', 'core-variables', 'core-conditionals', 'mini-sound', 'launch-day']
  const line = (d: string[]) => hqSummary(company(d), computeProgress(company(d), [], approvals(d), 70, TEN)).line
  assert.equal(line(done.slice(0, 5)), '6 of 7 floors built · Next: finish Pitch Day to add the Penthouse')
  assert.match(line(done), /^7 of 7 floors built · Headquarters complete/)
  assert.match(line([...done, 'core-loops']), /^8 of 8/)
})
