// Run with: npx tsx --test tests/due.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, daysBetween, dueLabel, dueTone, isClassDay, isLate, isYmd, monthWeeks, nextClassDay, parseYmd, shortDate, spreadDue, todayYmd, wasLate, weekdayOf, ymd } from '../src/lib/due.ts'

test('ymd uses the local day, with no UTC off-by-one', () => {
  // Late evening and just after midnight, local time: toISOString would move one of these in most time zones.
  assert.equal(ymd(new Date(2026, 11, 3, 23, 30)), '2026-12-03')
  assert.equal(ymd(new Date(2026, 11, 3, 0, 5)), '2026-12-03')
  assert.equal(ymd(new Date(2026, 0, 1, 0, 0)), '2026-01-01')
  assert.equal(todayYmd(new Date(2026, 1, 28, 23, 59)), '2026-02-28')
})

test('parseYmd round-trips and rejects bad dates', () => {
  for (const d of ['2026-12-03', '2026-03-08', '2026-11-01', '2028-02-29']) assert.equal(ymd(parseYmd(d)!), d)
  assert.equal(parseYmd('2026-02-30'), null)
  assert.equal(parseYmd(''), null)
  assert.equal(isYmd('2026-13-01'), false)
  assert.equal(isYmd('12/03/2026'), false)
})

test('addDays crosses months, years and daylight-saving changes', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(addDays('2026-03-07', 2), '2026-03-09') // US clocks change on Mar 8
  assert.equal(addDays('2026-10-31', 2), '2026-11-02') // and on Nov 1
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2)
  assert.equal(daysBetween('2026-12-10', '2026-12-03'), -7)
  assert.equal(weekdayOf('2026-12-03'), 4) // Thursday
})

test('class days skip weekends and no-school dates', () => {
  assert.equal(isClassDay('2026-12-04'), true) // Fri
  assert.equal(isClassDay('2026-12-05'), false) // Sat
  assert.equal(isClassDay('2026-12-04', [1, 3]), false)
  assert.equal(isClassDay('2026-12-04', [1, 2, 3, 4, 5], ['2026-12-04']), false)
  assert.equal(nextClassDay('2026-12-05'), '2026-12-07')
  assert.equal(nextClassDay('2026-12-04', [1, 2, 3, 4, 5], ['2026-12-04', '2026-12-07']), '2026-12-08')
  assert.equal(nextClassDay('2026-12-03', []), '2026-12-03') // a class that never meets: gives up safely
})

test('spread: one class day per lesson across weekdays', () => {
  const items = ['a', 'b', 'c', 'd'].map((id) => ({ id, periods: 3 }))
  assert.deepEqual(spreadDue(items, { start: '2026-12-03', daysPer: 1 }), {
    a: '2026-12-03', // Thu
    b: '2026-12-04', // Fri
    c: '2026-12-07', // Mon (weekend skipped)
    d: '2026-12-08',
  })
})

test('spread: each lesson takes its own periods and is due on its last day', () => {
  const out = spreadDue(
    [
      { id: 'a', periods: 2 },
      { id: 'b', periods: 3 },
      { id: 'c', periods: 1 },
    ],
    { start: '2026-12-07' },
  )
  assert.deepEqual(out, { a: '2026-12-08', b: '2026-12-11', c: '2026-12-14' })
})

test('spread: skips no-school days and starts on the first class day', () => {
  const out = spreadDue(
    [
      { id: 'a', periods: 2 },
      { id: 'b', periods: 2 },
    ],
    { start: '2026-12-19', noSchool: ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'] },
  )
  // Sat Dec 19 → starts Mon Dec 21; the next class days are Dec 28, 29, 30.
  assert.deepEqual(out, { a: '2026-12-28', b: '2026-12-30' })
})

test('spread: only the weekdays the class meets', () => {
  const out = spreadDue(
    [
      { id: 'a', periods: 2 },
      { id: 'b', periods: 2 },
    ],
    { start: '2026-12-07', meets: [1, 3] }, // Mon + Wed
  )
  assert.deepEqual(out, { a: '2026-12-09', b: '2026-12-16' })
})

test('spread: branch choices share a date, side quests take no days', () => {
  const out = spreadDue(
    [
      { id: 'core', periods: 1 },
      { id: 'side', periods: 2, free: true },
      { id: 'next', periods: 2 },
      { id: 'mini-a', periods: 2, slot: 'mini' },
      { id: 'mini-b', periods: 3, slot: 'mini' },
      { id: 'after', periods: 1 },
      { id: 'tail', periods: 1, free: true },
    ],
    { start: '2026-12-07' },
  )
  assert.equal(out.core, '2026-12-07')
  assert.equal(out.next, '2026-12-09')
  assert.equal(out.side, out.next)
  assert.equal(out['mini-a'], '2026-12-14') // 3 days (the longest choice): Thu, Fri, Mon
  assert.equal(out['mini-b'], out['mini-a'])
  assert.equal(out.after, '2026-12-15')
  assert.equal(out.tail, out.after)
})

test('spread: bad input gives nothing instead of looping', () => {
  assert.deepEqual(spreadDue([{ id: 'a', periods: 1 }], { start: '' }), {})
  assert.deepEqual(spreadDue([{ id: 'a', periods: 0 }], { start: '2026-12-07' }), { a: '2026-12-07' })
  assert.deepEqual(spreadDue([], { start: '2026-12-07' }), {})
})

test('late: the due day itself is on time', () => {
  assert.equal(isLate('2026-12-03', '2026-12-03'), false)
  assert.equal(isLate('2026-12-02', '2026-12-03'), true)
  assert.equal(isLate('2026-12-04', '2026-12-03'), false)
  assert.equal(isLate('', '2026-12-03'), false)
  assert.equal(isLate(undefined, '2026-12-03'), false)
  assert.equal(wasLate('2026-12-03', new Date(2026, 11, 3, 23, 59).getTime()), false)
  assert.equal(wasLate('2026-12-03', new Date(2026, 11, 4, 0, 1).getTime()), true)
  assert.equal(wasLate('', Date.now()), false)
})

test('tone: late, soon, ok, none', () => {
  assert.equal(dueTone('2026-12-01', '2026-12-03'), 'late')
  assert.equal(dueTone('2026-12-03', '2026-12-03'), 'soon')
  assert.equal(dueTone('2026-12-05', '2026-12-03'), 'soon')
  assert.equal(dueTone('2026-12-06', '2026-12-03'), 'ok')
  assert.equal(dueTone('', '2026-12-03'), 'none')
})

test('friendly labels', () => {
  const today = '2026-12-03'
  assert.equal(dueLabel('2026-12-11', today), 'Due Fri, Dec 11')
  assert.equal(dueLabel('2026-12-03', today), 'Due today')
  assert.equal(dueLabel('2026-12-04', today), 'Due tomorrow')
  assert.equal(dueLabel('2026-12-02', today), '1 day late')
  assert.equal(dueLabel('2026-11-30', today), '3 days late')
  assert.equal(dueLabel('2027-01-05', today), 'Due Tue, Jan 5, 2027')
  assert.equal(dueLabel('', today), 'No due date')
  assert.equal(shortDate('2026-12-12', today), 'Sat, Dec 12')
})

test('month calendar: Monday to Friday weeks', () => {
  const dec = monthWeeks(2026, 11)
  assert.equal(dec.length, 5)
  assert.deepEqual(dec[0].map((d) => d.day), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
  assert.equal(dec[0][0].inMonth, false)
  assert.equal(dec[4][4].day, '2027-01-01')
  // A month that starts on a weekend has no empty first week (Aug 2026 starts on Saturday).
  const aug = monthWeeks(2026, 7)
  assert.equal(aug[0][0].day, '2026-08-03')
  assert.ok(aug.every((w) => w.length === 5 && w.some((d) => d.inMonth)))
})
