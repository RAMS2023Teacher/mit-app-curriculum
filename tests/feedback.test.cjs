// Server rules for feedback, problem reports, Simple mode, rubric scores and the required Skill Check.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createMock } = require('./gas-mock.cjs')

const T = 'teacher@holliston.k12.ma.us'
const S = (n) => `student${n}@holliston.k12.ma.us`
const manifest = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'manifest.json'), 'utf8')

function seed(n = 2) {
  const m = createMock({ manifest })
  m.call(T, 'me'); m.call(T, 'setName', 'Mr. P'); m.call(T, 'setRole', 'teacher')
  const cls = m.call(T, 'createClass', 'Period 1')
  const kids = []
  for (let i = 0; i < n; i++) {
    const me = m.call(S(i), 'me'); m.call(S(i), 'setName', 'Kid ' + i); m.call(S(i), 'setRole', 'student')
    m.call(S(i), 'joinClass', cls.joinCode)
    const co = m.call(S(i), 'createCompany', cls.id, { name: 'Co ' + i, tagline: '', logo: {} })
    kids.push({ email: S(i), uid: me.uid, co })
  }
  return { m, cls, kids }
}

test('feedback: students save their own, only the teacher reads it', () => {
  const { m, cls, kids } = seed()
  const r = m.call(kids[0].email, 'feedback', cls.id, 'core-hello', { key: 'step:1', reason: 'unclear', note: 'no code to scan' })
  assert.equal(r.player.fb['core-hello'].flags['step:1'].reason, 'unclear')
  assert.equal(r.gained.length, 0)
  const rated = m.call(kids[0].email, 'feedback', cls.id, 'core-hello', { rating: 5, hardest: '', change: '' })
  assert.equal(rated.gained[0].xp, 10)
  assert.equal(m.call(kids[0].email, 'feedback', cls.id, 'core-hello', { rating: 1, hardest: '', change: '' }).gained.length, 0)
  assert.throws(() => m.call(kids[1].email, 'feedbackAll', cls.id), /Only the teacher/)
  assert.throws(() => m.call(S(9), 'feedback', cls.id, 'core-hello', { rating: 5 }), /not in this class/)
  assert.throws(() => m.call(kids[0].email, 'feedback', cls.id, 'nope', { rating: 5 }), /Unknown lesson/)
  const all = m.call(T, 'feedbackAll', cls.id)
  assert.equal(all.find((x) => x.uid === kids[0].uid).fb['core-hello'].rating, 1)
  // Classmates' class data never carries it.
  m.clearCache()
  assert.ok(!JSON.stringify(m.call(kids[1].email, 'snapshot', cls.id)).includes('no code to scan'))
})

test('the first quiz try keeps its answers; later tries do not change them', () => {
  const { m, cls, kids } = seed(1)
  const key = JSON.parse(manifest).lessons['core-hello'].quiz
  const wrong = key.map((a) => (a + 1) % 3)
  const k = kids[0]
  m.call(k.email, 'recordQuiz', cls.id, k.co.id, 'core-hello', k.uid, { answers: wrong })
  m.call(k.email, 'recordQuiz', cls.id, k.co.id, 'core-hello', k.uid, { answers: key })
  assert.deepEqual(m.call(T, 'feedbackAll', cls.id)[0].first['core-hello'], wrong)
})

test('problem reports: anyone sends, only teachers read, fix and delete', () => {
  const { m, kids } = seed()
  m.call(kids[0].email, 'bugReport', { text: 'The page went white', page: '/class/x', errors: ['boom'] })
  assert.throws(() => m.call(kids[0].email, 'bugList'), /Only teachers/)
  assert.throws(() => m.call(kids[0].email, 'bugSet', 'x', 'delete'), /Only teachers/)
  const [bug] = m.call(T, 'bugList')
  assert.equal(bug.name, 'Kid 0')
  assert.ok(!JSON.stringify(bug).includes('@'))
  assert.ok(m.call(T, 'bugSet', bug.id, 'fixed')[0].fixed > 0)
  assert.deepEqual(m.call(T, 'bugSet', bug.id, 'delete'), [])
})

test('Simple mode: set by the teacher, seen by that student, hidden from classmates', () => {
  const { m, cls, kids } = seed()
  assert.throws(() => m.call(kids[0].email, 'setSimple', cls.id, kids[0].uid, true), /Only the teacher/)
  m.call(T, 'setSimple', cls.id, kids[0].uid, true)
  const of = (email) => m.call(email, 'snapshot', cls.id).members.find((x) => x.uid === kids[0].uid)
  assert.equal(of(T).simple, true)
  assert.equal(of(kids[0].email).simple, true)
  assert.equal(of(kids[1].email).simple, undefined)
  m.call(T, 'setSimple', cls.id, kids[0].uid, false)
  assert.equal(of(kids[0].email).simple, undefined)
})

test('rubric scores reach the company and the teacher, never the rest of the class', () => {
  const { m, cls, kids } = seed()
  m.call(kids[0].email, 'submit', cls.id, kids[0].co.id, { lessonId: 'core-hello', link: '', notes: '', rid: 'abcdefgh12' })
  m.call(T, 'review', cls.id, 'abcdefgh12', { status: 'approved', feedback: 'ok', bonusApproved: false, rubric: { works: 4, idea: 9, own: 2, extra: 1 } })
  const mine = m.call(kids[0].email, 'snapshot', cls.id)
  assert.deepEqual(mine.submissions[0].rubric, { works: 4, own: 2 })
  const other = m.call(kids[1].email, 'snapshot', cls.id)
  assert.equal(other.approvals.length, 1)
  assert.ok(!JSON.stringify(other).includes('rubric'))
})

test('class settings keep the unit, videos and the required Skill Check', () => {
  const { m, cls } = seed(1)
  m.call(T, 'updateClass', cls.id, { settings: { ...cls.settings, unit: 'ten', videos: { 'core-hello': 'https://vimeo.com/123456789' }, diag: { pre: true, post: false, required: true, junk: 1 } } })
  const s = m.call(T, 'snapshot', cls.id).cls.settings
  assert.deepEqual(s.diag, { pre: true, post: false, required: true })
  assert.equal(s.unit, 'ten')
  assert.ok(s.videos['core-hello'])
})
