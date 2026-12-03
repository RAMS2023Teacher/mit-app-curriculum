// Fewer trips and fewer sheet reads: batch, the data sent with the page, the per-user caches,
// assignments (with and without Google Classroom) and translation. Checked through the real server (apps-script/Code.gs).
process.env.TZ = 'America/New_York' // due dates are "11:59 PM where the school is"
const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('vm')
const { createMock } = require('./gas-mock.cjs')

const T = 'teacher@holliston.k12.ma.us'
const T2 = 'other.teacher@holliston.k12.ma.us'
const A = 'ava@holliston.k12.ma.us'
const B = 'ben@holliston.k12.ma.us'
const X = 'stranger@holliston.k12.ma.us'
const BUSY = /BUSY:/

function setup() {
  const m = createMock()
  m.call(T, 'me'); m.call(T, 'setName', 'Mr. P'); m.call(T, 'setRole', 'teacher')
  const cls = m.call(T, 'createClass', 'Period 1')
  const a = m.call(A, 'me'); m.call(A, 'setName', 'Ava R.'); m.call(A, 'setRole', 'student'); m.call(A, 'joinClass', cls.joinCode)
  const b = m.call(B, 'me'); m.call(B, 'setName', 'Ben K.'); m.call(B, 'setRole', 'student'); m.call(B, 'joinClass', cls.joinCode)
  return { m, cls, a, b }
}
/** Every kind of read from the sheet. */
const reads = (m) => m.count.opens + m.count.nameReads + m.count.cellReads + m.count.spanReads

// ---------------------------------------------------------------- batch

test('batch: several reads in one trip, each with its own answer', () => {
  const { m, cls, a } = setup()
  const out = m.call(A, 'batch', [['me'], ['myClasses'], ['snapshot', [cls.id]], ['player', [cls.id]], ['desk', [cls.id]], ['myInvest', [cls.id]]])
  assert.equal(out.length, 6)
  assert.equal(out[0].ok.uid, a.uid)
  assert.equal(out[1].ok[0].id, cls.id)
  assert.equal(out[2].ok.members.length, 2)
  assert.equal(out[3].ok.uid, a.uid)
  assert.deepEqual(out[4].ok, { mine: null })
  assert.deepEqual(out[5].ok, {})
  assert.deepEqual(m.call(A, 'batch', []), [])
  assert.deepEqual(m.call(A, 'batch'), [])
})

test('batch: the calls share one view of the data (the sheet is opened and indexed once)', () => {
  const { m, cls } = setup()
  m.call(A, 'earn', cls.id, [{ t: 'step', lesson: 'core-hello', i: 0 }])
  m.clearCache(); m.resetCounts()
  m.call(A, 'me'); m.call(A, 'myClasses'); m.call(A, 'player', cls.id)
  const apart = { ...m.count }
  m.clearCache(); m.resetCounts()
  const out = m.call(A, 'batch', [['me'], ['myClasses'], ['player', [cls.id]]])
  assert.ok(out.every((r) => r.ok))
  assert.equal(m.count.opens, 1)
  assert.equal(m.count.nameReads, 1)
  assert.equal(m.count.cellReads, 3) // the user, the class, the player: each read once
  assert.ok(apart.opens === 3 && apart.nameReads === 3 && apart.cellReads === 4, JSON.stringify(apart))
  assert.equal(m.count.writes + m.count.appends + m.count.deletes, 0)
})

test('batch: a write (or anything that is not a plain read) is refused for that call only, and nothing is saved', () => {
  const { m, cls, a } = setup()
  const before = JSON.stringify(m.rows()); m.resetCounts()
  const out = m.call(A, 'batch', [
    ['setName', ['Hacker']],
    ['me'],
    ['earn', [cls.id, [{ t: 'step', lesson: 'core-hello', i: 0 }]]],
    ['arcadeClass', [cls.id, 'open', 60]],
    ['translate', ['pt', ['Hello']]],
    ['roundClose', [cls.id, 'x']],
    ['batch', [[['me']]]],
    ['nope'],
    ['constructor'],
    null,
    ['player', [cls.id]],
  ])
  for (const i of [0, 2, 3, 4, 5, 6, 7, 8]) assert.deepEqual(out[i], { err: 'Only reads can be batched.' }, 'call ' + i)
  assert.ok(out[9].err)
  assert.equal(out[1].ok.name, 'Ava R.')
  assert.equal(out[10].ok.uid, a.uid)
  assert.equal(out[10].ok.xp, 0)
  assert.equal(JSON.stringify(m.rows()), before)
  assert.equal(m.count.writes + m.count.appends + m.count.deletes + m.count.translations, 0)
})

test('batch: one failing call does not break the others, and permissions still apply to each', () => {
  const { m, cls } = setup()
  m.call(X, 'me')
  const out = m.call(X, 'batch', [['snapshot', [cls.id]], ['me'], ['dataInfo'], ['idle', [cls.id, true]], ['myClasses'], ['desk', ['nope']]])
  assert.match(out[0].err, /not in this class/)
  assert.equal(out[1].ok.email, X)
  assert.match(out[2].err, /Only teachers/)
  assert.match(out[3].err, /not in this class/)
  assert.deepEqual(out[4].ok, [])
  assert.match(out[5].err, /Class not found/)
  assert.ok(!JSON.stringify(out).includes('ava@') && !JSON.stringify(out).includes('Ava R.'))
})

test('batch: at most 12 calls; reads in a batch take no lock', () => {
  const { m, cls } = setup()
  const calls = (n) => Array.from({ length: n }, () => ['player', [cls.id]])
  assert.equal(m.call(A, 'batch', calls(12)).length, 12)
  assert.throws(() => m.call(A, 'batch', calls(13)), /Too many at once/)
  m.fail.lock = 1
  assert.ok(m.call(A, 'batch', [['me'], ['snapshot', [cls.id]]]).every((r) => r.ok))
  assert.equal(m.fail.lock, 1) // the lock was never asked for
  m.fail.lock = 0
})

test('batch: a first-ever visit inside a batch creates the account once', () => {
  const { m } = setup()
  const out = m.call(X, 'batch', [['me'], ['myClasses'], ['me']])
  assert.equal(out[0].ok.email, X)
  assert.equal(out[0].ok.role, null)
  assert.deepEqual(out[1].ok, [])
  assert.equal(m.rows().filter((r) => r[0] === 'users/' + out[0].ok.uid).length, 1)
})

// ---------------------------------------------------------------- the data sent with the page

test('boot: a signed-in teacher gets me + classes with the page (no class summary)', () => {
  const { m, cls } = setup()
  const { html, boot } = m.page(T)
  assert.ok(html.includes('<head><script>window.__BOOT='))
  assert.equal(boot.me.email, T)
  assert.equal(boot.me.canTeach, true)
  assert.deepEqual(boot.classes.map((c) => c.id), [cls.id])
  assert.ok(boot.at > 0)
  assert.ok(!('snapshot' in boot) && !('player' in boot) && !('error' in boot))
})

test('boot: a student in exactly one class also gets that class and their own player; never an email of anyone else', () => {
  const { m, cls, a } = setup()
  m.call(A, 'earn', cls.id, [{ t: 'step', lesson: 'core-hello', i: 0 }])
  m.clearCache()
  const { boot } = m.page(A)
  assert.equal(boot.cid, cls.id)
  assert.equal(boot.me.uid, a.uid)
  assert.equal(boot.snapshot.cls.id, cls.id)
  assert.equal(boot.snapshot.members.length, 2)
  assert.equal(boot.player.uid, a.uid)
  assert.equal(boot.player.xp, 10)
  assert.equal(boot.me.email, A)
  delete boot.me
  assert.ok(!JSON.stringify(boot).includes('@'), 'no emails in the class data')
  // The same answers as asking one at a time.
  assert.deepEqual(boot.snapshot, m.call(A, 'snapshot', cls.id))
  assert.deepEqual(boot.player, m.call(A, 'player', cls.id))
})

test('boot: no class summary for a student with no class, or with two', () => {
  const { m, cls } = setup()
  let boot = m.page(X).boot
  assert.equal(boot.me.role, null)
  assert.deepEqual(boot.classes, [])
  assert.ok(!('snapshot' in boot))
  const second = m.call(T, 'createClass', 'Period 2')
  m.call(A, 'joinClass', second.joinCode)
  boot = m.page(A).boot
  assert.deepEqual(boot.classes.map((c) => c.id).sort(), [cls.id, second.id].sort())
  assert.ok(!('snapshot' in boot) && !('cid' in boot))
})

test('boot: problems arrive as { error }, and the page is still served', () => {
  const { m } = setup()
  let r = m.page('')
  assert.match(r.boot.error, /Please sign in/)
  assert.ok(r.html.length > 1000)
  assert.deepEqual(Object.keys(r.boot).sort(), ['at', 'error'])
  assert.match(m.page('someone@gmail.com').boot.error, /Please use your @holliston/)
  m.clearCache(); m.fail.open = 99
  r = m.page(A)
  m.fail.open = 0
  assert.match(r.boot.error, BUSY)
  assert.ok(!('me' in r.boot))
  assert.equal(m.count.creates, 1) // a failed boot never makes new storage
})

test('boot: text typed by students cannot break out of the script tag', () => {
  const { m, cls } = setup()
  m.call(B, 'setName', '</script><script>alert(1)//')
  m.call(B, 'createCompany', cls.id, { name: '</script><img src=x>', tagline: '<!-- $& $1  ', logo: {} })
  const { html, boot } = m.page(B)
  const tag = html.slice(html.indexOf('<script>window.__BOOT='), html.indexOf('</script>') + 9)
  assert.ok(!tag.slice(8, -9).includes('<'), 'no "<" inside the data')
  assert.equal(boot.me.name, '</script><script>alert(1)//')
  assert.equal(boot.snapshot.companies[0].tagline, '<!-- $& $1  ')
})

// ---------------------------------------------------------------- per-user caches

test('who: cache: a second "me" reads nothing; a new name or role shows at once', () => {
  const { m } = setup()
  m.clearCache(); m.call(A, 'me'); m.resetCounts()
  assert.equal(m.call(A, 'me').name, 'Ava R.')
  assert.equal(reads(m), 0)
  m.call(A, 'setName', 'Ava Q.')
  assert.equal(m.call(A, 'me').name, 'Ava Q.')
  m.call(B, 'me'); m.call(B, 'setName', 'Benny')
  assert.equal(m.call(A, 'me').name, 'Ava Q.') // someone else's change does not touch mine
  assert.equal(m.call(B, 'me').name, 'Benny')
  // The cache is forgotten after 2 minutes.
  m.resetCounts(); m.advance(121 * 1000); m.call(A, 'me')
  assert.ok(reads(m) > 0)
})

test('who: cache is per person: nobody is ever handed someone else\'s account', () => {
  const { m, a, b } = setup()
  assert.equal(m.call(A, 'me').uid, a.uid)
  assert.equal(m.call(B, 'me').uid, b.uid)
  assert.equal(m.call(B, 'me').email, B)
  assert.equal(m.call(T, 'me').canTeach, true)
  assert.equal(m.call(A, 'me').canTeach, false)
})

test('mc: cache: a second "myClasses" reads nothing; joining, renaming, removing and deleting show at once', () => {
  const { m, cls, a } = setup()
  m.clearCache(); m.call(A, 'myClasses'); m.resetCounts()
  assert.deepEqual(m.call(A, 'myClasses').map((c) => c.id), [cls.id])
  assert.equal(reads(m), 0)
  // The student joins a second class.
  const second = m.call(T, 'createClass', 'Period 2')
  assert.equal(m.call(A, 'myClasses').length, 1)
  m.call(A, 'joinClass', second.joinCode)
  assert.equal(m.call(A, 'myClasses').length, 2)
  // The teacher changes a class: every student's list is fresh.
  m.call(T, 'updateClass', cls.id, { name: 'Period 1 (new)' })
  assert.equal(m.call(A, 'myClasses').find((c) => c.id === cls.id).name, 'Period 1 (new)')
  assert.equal(m.call(T, 'myClasses').find((c) => c.id === cls.id).name, 'Period 1 (new)')
  m.call(T, 'arcadeClass', cls.id, 'open', 30)
  assert.ok(m.call(A, 'myClasses').find((c) => c.id === cls.id).arcadeUntil > Date.now())
  // Removed from one class, and the other is deleted.
  m.call(T, 'removeMember', second.id, a.uid)
  assert.deepEqual(m.call(A, 'myClasses').map((c) => c.id), [cls.id])
  m.call(T, 'deleteClass', cls.id)
  assert.deepEqual(m.call(A, 'myClasses'), [])
  assert.deepEqual(m.call(T, 'myClasses').map((c) => c.id), [second.id])
})

test('mc: cache: several class changes in the same instant are all seen', () => {
  const { m, cls } = setup()
  vm.runInContext('var __now = Date.now; Date.now = function () { return 1800000000000 }', m.ctx) // the clock stands still
  try {
    for (let i = 0; i < 5; i++) {
      m.call(T, 'updateClass', cls.id, { name: 'Name ' + i })
      assert.equal(m.call(A, 'myClasses')[0].name, 'Name ' + i)
    }
  } finally {
    vm.runInContext('Date.now = __now', m.ctx)
  }
})

test('pl: cache: a second "player" reads nothing; my own actions and the teacher\'s show at once', () => {
  const { m, cls, a } = setup()
  m.call(A, 'earn', cls.id, [{ t: 'step', lesson: 'core-hello', i: 0 }])
  m.clearCache(); m.call(A, 'player', cls.id); m.resetCounts()
  assert.equal(m.call(A, 'player', cls.id).xp, 10)
  assert.equal(reads(m), 0)
  m.call(A, 'earn', cls.id, [{ t: 'step', lesson: 'core-hello', i: 1 }])
  assert.equal(m.call(A, 'player', cls.id).xp, 20)
  m.call(A, 'saveAvatar', cls.id, { color: 'green' })
  assert.equal(m.call(A, 'player', cls.id).avatar.color, 'green')
  // Changed by someone else (the teacher gives a badge).
  m.call(T, 'giveBadge', cls.id, a.uid)
  assert.ok(m.call(A, 'player', cls.id).awards['badge:teacher'] !== undefined)
  // Ben's record is his own.
  assert.equal(m.call(B, 'player', cls.id).xp, 0)
  assert.equal(m.call(B, 'player', cls.id).uid, m.call(B, 'me').uid)
})

test('pl: cache: a player record is kept per class', () => {
  const { m, cls } = setup()
  const second = m.call(T, 'createClass', 'Period 2')
  m.call(A, 'joinClass', second.joinCode)
  m.call(A, 'earn', cls.id, [{ t: 'step', lesson: 'core-hello', i: 0 }])
  assert.equal(m.call(A, 'player', cls.id).xp, 10)
  assert.equal(m.call(A, 'player', second.id).xp, 0)
  m.call(A, 'earn', second.id, [{ t: 'start', lesson: 'core-hello' }, { t: 'step', lesson: 'core-hello', i: 0 }])
  assert.equal(m.call(A, 'player', cls.id).xp, 10)
  assert.equal(m.call(A, 'player', second.id).xp, 20)
})

test('a save that fails leaves the caches telling the truth', () => {
  const { m, cls } = setup()
  m.call(A, 'me'); m.call(A, 'player', cls.id)
  m.fail.write = 99; m.fail.append = 99
  assert.throws(() => m.call(A, 'setName', 'Nope'), BUSY)
  assert.throws(() => m.call(A, 'earn', cls.id, [{ t: 'step', lesson: 'core-hello', i: 0 }]), BUSY)
  m.fail.write = 0; m.fail.append = 0
  assert.equal(m.call(A, 'me').name, 'Ava R.')
  assert.equal(m.call(A, 'player', cls.id).xp, 0)
  m.clearCache()
  assert.equal(m.call(A, 'me').name, 'Ava R.')
  assert.equal(m.call(A, 'player', cls.id).xp, 0)
})

// ---------------------------------------------------------------- assignments

test('assign: only this class\'s teacher; unknown lessons are refused and nothing is saved', () => {
  const { m, cls } = setup()
  m.state.props.TEACHER_EMAILS = T2
  m.call(T2, 'me'); m.call(T2, 'setRole', 'teacher')
  const items = [{ lessonId: 'core-hello', due: '2031-03-05' }]
  assert.throws(() => m.call(A, 'assign', cls.id, items), /Only the teacher/)
  assert.throws(() => m.call(T2, 'assign', cls.id, items), /Only the teacher/)
  assert.throws(() => m.call(X, 'assign', cls.id, items), /Only the teacher/)
  assert.throws(() => m.call(T, 'assign', 'nope', items), /Only the teacher/)
  assert.throws(() => m.call(T, 'assign', cls.id, [...items, { lessonId: 'not-a-lesson', due: '' }]), /Unknown lesson/)
  assert.throws(() => m.call(A, 'unassign', cls.id, 'core-hello'), /Only the teacher/)
  assert.throws(() => m.call(T2, 'unassign', cls.id, 'core-hello'), /Only the teacher/)
  assert.equal(m.call(T, 'snapshot', cls.id).cls.assignments, undefined)
  m.fail.lock = 1
  assert.throws(() => m.call(T, 'assign', cls.id, items), BUSY) // saved under the lock
})

test('assign: due dates are YYYY-MM-DD or empty; assigning again keeps the first assigned time', () => {
  const { m, cls } = setup()
  const out = m.call(T, 'assign', cls.id, [
    { lessonId: 'core-hello', due: '2031-03-05' },
    { lessonId: 'core-events', due: '3/5/2031' },
    { lessonId: 'core-loops' },
    { lessonId: 'core-lists', due: '2031-03-05T10:00' },
    { lessonId: 'core-variables', due: '' },
  ])
  assert.equal(out['core-hello'].due, '2031-03-05')
  for (const id of ['core-events', 'core-loops', 'core-lists', 'core-variables']) assert.equal(out[id].due, '', id)
  const at = out['core-hello'].at
  assert.ok(at > 0)
  m.advance(5000)
  const again = m.call(T, 'assign', cls.id, [{ lessonId: 'core-hello', due: '2031-04-01' }])
  assert.deepEqual(again['core-hello'], { due: '2031-04-01', at })
  assert.equal(Object.keys(again).length, 5)
  assert.deepEqual(m.call(T, 'assign', cls.id, []), again)
  assert.deepEqual(m.call(T, 'assign', cls.id), again)
})

test('assign / unassign: students see the assignments on the class right away', () => {
  const { m, cls } = setup()
  // Warm every cache the student's pages use.
  m.call(A, 'snapshot', cls.id); m.call(A, 'myClasses')
  m.call(T, 'assign', cls.id, [{ lessonId: 'core-hello', due: '2031-03-05' }, { lessonId: 'core-events', due: '' }])
  assert.equal(m.call(A, 'snapshot', cls.id).cls.assignments['core-hello'].due, '2031-03-05')
  assert.deepEqual(Object.keys(m.call(A, 'myClasses')[0].assignments).sort(), ['core-events', 'core-hello'])
  assert.deepEqual(Object.keys(m.page(A).boot.snapshot.cls.assignments).sort(), ['core-events', 'core-hello'])
  m.call(T, 'unassign', cls.id, 'core-hello')
  assert.deepEqual(Object.keys(m.call(A, 'snapshot', cls.id).cls.assignments), ['core-events'])
  assert.deepEqual(Object.keys(m.call(A, 'myClasses')[0].assignments), ['core-events'])
  m.call(T, 'unassign', cls.id, 'never-assigned') // harmless
  assert.deepEqual(Object.keys(m.call(B, 'snapshot', cls.id).cls.assignments), ['core-events'])
})

// ---------------------------------------------------------------- assignments with Google Classroom

const ROSTER = [
  { userId: 'g1', profile: { emailAddress: A, name: { givenName: 'Ava', familyName: 'Rodriguez' } } },
  { userId: 'g2', profile: { emailAddress: B, name: { givenName: 'Ben', familyName: 'Kim' } } },
]
function classroom() {
  const m = createMock()
  const cr = m.useClassroom({ students: ROSTER })
  m.call(T, 'me'); m.call(T, 'setName', 'Mr. P'); m.call(T, 'setRole', 'teacher')
  const imp = m.call(T, 'crImportCourse', 'c1')
  const cid = imp.classId
  const cls = () => m.call(T, 'snapshot', cid).cls
  const item = (lessonId, due, points = 100) => ({ lessonId, title: 'Lesson ' + lessonId, description: 'Do it', points, due })
  return { m, cr, cid, cls, item, imp, a: m.call(A, 'me'), b: m.call(B, 'me') }
}

test('Classroom mock: importing a course makes the class and its roster', () => {
  const { m, cid, imp, cls, a } = classroom()
  assert.deepEqual({ added: imp.added, total: imp.total }, { added: 2, total: 2 })
  assert.equal(cls().classroom.courseId, 'c1')
  assert.equal(a.name, 'Ava R.')
  assert.equal(a.role, 'student')
  assert.deepEqual(m.call(A, 'myClasses').map((c) => c.id), [cid])
  assert.deepEqual(m.call(T, 'crListCourses'), [{ id: 'c1', name: 'Digital Literacy & CS', section: 'Period 3' }])
  assert.ok(!JSON.stringify(m.call(A, 'snapshot', cid)).includes('@'))
})

test('crCreateAssignments: the due date is 11:59 PM local time (sent in UTC); past dates are left off; the lesson is assigned too', () => {
  const { m, cr, cid, cls, item } = classroom()
  const res = m.call(T, 'crCreateAssignments', cid, [item('core-hello', '2031-03-05', 50), item('core-events', '2020-01-10'), item('core-loops', '')], true)
  assert.deepEqual(res.map((r) => r.ok), [true, true, true])
  // 11:59 PM on March 5 in Massachusetts (UTC-5) is 4:59 AM on March 6 in UTC.
  assert.deepEqual(cr.coursework.cw1.dueDate, { year: 2031, month: 3, day: 6 })
  assert.deepEqual(cr.coursework.cw1.dueTime, { hours: 4, minutes: 59 })
  assert.equal(cr.coursework.cw1.maxPoints, 50)
  assert.equal(cr.coursework.cw1.state, 'PUBLISHED')
  assert.match(cr.coursework.cw1.materials[0].link.url, new RegExp('#/class/' + cid + '/lesson/core-hello$'))
  assert.ok(!('dueDate' in cr.coursework.cw2) && !('dueTime' in cr.coursework.cw2))
  assert.ok(!('dueDate' in cr.coursework.cw3))
  const c = cls()
  assert.equal(c.classroom.coursework['core-hello'].due, '2031-03-05')
  assert.equal(c.classroom.coursework['core-hello'].points, 50)
  assert.equal(c.classroom.coursework['core-events'].due, '')
  assert.equal(c.assignments['core-hello'].due, '2031-03-05')
  assert.equal(c.assignments['core-events'].due, '')
  assert.equal(c.assignments['core-loops'].due, '')
  assert.equal(m.call(A, 'snapshot', cid).cls.assignments['core-hello'].due, '2031-03-05')
  // Summer time: 11:59 PM on June 2 (UTC-4) is 3:59 AM on June 3 in UTC.
  m.call(T, 'crCreateAssignments', cid, [item('core-lists', '2031-06-02')], false)
  assert.deepEqual([cr.coursework.cw4.dueDate, cr.coursework.cw4.dueTime], [{ year: 2031, month: 6, day: 3 }, { hours: 3, minutes: 59 }])
  assert.equal(cr.coursework.cw4.state, 'DRAFT')
})

test('crCreateAssignments: never posts a lesson twice; keeps a due date already set in AppVenture; one failure does not stop the rest', () => {
  const { m, cr, cid, cls, item } = classroom()
  m.call(T, 'assign', cid, [{ lessonId: 'core-events', due: '2031-02-02' }])
  const at = cls().assignments['core-events'].at
  m.advance(5000)
  m.call(T, 'crCreateAssignments', cid, [item('core-hello', '2031-03-05'), item('core-events', '')], true)
  assert.deepEqual(cls().assignments['core-events'], { due: '2031-02-02', at })
  const again = m.call(T, 'crCreateAssignments', cid, [item('core-hello', '2031-09-09')], true)
  assert.equal(again[0].error, 'Already created')
  assert.equal(Object.keys(cr.coursework).length, 2)
  assert.equal(cls().assignments['core-hello'].due, '2031-03-05')
  // Classroom refuses one (twice: with and without the topic); the other is still posted and saved.
  cr.fail.create = 2
  const mixed = m.call(T, 'crCreateAssignments', cid, [item('core-loops', ''), item('core-lists', '')], true)
  assert.deepEqual(mixed.map((r) => r.ok), [false, true])
  assert.ok(!cls().classroom.coursework['core-loops'] && cls().classroom.coursework['core-lists'])
  assert.throws(() => m.call(A, 'crCreateAssignments', cid, [item('core-loops', '')], true), /Only the account that owns/)
})

test('crSetDue: teacher only; changes AppVenture and the posted Classroom work; an empty date clears it', () => {
  const { m, cr, cid, cls, item } = classroom()
  m.call(T, 'crCreateAssignments', cid, [item('core-hello', '2031-03-05'), item('core-events', '2031-03-05')], true)
  assert.throws(() => m.call(A, 'crSetDue', cid, { 'core-hello': '2031-04-10' }), /Only the teacher/)
  assert.throws(() => m.call(X, 'crSetDue', cid, { 'core-hello': '2031-04-10' }), /Only the teacher/)
  const at = cls().assignments['core-hello'].at
  m.advance(5000); m.call(A, 'snapshot', cid); m.call(A, 'myClasses')
  const out = m.call(T, 'crSetDue', cid, { 'core-hello': '2031-04-10', 'core-events': '', 'core-loops': '2031-05-01', 'core-lists': 'next week' })
  assert.deepEqual(out, { errors: [] })
  // Only the two posted lessons are sent to Classroom.
  assert.deepEqual(cr.patches, [
    { id: 'cw1', body: { dueDate: { year: 2031, month: 4, day: 11 }, dueTime: { hours: 3, minutes: 59 } }, mask: 'dueDate,dueTime' },
    { id: 'cw2', body: {}, mask: 'dueDate,dueTime' },
  ])
  assert.ok(!('dueDate' in cr.coursework.cw2))
  const c = cls()
  assert.deepEqual(c.assignments['core-hello'], { due: '2031-04-10', at })
  assert.equal(c.assignments['core-events'].due, '')
  assert.equal(c.assignments['core-loops'].due, '2031-05-01')
  assert.equal(c.assignments['core-lists'].due, '')
  assert.equal(c.classroom.coursework['core-hello'].due, '2031-04-10')
  assert.equal(c.classroom.coursework['core-events'].due, '')
  // Students see the new dates right away.
  assert.equal(m.call(A, 'snapshot', cid).cls.assignments['core-hello'].due, '2031-04-10')
  assert.equal(m.call(A, 'myClasses')[0].assignments['core-loops'].due, '2031-05-01')
})

test('crSetDue: a Classroom error is reported, and the AppVenture date is still saved', () => {
  const { m, cr, cid, cls, item } = classroom()
  m.call(T, 'crCreateAssignments', cid, [item('core-hello', '2031-03-05')], true)
  cr.fail.patch = 1
  const out = m.call(T, 'crSetDue', cid, { 'core-hello': '2031-04-10' })
  assert.equal(out.errors.length, 1)
  assert.match(out.errors[0], /^core-hello: /)
  assert.equal(cls().assignments['core-hello'].due, '2031-04-10')
  assert.deepEqual(cr.coursework.cw1.dueDate, { year: 2031, month: 3, day: 6 })
  // Works for a class that was never linked to Classroom, too.
  const plain = m.call(T, 'createClass', 'No Classroom')
  assert.deepEqual(m.call(T, 'crSetDue', plain.id, { 'core-hello': '2031-04-10' }), { errors: [] })
  assert.equal(m.call(T, 'snapshot', plain.id).cls.assignments['core-hello'].due, '2031-04-10')
})

test('crCheck: picks up changed points and state, keeps due dates the same day, and frees work deleted in Classroom', () => {
  const { m, cr, cid, cls, item } = classroom()
  m.call(T, 'crCreateAssignments', cid, [item('core-hello', '2031-03-05'), item('core-events', '2031-06-02'), item('core-loops', '')], false)
  assert.throws(() => m.call(A, 'crCheck', cid), /Only the account that owns/)
  // Nothing changed in Classroom: nothing changes here (the due date must not slide to the next day).
  assert.deepEqual(m.call(T, 'crCheck', cid), { checked: 3, gone: [] })
  let w = cls().classroom.coursework
  assert.equal(w['core-hello'].due, '2031-03-05')
  assert.equal(w['core-events'].due, '2031-06-02')
  assert.equal(w['core-loops'].due, '')
  // The teacher edits in Classroom: new points, published, a new date (11:59 PM March 20 local), and deletes one.
  cr.coursework.cw1.maxPoints = 20
  cr.coursework.cw1.state = 'PUBLISHED'
  cr.coursework.cw1.dueDate = { year: 2031, month: 3, day: 21 }
  cr.coursework.cw1.dueTime = { hours: 3, minutes: 59 }
  cr.coursework.cw3.dueDate = { year: 2031, month: 5, day: 9 } // due at 3 PM local on May 9
  cr.coursework.cw3.dueTime = { hours: 19 }
  delete cr.coursework.cw2
  assert.deepEqual(m.call(T, 'crCheck', cid), { checked: 2, gone: ['core-events'] })
  w = cls().classroom.coursework
  assert.deepEqual([w['core-hello'].points, w['core-hello'].state, w['core-hello'].due], [20, 'PUBLISHED', '2031-03-20'])
  assert.equal(w['core-loops'].due, '2031-05-09')
  assert.equal(w['core-events'], undefined)
  // A freed lesson can be posted again; a Classroom hiccup is not "deleted".
  assert.equal(m.call(T, 'crCreateAssignments', cid, [item('core-events', '')], false)[0].error, undefined)
  cr.fail.get = 99
  assert.deepEqual(m.call(T, 'crCheck', cid), { checked: 0, gone: [] })
  cr.fail.get = 0
  assert.equal(Object.keys(cls().classroom.coursework).length, 3)
})

test('crTracking: graded / done / late / missing / assigned per student and lesson; no emails; kept for 2 minutes', () => {
  const { m, cr, cid, item, a, b } = classroom()
  m.call(T, 'crCreateAssignments', cid, [item('core-hello', '2031-03-05'), item('core-events', ''), item('core-variables', '')], true)
  cr.coursework.cw3.dueDate = { year: 2020, month: 1, day: 10 } // long overdue
  cr.coursework.cw3.dueTime = { hours: 4, minutes: 59 }
  cr.coursework.cw9 = { id: 'cw9', title: 'Not from AppVenture' }
  const sub = (cw, g, more) => ({ id: cw + '-' + g, courseWorkId: cw, userId: g, state: 'CREATED', alternateLink: 'https://classroom.google.com/' + cw + '/' + g, ...more })
  cr.submissions = [
    sub('cw1', 'g1', { state: 'RETURNED', assignedGrade: 45, draftGrade: 40 }),
    sub('cw1', 'g2', { state: 'TURNED_IN', late: true }),
    sub('cw2', 'g1', { state: 'TURNED_IN', draftGrade: 80 }),
    sub('cw2', 'g2'),
    sub('cw3', 'g1'),
    sub('cw3', 'g2', { state: 'RETURNED' }),
    sub('cw1', 'g9', { state: 'TURNED_IN' }), // not on our roster
    sub('cw9', 'g1', { state: 'TURNED_IN' }), // not our assignment
  ]
  assert.throws(() => m.call(A, 'crTracking', cid), /Only the account that owns/)
  const out = m.call(T, 'crTracking', cid)
  const state = (u, l) => out.students[u.uid][l].state
  assert.deepEqual(Object.keys(out.students).sort(), [a.uid, b.uid].sort())
  assert.equal(state(a, 'core-hello'), 'graded')
  assert.equal(out.students[a.uid]['core-hello'].grade, 45)
  assert.equal(state(b, 'core-hello'), 'late')
  assert.equal(state(a, 'core-events'), 'done')
  assert.equal(out.students[a.uid]['core-events'].grade, 80)
  assert.equal(state(b, 'core-events'), 'assigned')
  assert.equal(out.students[b.uid]['core-events'].grade, null)
  assert.equal(state(a, 'core-variables'), 'missing')
  assert.equal(state(b, 'core-variables'), 'done')
  assert.equal(Object.keys(out.students[a.uid]).length, 3)
  assert.ok(!JSON.stringify(out).includes('@'))
  // Asked again: answered from the cache, without calling Classroom or reading the sheet.
  const calls = cr.calls; m.resetCounts()
  cr.submissions[3].state = 'TURNED_IN'
  assert.deepEqual(m.call(T, 'crTracking', cid), out)
  assert.equal(cr.calls, calls)
  assert.ok(m.count.cellReads <= 1 && m.count.spanReads === 0) // only "is this the teacher?"
  // `fresh` forces a re-read; so does checking the assignments; so does waiting 2 minutes.
  assert.equal(m.call(T, 'crTracking', cid, true).students[b.uid]['core-events'].state, 'done')
  cr.submissions[4].state = 'TURNED_IN'; cr.submissions[4].late = true
  assert.equal(m.call(T, 'crTracking', cid).students[a.uid]['core-variables'].state, 'missing')
  m.call(T, 'crCheck', cid)
  assert.equal(m.call(T, 'crTracking', cid).students[a.uid]['core-variables'].state, 'late')
  cr.submissions[4].late = false; m.advance(121 * 1000)
  assert.equal(m.call(T, 'crTracking', cid).students[a.uid]['core-variables'].state, 'done')
})

test('Classroom actions belong to the script owner, and need the Classroom service switched on', () => {
  const { m, cid } = classroom()
  m.state.props.TEACHER_EMAILS = T2
  m.call(T2, 'me'); m.call(T2, 'setRole', 'teacher')
  for (const [method, ...args] of [['crListCourses'], ['crImportCourse', 'c1'], ['crSyncRoster', cid], ['crCreateAssignments', cid, [], true], ['crCheck', cid], ['crTracking', cid], ['crPushGrades', cid, []]]) {
    assert.throws(() => m.call(T2, method, ...args), /Only the account that owns/, method)
  }
  delete m.ctx.Classroom
  assert.throws(() => m.call(T, 'crCheck', cid), /Turn on Google Classroom first/)
  assert.throws(() => m.call(T, 'crTracking', cid), /Turn on Google Classroom first/)
})

// ---------------------------------------------------------------- translation

test('translate: Portuguese only, at most 80 at a time', () => {
  const { m } = setup()
  assert.throws(() => m.call(A, 'translate', 'es', ['Hello']), /not available yet/)
  assert.throws(() => m.call(A, 'translate', undefined, ['Hello']), /not available yet/)
  assert.throws(() => m.call(A, 'translate', 'pt', Array.from({ length: 81 }, (_, i) => 'Text ' + i)), /Too many at once/)
  assert.throws(() => m.call(A, 'translate', 'pt', 'Hello'), /Too many at once/)
  assert.throws(() => m.call(A, 'translate', 'pt'), /Too many at once/)
  assert.equal(m.count.translations, 0)
  assert.equal(m.call(A, 'translate', 'pt', Array.from({ length: 80 }, (_, i) => 'Text ' + i)).length, 80)
  assert.deepEqual(m.call(A, 'translate', 'pt', []), [])
  assert.throws(() => m.call('', 'translate', 'pt', ['Hello']), /Please sign in/)
})

test('translate: each sentence is translated once, then comes from the cache (for everyone)', () => {
  const { m } = setup()
  m.resetCounts()
  assert.deepEqual(m.call(A, 'translate', 'pt', ['Hello', 'Next step']), ['[pt] Hello', '[pt] Next step'])
  assert.equal(m.count.translations, 2)
  assert.deepEqual(m.call(A, 'translate', 'pt', ['Hello', 'Next step']), ['[pt] Hello', '[pt] Next step'])
  assert.deepEqual(m.call(B, 'translate', 'pt', ['Next step', 'Hello']), ['[pt] Next step', '[pt] Hello'])
  assert.equal(m.count.translations, 2)
  // Only the new sentence goes to the translator, and the answers stay in the order asked.
  assert.deepEqual(m.call(B, 'translate', 'pt', ['Hello', 'Quiz', 'Next step']), ['[pt] Hello', '[pt] Quiz', '[pt] Next step'])
  assert.equal(m.count.translations, 3)
  // Never touches the sheet, and never waits for the lock.
  assert.equal(reads(m) + m.count.writes + m.count.appends, 0)
  m.fail.lock = 1
  assert.deepEqual(m.call(A, 'translate', 'pt', ['Hello']), ['[pt] Hello'])
  assert.equal(m.fail.lock, 1)
})

test('translate: a translator failure gives "" for that sentence (not an error) and is tried again next time', () => {
  const { m } = setup()
  m.resetCounts(); m.fail.translate = 1
  assert.deepEqual(m.call(A, 'translate', 'pt', ['One', 'Two']), ['', '[pt] Two'])
  assert.equal(m.count.translations, 1)
  assert.deepEqual(m.call(A, 'translate', 'pt', ['One', 'Two']), ['[pt] One', '[pt] Two'])
  assert.equal(m.count.translations, 2)
  m.fail.translate = 99
  assert.deepEqual(m.call(A, 'translate', 'pt', ['Three', 'One', 'Four']), ['', '[pt] One', ''])
  m.fail.translate = 0
})

test('translate: long text is cut to 600 characters; odd values do not break the rest', () => {
  const { m } = setup()
  const long = 'x'.repeat(700)
  const out = m.call(A, 'translate', 'pt', [long, 42, null, 'Hello'])
  assert.equal(out[0], '[pt] ' + 'x'.repeat(600))
  assert.equal(out[1], '[pt] 42')
  assert.equal(out[3], '[pt] Hello')
  m.resetCounts()
  // The same first 600 characters are the same sentence.
  assert.equal(m.call(A, 'translate', 'pt', ['x'.repeat(600)])[0], '[pt] ' + 'x'.repeat(600))
  assert.equal(m.count.translations, 0)
})
