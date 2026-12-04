import test from 'node:test'
import assert from 'node:assert/strict'
import { DIAGNOSTIC, DIAG_STANDARDS } from '../src/curriculum/diagnostic'
import { getStandard } from '../src/curriculum/standards'
import { ALIGNMENT } from '../src/curriculum/alignment'
import { buildReport, reportCsv, scoreOf, shuffled, targetFor } from '../src/lib/diag'

const right = (ids: string[]) => ({ at: 1, answers: Object.fromEntries(DIAGNOSTIC.map((q) => [q.id, ids.includes(q.id) ? q.answer : -1])) })
const all = DIAGNOSTIC.map((q) => q.id)

test('every Skill Check question is well formed and tied to a taught standard', () => {
  const taught = new Set(Object.values(ALIGNMENT).flat().map((a) => a.code))
  assert.equal(new Set(all).size, DIAGNOSTIC.length)
  for (const q of DIAGNOSTIC) {
    assert.match(q.id, /^[a-z0-9-]{1,24}$/)
    assert.ok(getStandard(q.standard), q.standard)
    assert.ok(taught.has(q.standard), q.standard + ' has no lesson')
    assert.ok(q.choices.length >= 3 && q.answer >= 0 && q.answer < q.choices.length)
    assert.equal(new Set(q.choices).size, q.choices.length)
    assert.ok(!/—/.test(q.q + q.choices.join('') + q.tip))
  }
  for (const code of DIAG_STANDARDS) assert.ok(DIAGNOSTIC.filter((q) => q.standard === code).length >= 2, code)
})

test('scores, targets and a steady shuffle', () => {
  assert.equal(scoreOf(right(all.slice(0, 7))), 7)
  assert.equal(scoreOf(undefined), 0)
  assert.equal(targetFor(8, 24), 16)
  assert.equal(targetFor(23, 24), 20) // 80% of 24 is 19.2, so 20 questions
  assert.equal(targetFor(24, 24), 20)
  assert.equal(targetFor(0, 10), 3) // 30 points of growth
  assert.equal(targetFor(6, 10), 8) // 80% is exactly 8 of 10
  assert.deepEqual(shuffled([1, 2, 3, 4, 5], 'a'), shuffled([1, 2, 3, 4, 5], 'a'))
  assert.deepEqual([...shuffled(all, 'x')].sort(), [...all].sort())
  assert.notDeepEqual(shuffled(all, 'ava-pre'), shuffled(all, 'ava-post'))
})

test('the class report compares the same students and flags weak standards', () => {
  const dQs = DIAGNOSTIC.filter((q) => q.standard === '6-8.CT.d.2').map((q) => q.id)
  const rest = all.filter((id) => !dQs.includes(id))
  const rep = buildReport(
    [
      { uid: 'a', pre: right(rest.slice(0, 6)), post: right(rest) }, // grew everywhere but procedures
      { uid: 'b', pre: right(all) }, // perfect before, absent after
      { uid: 'gone', pre: right([]), post: right([]) }, // left the class
    ],
    ['a', 'b', 'c'],
  )
  assert.deepEqual(rep.taken, { pre: 2, post: 1, both: 1 })
  assert.equal(rep.avg.matchedPre, 25)
  assert.equal(rep.avg.matchedPost, Math.round((rest.length / all.length) * 100))
  const proc = rep.standards.find((s) => s.code === '6-8.CT.d.2')!
  assert.equal(proc.post, 0)
  assert.equal(proc.flag, 'reteach')
  assert.equal(proc.change, 0) // student b's perfect "before" is not counted against the "after"
  const a = rep.students.find((s) => s.uid === 'a')!
  assert.deepEqual([a.pre, a.post, a.growth, a.target, a.met], [6, rest.length, rest.length - 6, 14, true])
  assert.deepEqual(rep.students.find((s) => s.uid === 'c'), { uid: 'c', pre: null, post: null, growth: null, target: null, met: null })
  assert.equal(rep.met, 1)
  const item = rep.items.find((i) => i.q.id === dQs[0])!
  assert.equal(item.unsure, 100)
  const csv = reportCsv(rep, { a: 'Ava R.', b: 'Ben, K.' })
  assert.match(csv, /"Ben, K\."/)
  assert.match(csv, /6-8\.CT\.d\.2/)
})
