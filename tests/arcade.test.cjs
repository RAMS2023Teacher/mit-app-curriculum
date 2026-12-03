// 🕹️ The arcade and the shop goal, checked through the real server (apps-script/Code.gs)
// and the rules behind it (src/game/rules.js, copied into Code.gs as `Game`).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { createMock } = require('./gas-mock.cjs')

const M = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'manifest.json'), 'utf8'))
const T = 'teacher@holliston.k12.ma.us'
const A = 'ava@holliston.k12.ma.us'
const B = 'ben@holliston.k12.ma.us'
const X = 'stranger@holliston.k12.ma.us'
const RUSH = M.games.rush
const LAP = M.games.lap
const SEC = 1000
const MIN = 60 * SEC
const LESSONS = ['core-hello', 'core-events', 'core-variables', 'core-conditionals', 'core-loops']
const NOT_COUNTED = /could not be counted/
const UNKNOWN_RUN = /not known or was already counted/

function setup() {
  const m = createMock()
  m.call(T, 'me'); m.call(T, 'setName', 'Mr. P'); m.call(T, 'setRole', 'teacher')
  const cls = m.call(T, 'createClass', 'Period 1')
  const a = m.call(A, 'me'); m.call(A, 'setName', 'Ava R.'); m.call(A, 'setRole', 'student'); m.call(A, 'joinClass', cls.joinCode)
  const b = m.call(B, 'me'); m.call(B, 'setName', 'Ben K.'); m.call(B, 'setRole', 'student'); m.call(B, 'joinClass', cls.joinCode)
  m.call(X, 'me'); m.call(X, 'setRole', 'student')
  const co = m.call(A, 'createCompany', cls.id, { name: 'Co', tagline: '', logo: {} })
  m.call(B, 'joinCompany', cls.id, co.inviteCode)
  const uid = { [A]: a.uid, [B]: b.uid }
  const player = (email) => m.call(email, 'player', cls.id)
  const passQuiz = (email, lesson) => m.call(email, 'recordQuiz', cls.id, co.id, lesson, uid[email], { answers: M.lessons[lesson].quiz })
  /** Ava submits the build and the teacher approves it (pays every partner). */
  const approve = (lesson) => {
    m.call(A, 'submit', cls.id, co.id, { lessonId: lesson, link: 'x', notes: '' })
    const sub = m.call(T, 'snapshot', cls.id).submissions.find((s) => s.status === 'pending')
    m.call(T, 'review', cls.id, sub.id, { status: 'approved', feedback: '', bonusApproved: false })
  }
  const open = (minutes = 60) => m.call(T, 'arcadeClass', cls.id, 'open', minutes)
  /** The teacher gives everyone `minutes` of play; the clock moves on so each gift has its own time. */
  const gift = (minutes) => { m.advance(SEC); const r = m.call(T, 'arcadeClass', cls.id, 'gift', minutes); m.advance(SEC); return r }
  const start = (email, game = 'rush') => m.call(email, 'arcadeStart', cls.id, game)
  const finish = (email, runId, score) => m.call(email, 'arcadeFinish', cls.id, runId, score)
  /** One whole race: start, wait for it to end, hand in the score. */
  const race = (email, score, game = 'rush') => { const s = start(email, game); m.advance(s.run.seconds * SEC); return finish(email, s.run.runId, score) }
  return { m, cls, co, a, b, player, passQuiz, approve, open, gift, start, finish, race, bank: (email) => (player(email).arcade || { bank: 0 }).bank }
}

// ---------------------------------------------------------------- shop goal

test('setGoal: pin a shop item to save up for, change it, clear it', () => {
  const { m, cls, player } = setup()
  let r = m.call(A, 'setGoal', cls.id, 'part:eyes:wink')
  assert.equal(r.player.goal, 'part:eyes:wink')
  assert.deepEqual([r.gained, r.badges, r.level], [[], [], 1])
  assert.equal(player(A).goal, 'part:eyes:wink')
  assert.equal(m.call(A, 'setGoal', cls.id, 'part:top:propeller').player.goal, 'part:top:propeller')
  r = m.call(A, 'setGoal', cls.id, '')
  assert.ok(!('goal' in r.player))
  assert.ok(!('goal' in player(A)))
  assert.ok(!('goal' in m.call(A, 'setGoal', cls.id).player))
  assert.equal(player(A).xp, 0) // a goal costs nothing
  assert.ok(!('goal' in player(B))) // and is mine alone
})

test('setGoal: only things sold in the shop, that I do not own yet; members only', () => {
  const { m, cls, player, passQuiz, approve } = setup()
  const shopOnly = /only save up for something from the shop/
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'part:eyes:stars'), shopOnly) // a level reward
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'part:card:funded'), shopOnly) // a badge reward
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'part:card:dodger'), shopOnly) // an arcade prize
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'part:eyes:nope'), shopOnly)
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'powerup:magnet'), shopOnly)
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'eyes:wink'), shopOnly)
  assert.throws(() => m.call(A, 'setGoal', cls.id, { item: 'part:eyes:wink' }), shopOnly)
  assert.throws(() => m.call(X, 'setGoal', cls.id, 'part:eyes:wink'), /not in this class/)
  assert.throws(() => m.call(T, 'setGoal', cls.id, 'part:eyes:wink'), /not in this class/)
  assert.ok(!('goal' in player(A)))
  passQuiz(A, 'core-hello'); approve('core-hello')
  m.call(A, 'setGoal', cls.id, 'part:eyes:wink')
  m.call(A, 'buy', cls.id, 'part:eyes:wink')
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'part:eyes:wink'), /already own/)
  m.fail.lock = 1
  assert.throws(() => m.call(A, 'setGoal', cls.id, 'part:top:propeller'), /BUSY/) // saved under the lock
})

// ---------------------------------------------------------------- earning play time

test('finishing a lesson (quiz passed + build approved) banks 5 minutes of play, once', () => {
  const { m, cls, passQuiz, approve, bank, player } = setup()
  assert.equal(bank(A), 0)
  m.call(A, 'earn', cls.id, [{ t: 'start', lesson: 'core-hello' }, { t: 'step', lesson: 'core-hello', i: 0 }])
  passQuiz(A, 'core-hello')
  assert.equal(bank(A), 0) // the quiz alone is not the whole lesson
  approve('core-hello')
  assert.ok(player(A).awards['done:core-hello'] !== undefined)
  assert.equal(bank(A), M.arcade.bankPerLesson)
  assert.equal(M.arcade.bankPerLesson, 300)
  // Ben's build is approved too, but he has not passed the quiz: no play time until he does.
  assert.equal(bank(B), 0)
  passQuiz(B, 'core-hello')
  assert.equal(bank(B), 300)
  // Passing again or being approved again banks nothing more.
  passQuiz(A, 'core-hello'); approve('core-hello'); passQuiz(B, 'core-hello')
  assert.equal(bank(A), 300)
  assert.equal(bank(B), 300)
})

test('the bank is capped at 15 minutes, whether it comes from lessons or gifts', () => {
  const { m, cls, passQuiz, approve, bank, open, start, gift } = setup()
  const seen = []
  for (const lesson of LESSONS.slice(0, 4)) { passQuiz(A, lesson); approve(lesson); seen.push(bank(A)) }
  assert.deepEqual(seen, [300, 600, 900, 900])
  assert.equal(M.arcade.bankCap, 900)
  // Spend one race, then finish another lesson: back up to the cap, not past it.
  open()
  assert.equal(start(A).run.bank, 900 - RUSH.seconds)
  passQuiz(A, LESSONS[4]); approve(LESSONS[4])
  assert.equal(bank(A), 900)
  gift(15)
  assert.equal(m.call(A, 'arcadeSync', cls.id).arcade.bank, 900)
  assert.equal(m.call(B, 'arcadeSync', cls.id).arcade.bank, 900) // 0 + 15 minutes
  gift(15)
  assert.equal(m.call(B, 'arcadeSync', cls.id).arcade.bank, 900)
})

// ---------------------------------------------------------------- the teacher's switch and gifts

test('arcadeClass: only the teacher can open, close or give play time', () => {
  const { m, cls } = setup()
  for (const who of [A, X]) {
    for (const action of ['open', 'close', 'gift']) assert.throws(() => m.call(who, 'arcadeClass', cls.id, action, 5), /Only the teacher/, who + ' ' + action)
  }
  const c = m.call(T, 'snapshot', cls.id).cls
  assert.ok(!c.arcadeUntil && !c.arcadeGifts)
  assert.throws(() => m.call(T, 'arcadeClass', cls.id, 'party'), /Unknown action/)
  assert.throws(() => m.call(T, 'arcadeClass', 'nope', 'open'), /Only the teacher/)
})

test('arcadeClass: open lasts 5 to 180 minutes (60 if not said); close ends it; students see it on the class', () => {
  const { m, cls } = setup()
  const mins = (r) => Math.round((r.arcadeUntil - (Date.now() + m.state.offset)) / MIN)
  m.call(A, 'snapshot', cls.id) // a cached class summary must not hide the change
  assert.equal(mins(m.call(T, 'arcadeClass', cls.id, 'open', 30)), 30)
  assert.equal(mins({ arcadeUntil: m.call(A, 'snapshot', cls.id).cls.arcadeUntil }), 30)
  assert.equal(mins(m.call(T, 'arcadeClass', cls.id, 'open')), 60)
  assert.equal(mins(m.call(T, 'arcadeClass', cls.id, 'open', 1)), 5)
  assert.equal(mins(m.call(T, 'arcadeClass', cls.id, 'open', 9999)), 180)
  assert.equal(mins(m.call(T, 'arcadeClass', cls.id, 'open', 'lots')), 60)
  assert.deepEqual(m.call(T, 'arcadeClass', cls.id, 'close'), { arcadeUntil: 0 })
  assert.equal(m.call(A, 'snapshot', cls.id).cls.arcadeUntil, 0)
})

test('a race needs the arcade open AND play time in the bank', () => {
  const { m, cls, gift, open, start, bank } = setup()
  // Closed, empty bank.
  assert.throws(() => start(A), /arcade is closed right now/)
  // Open, but nothing in the bank: opening the arcade does not give free races.
  open(30)
  assert.throws(() => start(A), /You need 45 seconds of play time/)
  // Closed again, with time in the bank: the time waits until the teacher opens the arcade.
  m.call(T, 'arcadeClass', cls.id, 'close')
  gift(5)
  assert.equal(m.call(A, 'arcadeSync', cls.id).arcade.bank, 300)
  assert.throws(() => start(A), /arcade is closed right now/)
  assert.equal(bank(A), 300) // a refused start costs nothing
  assert.equal(m.call(A, 'player', cls.id).arcade.runs.length, 0)
  // Open with time: go.
  open(30)
  const s = start(A)
  assert.equal(s.run.seconds, RUSH.seconds)
  assert.equal(s.run.bank, 300 - RUSH.seconds)
  // The arcade shuts by itself when the teacher's time is up.
  m.advance(31 * MIN)
  assert.throws(() => start(A), /arcade is closed right now/)
  assert.throws(() => start(A, 'pong'), /Unknown game/)
  assert.throws(() => start(A, 'constructor'), /Unknown game|closed/)
})

test('starting a race takes its seconds from the bank right away, until there is not enough left', () => {
  const { m, cls, gift, open, start, bank, player } = setup()
  gift(2) // 120 seconds: two races of 45, with 30 left over
  open()
  const one = start(A)
  assert.deepEqual([one.run.seconds, one.run.bank, one.player.arcade.bank], [45, 75, 75])
  assert.match(one.run.runId, /^[a-z0-9]{8,}$/)
  assert.equal(bank(A), 75) // saved, not just reported
  const two = start(A)
  assert.equal(two.run.bank, 30)
  assert.notEqual(two.run.runId, one.run.runId)
  assert.throws(() => start(A), /You need 45 seconds/)
  assert.equal(bank(A), 30)
  assert.deepEqual(player(A).arcade.runs.map((r) => r.id), [one.run.runId, two.run.runId])
  assert.equal(bank(B), 0) // Ben has not opened the arcade yet; his gift is still waiting
  assert.equal(start(B).run.bank, 75) // …and is added when he starts
  m.fail.lock = 1
  assert.throws(() => start(B), /BUSY/) // saved under the lock
})

test('a teacher gift is credited once per student, never twice, however they pick it up', () => {
  const { m, cls, gift, open, start, bank } = setup()
  const sync = (email) => m.call(email, 'arcadeSync', cls.id).arcade.bank
  assert.equal(sync(A), 0) // no gift yet
  gift(5)
  assert.equal(sync(A), 300)
  assert.equal(sync(A), 300)
  assert.equal(sync(A), 300)
  // Ben picks his up by starting a race instead; syncing afterwards adds nothing.
  open()
  assert.equal(start(B).run.bank, 300 - 45)
  assert.equal(sync(B), 255)
  assert.equal(start(A).run.bank, 255)
  assert.equal(sync(A), 255)
  // A second gift is a new gift: once each again. Minutes are kept between 1 and 15 (5 if not said).
  gift()
  assert.equal(sync(A), 555)
  assert.equal(sync(A), 555)
  assert.equal(sync(B), 555)
  gift(0.2); gift(-3)
  assert.equal(sync(A), 555 + 60 + 60)
  gift(99)
  assert.equal(sync(A), 900)
  assert.equal(bank(B), 555)
  // Nothing new to add means nothing is written.
  m.resetCounts()
  sync(A)
  assert.equal(m.count.writes + m.count.appends, 0)
  // Two gifts picked up together both count.
  const fresh = setup()
  fresh.gift(1); fresh.gift(2)
  assert.equal(fresh.m.call(A, 'arcadeSync', fresh.cls.id).arcade.bank, 180)
  assert.equal(fresh.m.call(A, 'arcadeSync', fresh.cls.id).arcade.bank, 180)
})

test('only the last 10 gifts of the last 30 days are kept on the class', () => {
  const { m, cls, gift } = setup()
  for (let i = 0; i < 12; i++) gift(1)
  assert.equal(m.call(T, 'snapshot', cls.id).cls.arcadeGifts.length, 10)
  m.advance(31 * 86400 * SEC)
  gift(1)
  assert.equal(m.call(T, 'snapshot', cls.id).cls.arcadeGifts.length, 1)
})

// ---------------------------------------------------------------- finishing a race

test('finishing: the score is saved as best and today\'s best; a new day starts today\'s best again', () => {
  const { m, gift, open, race, player } = setup()
  gift(15); open(180)
  let r = race(A, 3000)
  assert.deepEqual(r.result, { game: 'rush', score: 3000, best: 3000, dayBest: 3000, newBest: true, won: ['card:dodger'] })
  assert.deepEqual(r.player.arcade.games.rush, { best: 3000, day: '2026-11-19', dayBest: 3000 })
  assert.equal(r.player.arcade.plays, 1)
  assert.equal(r.player.arcade.runs.length, 0)
  r = race(A, 1000)
  assert.deepEqual(r.result, { game: 'rush', score: 1000, best: 3000, dayBest: 3000, newBest: false, won: [] })
  r = race(A, 3500.9) // whole points only
  assert.deepEqual([r.result.score, r.result.best, r.result.dayBest, r.result.newBest], [3500, 3500, 3500, true])
  m.state.today = '2026-11-20'
  r = race(A, 1200)
  assert.deepEqual([r.result.best, r.result.dayBest, r.result.newBest], [3500, 1200, false])
  assert.deepEqual(player(A).arcade.games.rush, { best: 3500, day: '2026-11-20', dayBest: 1200 })
  assert.equal(player(A).arcade.plays, 4)
  assert.equal(player(A).arcade.bank, 900 - 4 * 45)
  assert.equal(race(A, 0).result.score, 0) // a zero is a real score
  assert.equal(player(A).xp, 0) // the arcade never pays XP
})

test('finishing too early is refused; on time, a little late, or 10 minutes late is fine; later than that is not', () => {
  const { m, gift, open, start, finish, player } = setup()
  gift(15); open(180)
  let s = start(A)
  assert.throws(() => finish(A, s.run.runId, 100), NOT_COUNTED) // at once
  m.advance(41 * SEC)
  assert.throws(() => finish(A, s.run.runId, 100), NOT_COUNTED) // 4 seconds short
  assert.equal(player(A).arcade.games.rush, undefined)
  assert.equal(player(A).arcade.plays, 0)
  m.advance(1.5 * SEC) // 42.5 s: within the 3 seconds allowed for a fast clock
  assert.equal(finish(A, s.run.runId, 100).result.score, 100)
  s = start(A); m.advance((45 + 599) * SEC)
  assert.equal(finish(A, s.run.runId, 200).result.best, 200)
  s = start(A); m.advance((45 + 601) * SEC)
  assert.throws(() => finish(A, s.run.runId, 9000), NOT_COUNTED)
  assert.equal(player(A).arcade.games.rush.best, 200)
})

test('finishing twice, or with a run id that was never given out, is refused', () => {
  const { m, cls, gift, open, start, finish, race, player } = setup()
  gift(15); open(180)
  const s = start(A)
  m.advance(45 * SEC)
  assert.throws(() => finish(A, 'abcdef123456', 5000), UNKNOWN_RUN)
  assert.throws(() => finish(A, '', 5000), UNKNOWN_RUN)
  assert.throws(() => m.call(A, 'arcadeFinish', cls.id), UNKNOWN_RUN)
  assert.throws(() => finish(B, s.run.runId, 5000), UNKNOWN_RUN) // someone else's run
  assert.equal(finish(A, s.run.runId, 2000).result.best, 2000)
  assert.throws(() => finish(A, s.run.runId, 9000), UNKNOWN_RUN)
  assert.throws(() => finish(A, s.run.runId, 2000), UNKNOWN_RUN)
  assert.deepEqual([player(A).arcade.games.rush.best, player(A).arcade.plays], [2000, 1])
  assert.equal(player(B).arcade, undefined)
  // Two races started together are two separate runs, each counted once.
  const one = start(A); const two = start(A)
  m.advance(45 * SEC)
  finish(A, two.run.runId, 2500); finish(A, one.run.runId, 100)
  assert.throws(() => finish(A, one.run.runId, 100), UNKNOWN_RUN)
  assert.deepEqual([player(A).arcade.games.rush.best, player(A).arcade.plays], [2500, 3])
  assert.equal(race(A, 1).result.best, 2500)
})

test('a score higher than seconds × maxPerSecond, or one that is not a number, is refused', () => {
  const { m, gift, open, start, finish, player } = setup()
  gift(15); open(180)
  const max = RUSH.seconds * RUSH.maxPerSecond
  assert.equal(max, 11250)
  let s = start(A); m.advance(45 * SEC)
  for (const bad of [max + 1, 1e9, -1, -0.5, 'lots', {}, [1, 2], '1e99']) assert.throws(() => finish(A, s.run.runId, bad), NOT_COUNTED, String(bad))
  assert.equal(player(A).arcade.games.rush, undefined)
  assert.equal(finish(A, s.run.runId, max).result.best, max) // exactly the most is allowed
  s = start(A); m.advance(45 * SEC)
  assert.equal(finish(A, s.run.runId, '4200').result.score, 4200)
  m.fail.lock = 1
  s = start.bind(null, A)
  assert.throws(s, /BUSY/)
})

test('old unfinished runs are forgotten: at most 5 are kept, and none older than 15 minutes', () => {
  const { m, gift, open, start, finish, player } = setup()
  gift(15); open(180)
  const ids = []
  for (let i = 0; i < 7; i++) ids.push(start(A).run.runId)
  assert.deepEqual(player(A).arcade.runs.map((r) => r.id), ids.slice(-5))
  m.advance(45 * SEC)
  assert.throws(() => finish(A, ids[0], 10), UNKNOWN_RUN)
  assert.equal(finish(A, ids[6], 10).result.score, 10)
  m.advance(16 * MIN)
  const late = start(A).run.runId
  assert.deepEqual(player(A).arcade.runs.map((r) => r.id), [late])
})

// ---------------------------------------------------------------- locked games, power-ups, prizes

test('Launch Lap is locked until level 3; Bug Dash is open from the start', () => {
  const { m, gift, open, start, race, passQuiz, approve, player, bank } = setup()
  gift(15); open(180)
  assert.equal(LAP.unlockLevel, 3)
  assert.equal(m.ctx.Game.levelOf(player(B).xp, M).n, 1)
  m.call(B, 'arcadeSync', m.call(B, 'myClasses')[0].id)
  assert.throws(() => start(B, 'lap'), /Launch Lap unlocks at level 3/)
  assert.equal(bank(B), 900) // nothing was taken
  assert.equal(start(B, 'rush').run.seconds, 45)
  // Ava earns her way to level 3.
  let n = 0
  while (m.ctx.Game.levelOf(player(A).xp, M).n < 3) { passQuiz(A, LESSONS[n]); approve(LESSONS[n]); n++ }
  assert.ok(n <= 3)
  const r = race(A, 13000, 'lap') // more than Bug Dash allows, fine for Launch Lap
  assert.deepEqual([r.result.game, r.result.best], ['lap', 13000])
  assert.ok(['card:pit', 'top:helmet', 'bg:track', 'card:speed'].every((k) => r.result.won.includes(k)))
  const s = start(A, 'lap'); m.advance(45 * SEC)
  assert.throws(() => m.call(A, 'arcadeFinish', m.call(A, 'myClasses')[0].id, s.run.runId, LAP.seconds * LAP.maxPerSecond + 1), NOT_COUNTED)
  assert.deepEqual(Object.keys(player(A).arcade.games), ['lap']) // each game has its own best
})

test('Overtime makes each race 5 seconds longer per level: it costs more play time and allows a higher score', () => {
  const { m, cls, gift, open, start, finish, passQuiz, approve, player } = setup()
  for (const lesson of LESSONS.slice(0, 3)) { passQuiz(A, lesson); approve(lesson) }
  gift(15); open(180)
  assert.ok(player(A).xp - player(A).spent >= M.powerups.overtime.prices[0])
  m.call(A, 'buy', cls.id, 'powerup:overtime')
  const before = m.call(A, 'arcadeSync', cls.id).arcade.bank
  const s = start(A)
  assert.equal(s.run.seconds, 50)
  assert.equal(s.run.bank, before - 50)
  m.advance(45 * SEC)
  assert.throws(() => finish(A, s.run.runId, 100), NOT_COUNTED) // 45 s is now too early
  m.advance(5 * SEC)
  assert.throws(() => finish(A, s.run.runId, 50 * RUSH.maxPerSecond + 1), NOT_COUNTED)
  assert.equal(finish(A, s.run.runId, 50 * RUSH.maxPerSecond).result.best, 12500)
  assert.equal(start(B).run.seconds, 45) // Ben did not buy it
})

test('arcade prizes: a high enough best unlocks avatar parts, which can then be worn', () => {
  const { m, cls, gift, open, race } = setup()
  gift(15); open(180)
  assert.throws(() => m.call(A, 'saveAvatar', cls.id, { card: 'dodger' }), /still locked\. Score 2500 in Bug Dash/)
  assert.deepEqual(race(A, 2499).result.won, [])
  assert.deepEqual(race(A, 4000).result.won.sort(), ['bg:arcade', 'card:dodger'])
  assert.deepEqual(race(A, 4500).result.won, []) // already won
  assert.deepEqual(race(A, 8000).result.won.sort(), ['card:champ', 'extra:trophy'])
  assert.equal(m.call(A, 'saveAvatar', cls.id, { card: 'champ', bg: 'arcade' }).player.avatar.card, 'champ')
  assert.throws(() => m.call(B, 'saveAvatar', cls.id, { card: 'champ' }), /still locked/)
})

// ---------------------------------------------------------------- who may play, and what classmates see

test('people who are not in the class are refused everywhere; the teacher is not a player', () => {
  const { m, cls, gift, open, start } = setup()
  gift(15); open(180)
  const run = start(A).run.runId
  m.advance(45 * SEC)
  for (const who of [X, T]) {
    assert.throws(() => m.call(who, 'arcadeStart', cls.id, 'rush'), /only open in your own class/, who)
    assert.throws(() => m.call(who, 'arcadeFinish', cls.id, run, 100), /not in this class/, who)
    assert.throws(() => m.call(who, 'arcadeSync', cls.id), /not in this class/, who)
  }
  assert.throws(() => m.call(A, 'arcadeStart', 'nope', 'rush'), /Class not found/)
  assert.throws(() => m.call(A, 'arcadeSync', 'nope'), /Class not found/)
  assert.ok(!m.rows().some((r) => /^players\//.test(r[0]) && !r[0].endsWith(m.call(A, 'me').uid)), 'no player record was made for them')
  // A student removed from the class can no longer play there.
  m.call(T, 'removeMember', cls.id, m.call(A, 'me').uid)
  assert.throws(() => m.call(A, 'arcadeFinish', cls.id, run, 100), /not in this class/)
})

test('classmates\' cards show arcade bests, but never run ids, the bank or award keys', () => {
  const { m, cls, a, b, gift, open, start, race, passQuiz, approve } = setup()
  passQuiz(A, 'core-hello'); approve('core-hello')
  gift(15); open(180)
  race(A, 4321)
  const pending = start(A).run.runId // an unfinished run
  m.call(A, 'setGoal', cls.id, 'part:top:propeller')
  m.clearCache() // cards are up to a minute old
  for (const viewer of [B, T]) {
    const players = m.call(viewer, 'snapshot', cls.id).players
    const card = players.find((p) => p.uid === a.uid)
    assert.deepEqual(Object.keys(card).sort(), ['arcade', 'avatar', 'prog', 'uid', 'xp'], viewer)
    assert.deepEqual(card.arcade, { rush: { best: 4321, day: '2026-11-19', dayBest: 4321 } })
    assert.deepEqual(players.find((p) => p.uid === b.uid).arcade, {})
    const text = JSON.stringify(players)
    for (const secret of [pending, '"runs"', '"bank"', '"gifts"', '"plays"', '"awards"', 'done:', 'quiz:', 'ship:', 'badge:', '"goal"', 'propeller', '"log"', '"quizFirst"', '"owned"', '@']) assert.ok(!text.includes(secret), viewer + ' can see ' + secret)
  }
  // The same holds for the copy sent with the page.
  const boot = m.page(B).boot
  assert.ok(!JSON.stringify(boot.snapshot).includes(pending))
  assert.equal(boot.player.uid, b.uid)
})

// ---------------------------------------------------------------- the rules themselves (src/game/rules.js)

test('rules: gameUnlocked and raceSeconds', () => {
  const G = createMock().ctx.Game
  const p = G.newPlayer('u1')
  assert.equal(G.gameUnlocked(p, 'rush', M), true)
  assert.equal(G.gameUnlocked(p, 'lap', M), false)
  assert.equal(G.gameUnlocked(p, 'nope', M), false)
  p.xp = M.levels[2].min - 1
  assert.equal(G.gameUnlocked(p, 'lap', M), false)
  p.xp = M.levels[2].min
  assert.equal(G.gameUnlocked(p, 'lap', M), true)
  p.spent = p.xp // spending XP never locks a game again
  assert.equal(G.gameUnlocked(p, 'lap', M), true)
  assert.equal(G.raceSeconds(p, 'rush', M), 45)
  p.powerups.overtime = 2
  assert.equal(G.raceSeconds(p, 'rush', M), 55)
  assert.equal(G.raceSeconds(p, 'lap', M), 55)
})

test('rules: creditGifts adds each gift once, newest last, and stops at the cap', () => {
  const G = createMock().ctx.Game
  const p = G.newPlayer('u1')
  G.creditGifts(p, undefined, M)
  assert.equal(p.arcade.bank, 0)
  const gifts = [{ at: 1000, secs: 60 }, { at: 2000, secs: 120 }]
  G.creditGifts(p, gifts, M)
  assert.deepEqual([p.arcade.bank, p.arcade.gifts], [180, 2000])
  G.creditGifts(p, gifts, M)
  assert.equal(p.arcade.bank, 180)
  G.creditGifts(p, [...gifts, { at: 3000, secs: 300 }], M)
  assert.deepEqual([p.arcade.bank, p.arcade.gifts], [480, 3000])
  G.creditGifts(p, [{ at: 4000, secs: 900 }], M)
  assert.equal(p.arcade.bank, M.arcade.bankCap)
  // An older player record without the arcade part gets one.
  const old = { uid: 'u2', xp: 0, powerups: {} }
  G.creditGifts(old, [{ at: 5, secs: 30 }], M)
  assert.equal(old.arcade.bank, 30)
})

test('rules: arcadeStart and arcadeFinish use the clock and run id they are given, not the page\'s', () => {
  const G = createMock().ctx.Game
  const p = G.newPlayer('u1')
  p.arcade = { bank: 100, runs: [], plays: 0, games: {}, gifts: 0 }
  assert.throws(() => G.arcadeStart(p, 'rush', M, { now: 1000, open: false, runId: 'r1' }), /closed/)
  assert.throws(() => G.arcadeStart(p, 'lap', M, { now: 1000, open: true, runId: 'r1' }), /unlocks at level 3/)
  assert.throws(() => G.arcadeStart(p, 'nope', M, { now: 1000, open: true, runId: 'r1' }), /Unknown game/)
  assert.equal(p.arcade.bank, 100)
  const s = G.arcadeStart(p, 'rush', M, { now: 1000, open: true, runId: 'r1' })
  assert.deepEqual({ ...s }, { runId: 'r1', seconds: 45, bank: 55 })
  assert.deepEqual({ ...p.arcade.runs[0] }, { id: 'r1', at: 1000, game: 'rush', secs: 45 })
  assert.throws(() => G.arcadeFinish(p, 'r1', 500, M, { now: 1000 + 41999, today: 'd1' }), /could not be counted/)
  // (The server does not save a refused finish, so here the run is put back by hand.)
  p.arcade.runs = [{ id: 'r1', at: 1000, game: 'rush', secs: 45 }]
  const f = G.arcadeFinish(p, 'r1', 500, M, { now: 1000 + 45000, today: 'd1' })
  assert.deepEqual([f.game, f.score, f.best, f.dayBest, f.newBest], ['rush', 500, 500, 500, true])
  assert.throws(() => G.arcadeFinish(p, 'r1', 500, M, { now: 1000 + 45000, today: 'd1' }), /not known or was already counted/)
  assert.equal(p.xp, 0)
})
