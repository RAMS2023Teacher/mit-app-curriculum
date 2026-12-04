// 🦈 Pitch Day: markets, pitches and funding rounds, checked through the real server (apps-script/Code.gs).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { createMock } = require('./gas-mock.cjs')

const M = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'manifest.json'), 'utf8'))
const at = (name) => name + '@holliston.k12.ma.us'
const T = at('teacher')
const T2 = at('other.teacher')
const A = at('ava') // Ava and Ben are partners in "Alpha"
const B = at('ben')
const C = at('cam') // Cam runs "Gamma" alone
const D = at('dee') // Dee runs "Delta" alone
const X = at('stranger') // has an account, is not in the class
const NOT_OPEN = /funding round is not open/
const BUSY = /BUSY:/

function setup() {
  const m = createMock()
  m.call(T, 'me'); m.call(T, 'setName', 'Mr. P'); m.call(T, 'setRole', 'teacher')
  const cls = m.call(T, 'createClass', 'Period 1')
  const uid = {}
  for (const [e, n] of [[A, 'Ava R.'], [B, 'Ben K.'], [C, 'Cam T.'], [D, 'Dee W.']]) { uid[e] = m.call(e, 'me').uid; m.call(e, 'setName', n); m.call(e, 'setRole', 'student'); m.call(e, 'joinClass', cls.joinCode) }
  m.call(X, 'me'); m.call(X, 'setRole', 'student')
  const alpha = m.call(A, 'createCompany', cls.id, { name: 'Alpha', tagline: '', logo: {} })
  m.call(B, 'joinCompany', cls.id, alpha.inviteCode)
  const gamma = m.call(C, 'createCompany', cls.id, { name: 'Gamma', tagline: '', logo: {} })
  const delta = m.call(D, 'createCompany', cls.id, { name: 'Delta', tagline: '', logo: {} })
  const snap = (email) => m.call(email, 'snapshot', cls.id)
  const company = (co, email = T) => snap(email).companies.find((c) => c.id === co.id)
  const open = (opts) => m.call(T, 'roundOpen', cls.id, opts)
  const invest = (email, rid, alloc) => m.call(email, 'invest', cls.id, rid, alloc)
  /** The round as `email` sees it. */
  const round = (email, rid) => snap(email).rounds.find((r) => r.id === rid)
  const player = (email) => m.call(email, 'player', cls.id)
  const badges = (email) => Object.keys(player(email).awards).filter((k) => k.startsWith('badge:')).map((k) => k.slice(6)).sort()
  return { m, cls, uid, alpha, gamma, delta, snap, company, open, invest, round, player, badges, close: (rid) => m.call(T, 'roundClose', cls.id, rid) }
}
/** { companyId: n } with zeros left out, so "0" and "never invested" compare the same. */
const nonZero = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== 0))

// ---------------------------------------------------------------- markets

test('setMarket: a company picks its main market, then a second one to diversify into', () => {
  const { m, cls, alpha, company } = setup()
  m.call(A, 'snapshot', cls.id) // a cached class summary must not hide the change
  m.call(A, 'setMarket', cls.id, alpha.id, 'gamers')
  assert.equal(company(alpha, A).market, 'gamers')
  assert.deepEqual(company(alpha, A).markets, ['gamers'])
  m.call(B, 'setMarket', cls.id, alpha.id, 'pets', 1) // a partner may choose too
  assert.deepEqual(company(alpha).markets, ['gamers', 'pets'])
  assert.equal(company(alpha).market, 'gamers')
  m.call(A, 'setMarket', cls.id, alpha.id, 'students', 0)
  assert.deepEqual([company(alpha).market, company(alpha).markets], ['students', ['students', 'pets']])
  m.call(A, 'setMarket', cls.id, alpha.id, 'athletes', true)
  assert.deepEqual(company(alpha).markets, ['students', 'athletes'])
  m.call(T, 'setMarket', cls.id, alpha.id, 'families') // the teacher can fix one
  assert.deepEqual(company(alpha, C).markets, ['families', 'athletes'])
  assert.equal(company(alpha).name, 'Alpha') // nothing else on the company changes
})

test('setMarket: members only; unknown markets, a second market first, and the same market twice are refused', () => {
  const { m, cls, alpha, gamma, company } = setup()
  assert.ok(M.markets.includes('gamers') && !M.markets.includes('aliens'))
  for (const bad of ['aliens', '', null, 'Gamers', 0, ['gamers']]) assert.throws(() => m.call(A, 'setMarket', cls.id, alpha.id, bad), /Unknown market/, String(bad))
  assert.throws(() => m.call(C, 'setMarket', cls.id, alpha.id, 'gamers'), /not in that company/)
  assert.throws(() => m.call(X, 'setMarket', cls.id, alpha.id, 'gamers'), /not in that company/)
  assert.throws(() => m.call(A, 'setMarket', cls.id, 'nope', 'gamers'), /Company not found/)
  assert.throws(() => m.call(A, 'setMarket', 'nope', alpha.id, 'gamers'), /Company not found/)
  assert.throws(() => m.call(C, 'setMarket', cls.id, gamma.id, 'pets', 1), /Pick your main market first/)
  assert.equal(company(gamma).markets, undefined)
  m.call(A, 'setMarket', cls.id, alpha.id, 'gamers')
  assert.throws(() => m.call(A, 'setMarket', cls.id, alpha.id, 'gamers', 1), /Pick a different market/)
  m.call(A, 'setMarket', cls.id, alpha.id, 'pets', 1)
  assert.throws(() => m.call(A, 'setMarket', cls.id, alpha.id, 'pets', 0), /Pick a different market/)
  assert.deepEqual(company(alpha).markets, ['gamers', 'pets'])
  m.call(A, 'setMarket', cls.id, alpha.id, 'gamers') // choosing the same one again is fine
  assert.deepEqual(company(alpha).markets, ['gamers', 'pets'])
  m.fail.lock = 1
  assert.throws(() => m.call(A, 'setMarket', cls.id, alpha.id, 'creators'), BUSY) // saved under the lock
})

test('setMarket: a company saved before there were two markets keeps its market', () => {
  const { m, cls, gamma, company } = setup()
  const row = m.dataSheet().rows.find((r) => r[0] === 'companies/' + cls.id + '/' + gamma.id)
  row[1] = JSON.stringify({ ...JSON.parse(row[1]), market: 'shops' })
  m.clearCache()
  m.call(C, 'setMarket', cls.id, gamma.id, 'community', 1)
  assert.deepEqual([company(gamma).market, company(gamma).markets], ['shops', ['shops', 'community']])
})

// ---------------------------------------------------------------- the pitch

test('updateCompany: the pitch is saved by members (or the teacher), with every field cut to its limit', () => {
  const { m, cls, alpha, company } = setup()
  const long = 'x'.repeat(1000)
  m.call(A, 'snapshot', cls.id)
  m.call(A, 'updateCompany', cls.id, alpha.id, { pitch: { product: long, oneLiner: long, problem: long, ask: long, link: 'https://' + long } })
  const p = company(alpha, C).pitch // other companies can read it: they are the investors
  assert.deepEqual(Object.keys(p).sort(), ['ask', 'link', 'oneLiner', 'problem', 'product'])
  assert.deepEqual([p.product.length, p.oneLiner.length, p.problem.length, p.ask.length, p.link.length], [40, 140, 200, 200, 300])
  assert.deepEqual([company(alpha).name, company(alpha).tagline], ['Alpha', '']) // name and tagline are untouched
  // A short pitch is kept as typed; missing fields are empty, extra ones are dropped.
  m.call(B, 'updateCompany', cls.id, alpha.id, { pitch: { product: 'Pet Pal', oneLiner: 'Never forget to feed the cat.', secret: 'x', xp: 9999 } })
  assert.deepEqual(company(alpha).pitch, { product: 'Pet Pal', oneLiner: 'Never forget to feed the cat.', problem: '', ask: '', link: '' })
  m.call(T, 'updateCompany', cls.id, alpha.id, { pitch: { product: 7, ask: null } })
  assert.deepEqual(company(alpha).pitch, { product: '7', oneLiner: '', problem: '', ask: '', link: '' })
  // Changing the name does not wipe the pitch, and name and tagline keep their own limits.
  m.call(A, 'updateCompany', cls.id, alpha.id, { name: long, tagline: long })
  const co = company(alpha)
  assert.deepEqual([co.name.length, co.tagline.length, co.pitch.product], [28, 48, '7'])
})

test('updateCompany: only people in the company (or the teacher) can change it; nothing else on it can be set', () => {
  const { m, cls, uid, alpha, company } = setup()
  const patch = { pitch: { product: 'Hacked' }, name: 'Hacked' }
  assert.throws(() => m.call(C, 'updateCompany', cls.id, alpha.id, patch), /not in that company/)
  assert.throws(() => m.call(X, 'updateCompany', cls.id, alpha.id, patch), /not in that company/)
  assert.throws(() => m.call(A, 'updateCompany', cls.id, 'nope', patch), /Company not found/)
  assert.deepEqual([company(alpha).name, company(alpha).pitch], ['Alpha', undefined])
  m.call(A, 'updateCompany', cls.id, alpha.id, { bonus: [{ id: 'x', label: 'Free', xp: 9999 }], memberIds: [uid[A]], quizzes: {}, market: 'aliens', pitch: { product: 'Ok' } })
  const co = company(alpha)
  assert.deepEqual([co.bonus, co.memberIds.length, co.market, co.pitch.product], [undefined, 2, undefined, 'Ok'])
  m.fail.lock = 1
  assert.throws(() => m.call(A, 'updateCompany', cls.id, alpha.id, patch), BUSY)
})

// ---------------------------------------------------------------- opening a round

test('roundOpen: teacher only; sensible defaults; odd numbers fall back to the defaults', () => {
  const { m, cls, open, close, snap } = setup()
  m.state.props.TEACHER_EMAILS = T2
  m.call(T2, 'me'); m.call(T2, 'setRole', 'teacher')
  for (const who of [A, X, T2]) assert.throws(() => m.call(who, 'roundOpen', cls.id, {}), /Only the teacher/, who)
  assert.throws(() => m.call(T, 'roundOpen', 'nope', {}), /Only the teacher/)
  assert.deepEqual(snap(T).rounds, [])
  let r = open()
  assert.deepEqual({ ...r, id: 0, openedAt: 0 }, { id: 0, name: 'Pitch Day', status: 'open', budget: 1000, sharkBudget: 5000, goal: 2000, hide: true, openedAt: 0, closedAt: 0, totals: {}, backers: {}, shark: {} })
  assert.match(r.id, /^[a-z0-9]{8,}$/)
  close(r.id)
  m.advance(1000)
  r = open({ name: 'Demo Day ' + 'x'.repeat(100), budget: 505.4, sharkBudget: 0, goal: 0, hide: false, status: 'closed', totals: { a: 1 }, results: {} })
  assert.deepEqual([r.name.length, r.budget, r.sharkBudget, r.goal, r.hide, r.status, r.totals, r.results], [40, 505, 0, 0, false, 'open', {}, undefined])
  close(r.id)
  m.advance(1000)
  r = open({ budget: 5, sharkBudget: -1, goal: -5, hide: 0 })
  assert.deepEqual([r.budget, r.sharkBudget, r.goal, r.hide], [1000, 5000, 2000, true])
  close(r.id)
  m.advance(1000)
  r = open({ budget: 'lots', sharkBudget: 1e9, goal: 1e12, name: '' })
  assert.deepEqual([r.budget, r.sharkBudget, r.goal, r.name], [1000, 5000, 2000, 'Pitch Day'])
  // Everyone sees the rounds oldest first.
  assert.deepEqual(snap(A).rounds.map((x) => x.status), ['closed', 'closed', 'closed', 'open'])
  assert.equal(snap(A).rounds[3].id, r.id)
})

test('roundOpen: only one round can be open at a time', () => {
  const { m, cls, open, close, snap } = setup()
  const first = open({ name: 'One' })
  assert.throws(() => open({ name: 'Two' }), /Close the open round first/)
  assert.equal(snap(T).rounds.length, 1)
  close(first.id)
  const second = open({ name: 'Two' })
  assert.notEqual(second.id, first.id)
  assert.throws(() => open({ name: 'Three' }), /Close the open round first/)
  assert.deepEqual(snap(T).rounds.map((r) => [r.name, r.status]), [['One', 'closed'], ['Two', 'open']])
  // Another class has its own rounds.
  const other = m.call(T, 'createClass', 'Period 2')
  assert.equal(m.call(T, 'roundOpen', other.id, {}).status, 'open')
  m.fail.lock = 1
  assert.throws(() => m.call(T, 'roundOpen', other.id, {}), BUSY)
})

// ---------------------------------------------------------------- investing

test('invest: other companies only, in steps of $10, never more than the budget', () => {
  const { alpha, gamma, delta, open, invest, round } = setup()
  const r = open({ budget: 1000, hide: false })
  assert.throws(() => invest(A, r.id, { [alpha.id]: 100 }), /cannot invest in your own company/)
  assert.throws(() => invest(B, r.id, { [gamma.id]: 100, [alpha.id]: 10 }), /cannot invest in your own company/)
  assert.throws(() => invest(C, r.id, { [alpha.id]: 15 }), /steps of \$10/)
  assert.throws(() => invest(C, r.id, { [alpha.id]: 104.9 }), /steps of \$10/)
  assert.throws(() => invest(C, r.id, { [alpha.id]: 1010 }), /That is \$10 more than you have/)
  assert.throws(() => invest(C, r.id, { [alpha.id]: 600, [delta.id]: 600 }), /That is \$200 more than you have/)
  assert.throws(() => invest(C, r.id, { nope: 100 }), /not in this class/)
  assert.deepEqual(nonZero(round(T, r.id).totals), {}) // a refused investment changes nothing
  // Everything in one company, or spread out; nothing, negative amounts and junk are simply left out.
  assert.deepEqual(invest(C, r.id, { [alpha.id]: 1000 }), { alloc: { [alpha.id]: 1000 }, left: 0 })
  assert.deepEqual(invest(D, r.id, { [alpha.id]: 300, [gamma.id]: 200 }), { alloc: { [alpha.id]: 300, [gamma.id]: 200 }, left: 500 })
  assert.deepEqual(invest(A, r.id, { [gamma.id]: 0, [delta.id]: -500, [alpha.id]: 'lots', nope: null }), { alloc: {}, left: 1000 })
  assert.deepEqual(invest(B, r.id, { [gamma.id]: '250' }), { alloc: { [gamma.id]: 250 }, left: 750 })
  assert.deepEqual(invest(B, r.id), { alloc: {}, left: 1000 })
  assert.deepEqual(nonZero(round(T, r.id).totals), { [alpha.id]: 1300, [gamma.id]: 200 })
  assert.deepEqual(nonZero(round(T, r.id).backers), { [alpha.id]: 2, [gamma.id]: 1 })
})

test('invest: each new allocation replaces the old one, and the totals and backer counts follow', () => {
  const { alpha, gamma, delta, open, invest, round } = setup()
  const r = open({ budget: 1000 })
  const see = () => { const x = round(T, r.id); return [nonZero(x.totals), nonZero(x.backers)] }
  invest(C, r.id, { [alpha.id]: 500 })
  assert.deepEqual(see(), [{ [alpha.id]: 500 }, { [alpha.id]: 1 }])
  invest(D, r.id, { [alpha.id]: 100, [gamma.id]: 900 })
  assert.deepEqual(see(), [{ [alpha.id]: 600, [gamma.id]: 900 }, { [alpha.id]: 2, [gamma.id]: 1 }])
  // Cam changes his mind: less in Alpha, some in Delta.
  invest(C, r.id, { [alpha.id]: 200, [delta.id]: 300 })
  assert.deepEqual(see(), [{ [alpha.id]: 300, [gamma.id]: 900, [delta.id]: 300 }, { [alpha.id]: 2, [gamma.id]: 1, [delta.id]: 1 }])
  // The same again changes nothing (a retried request must not count twice).
  invest(C, r.id, { [alpha.id]: 200, [delta.id]: 300 })
  assert.deepEqual(see(), [{ [alpha.id]: 300, [gamma.id]: 900, [delta.id]: 300 }, { [alpha.id]: 2, [gamma.id]: 1, [delta.id]: 1 }])
  // The whole budget may be moved in one go (the old allocation does not count against the new one).
  invest(C, r.id, { [delta.id]: 1000 })
  assert.deepEqual(see(), [{ [alpha.id]: 100, [gamma.id]: 900, [delta.id]: 1000 }, { [alpha.id]: 1, [gamma.id]: 1, [delta.id]: 1 }])
  // Zeroing: everything comes back out.
  invest(C, r.id, {})
  assert.deepEqual(see(), [{ [alpha.id]: 100, [gamma.id]: 900 }, { [alpha.id]: 1, [gamma.id]: 1 }])
  invest(D, r.id, { [alpha.id]: 0, [gamma.id]: 0 })
  assert.deepEqual(see(), [{}, {}])
  const x = round(T, r.id)
  assert.ok(Object.values(x.totals).every((v) => v === 0) && Object.values(x.backers).every((v) => v === 0), 'never negative')
})

test('invest: the teacher invests as the Shark, with the Shark\'s own budget', () => {
  const { m, cls, alpha, gamma, delta, open, invest, round } = setup()
  const r = open({ budget: 500, sharkBudget: 3000 })
  assert.deepEqual(invest(T, r.id, { [alpha.id]: 2000, [delta.id]: 1000 }), { alloc: { [alpha.id]: 2000, [delta.id]: 1000 }, left: 0 })
  assert.throws(() => invest(T, r.id, { [alpha.id]: 3010 }), /That is \$10 more than you have/)
  assert.throws(() => invest(T, r.id, { [alpha.id]: 25 }), /steps of \$10/)
  assert.throws(() => invest(C, r.id, { [alpha.id]: 510 }), /That is \$10 more/) // students keep the student budget
  let x = round(T, r.id)
  assert.deepEqual(nonZero(x.shark), { [alpha.id]: 2000, [delta.id]: 1000 })
  assert.deepEqual(nonZero(x.totals), { [alpha.id]: 2000, [delta.id]: 1000 })
  assert.deepEqual(nonZero(x.backers), { [alpha.id]: 1, [delta.id]: 1 })
  invest(C, r.id, { [alpha.id]: 500 })
  invest(T, r.id, { [gamma.id]: 3000 }) // the Shark changes its mind
  x = round(T, r.id)
  assert.deepEqual(nonZero(x.shark), { [gamma.id]: 3000 })
  assert.deepEqual(nonZero(x.totals), { [alpha.id]: 500, [gamma.id]: 3000 })
  assert.deepEqual(nonZero(x.backers), { [alpha.id]: 1, [gamma.id]: 1 })
  // The Shark's money is kept apart from the students' in storage (nobody's id is "shark").
  assert.ok(m.rows().some((row) => row[0] === 'invest/' + cls.id + '/' + r.id + '/shark'))
  // With no Shark budget the teacher cannot invest at all.
  m.call(T, 'roundClose', cls.id, r.id)
  const none = open({ sharkBudget: 0 })
  assert.throws(() => invest(T, none.id, { [alpha.id]: 10 }), /more than you have/)
})

test('invest: outsiders, closed rounds and unknown rounds are refused', () => {
  const { m, cls, uid, alpha, gamma, open, close, invest, round } = setup()
  assert.throws(() => invest(C, 'nope', { [alpha.id]: 100 }), NOT_OPEN) // no round at all yet
  const r = open({})
  assert.throws(() => invest(X, r.id, { [alpha.id]: 100 }), /not in this class/)
  assert.throws(() => invest(X, r.id, {}), /not in this class/)
  assert.throws(() => invest(C, 'nope', { [alpha.id]: 100 }), NOT_OPEN)
  assert.throws(() => m.call(C, 'invest', 'nope', r.id, { [alpha.id]: 100 }), NOT_OPEN)
  // A company from another class cannot be funded from this one.
  const other = m.call(T, 'createClass', 'Period 2')
  m.call(X, 'joinClass', other.joinCode)
  const far = m.call(X, 'createCompany', other.id, { name: 'Far', tagline: '', logo: {} })
  assert.throws(() => invest(C, r.id, { [far.id]: 100 }), /not in this class/)
  // A student removed from the class can no longer invest.
  m.call(T, 'removeMember', cls.id, uid[D])
  assert.throws(() => invest(D, r.id, { [alpha.id]: 100 }), /not in this class/)
  invest(C, r.id, { [alpha.id]: 100 })
  close(r.id)
  assert.throws(() => invest(C, r.id, { [alpha.id]: 200 }), NOT_OPEN)
  assert.throws(() => invest(T, r.id, { [gamma.id]: 200 }), NOT_OPEN)
  assert.equal(round(T, r.id).totals[alpha.id], 100)
  m.fail.lock = 1
  assert.throws(() => invest(C, open({}).id, { [alpha.id]: 100 }), BUSY)
})

test('myInvest: everyone sees their own investments only, per round; the teacher sees the Shark\'s', () => {
  const { m, cls, alpha, gamma, delta, open, close, invest } = setup()
  const mine = (email) => m.call(email, 'myInvest', cls.id)
  assert.deepEqual(mine(C), {})
  const r1 = open({})
  assert.deepEqual(mine(C), {})
  invest(C, r1.id, { [alpha.id]: 400 })
  invest(D, r1.id, { [gamma.id]: 700 })
  invest(T, r1.id, { [delta.id]: 2500 })
  assert.deepEqual(mine(C), { [r1.id]: { [alpha.id]: 400 } })
  assert.deepEqual(mine(D), { [r1.id]: { [gamma.id]: 700 } })
  assert.deepEqual(mine(T), { [r1.id]: { [delta.id]: 2500 } })
  assert.deepEqual(mine(A), {})
  assert.deepEqual(mine(X), {})
  invest(C, r1.id, { [delta.id]: 50 })
  assert.deepEqual(mine(C), { [r1.id]: { [delta.id]: 50 } })
  close(r1.id); m.advance(1000)
  const r2 = open({})
  invest(C, r2.id, { [alpha.id]: 1000 })
  assert.deepEqual(mine(C), { [r1.id]: { [delta.id]: 50 }, [r2.id]: { [alpha.id]: 1000 } })
  // A plain read: no lock, and it can ride in a batch.
  m.fail.lock = 1
  assert.deepEqual(m.call(C, 'batch', [['myInvest', [cls.id]]])[0].ok, mine(C))
  assert.equal(m.fail.lock, 1)
})

// ---------------------------------------------------------------- secret totals

test('while a secret round is open, students cannot see totals, backers or the Shark\'s money; the teacher can', () => {
  const { m, cls, alpha, gamma, delta, open, invest, round } = setup()
  const r = open({ budget: 1000, goal: 1500, name: 'Secret Round' }) // hide is on unless switched off
  invest(C, r.id, { [alpha.id]: 770 })
  invest(D, r.id, { [alpha.id]: 330, [gamma.id]: 670 })
  invest(T, r.id, { [delta.id]: 4990 })
  /** Is any of the invested amounts (or a sum of them) anywhere in this answer, as a value? */
  const leaks = (answer) => /[:\[,"](770|330|670|1100|4990)[,}\]"]/.test(JSON.stringify(answer))
  const checkHidden = (seen, who) => {
    assert.deepEqual([seen.totals, seen.backers, seen.shark], [{}, {}, {}], who)
    assert.ok(!('results' in seen), who)
    // What they do need is there: the round, their budget and the goal.
    assert.deepEqual([seen.name, seen.status, seen.budget, seen.goal, seen.hide], ['Secret Round', 'open', 1000, 1500, true], who)
    assert.ok(!leaks(seen), who + ' can see an amount')
  }
  for (const who of [A, B, C, D]) checkHidden(round(who, r.id), who)
  m.clearCache() // also when nothing is cached
  checkHidden(round(A, r.id), 'A, cold')
  checkHidden(m.page(C).boot.snapshot.rounds[0], 'the copy sent with the page')
  checkHidden(m.call(C, 'batch', [['snapshot', [cls.id]]])[0].ok.rounds[0], 'in a batch')
  // No other answer a student can get gives the totals away.
  const everything = JSON.stringify([m.call(C, 'snapshot', cls.id), m.call(C, 'myClasses'), m.call(C, 'player', cls.id), m.call(C, 'desk', cls.id), m.call(A, 'myInvest', cls.id), invest(A, r.id, {})])
  assert.ok(!leaks(JSON.parse(everything)), 'a student can see an amount')
  assert.ok(leaks(round(T, r.id)), 'the check itself works')
  // The teacher sees it all, live.
  const seen = round(T, r.id)
  assert.deepEqual(nonZero(seen.totals), { [alpha.id]: 1100, [gamma.id]: 670, [delta.id]: 4990 })
  assert.deepEqual(nonZero(seen.backers), { [alpha.id]: 2, [gamma.id]: 1, [delta.id]: 1 })
  assert.deepEqual(nonZero(seen.shark), { [delta.id]: 4990 })
  // Looking as a student never changes what is saved or what the teacher sees next.
  round(A, r.id)
  assert.deepEqual(nonZero(round(T, r.id).totals), { [alpha.id]: 1100, [gamma.id]: 670, [delta.id]: 4990 })
  // A stranger sees nothing at all.
  assert.throws(() => m.call(X, 'snapshot', cls.id), /not in this class/)
})

test('a round opened with live totals shows them to students; a closed secret round shows its results', () => {
  const { alpha, gamma, open, close, invest, round } = setup()
  const live = open({ hide: false })
  invest(C, live.id, { [alpha.id]: 400 })
  invest(T, live.id, { [gamma.id]: 900 })
  assert.deepEqual(nonZero(round(A, live.id).totals), { [alpha.id]: 400, [gamma.id]: 900 })
  assert.deepEqual(nonZero(round(A, live.id).shark), { [gamma.id]: 900 })
  close(live.id)
  const secret = open({ goal: 500 })
  invest(D, secret.id, { [alpha.id]: 600 })
  assert.deepEqual(round(A, secret.id).totals, {})
  close(secret.id)
  const seen = round(A, secret.id)
  assert.equal(seen.status, 'closed')
  assert.deepEqual(nonZero(seen.totals), { [alpha.id]: 600 })
  assert.deepEqual(seen.results[alpha.id], { raised: 600, backers: 1, shark: 0, xp: 250, tags: ['funded', 'top'] })
})

// ---------------------------------------------------------------- closing a round

/** Alpha: funded and top. Gamma: nothing. Delta: the Shark's pick. */
function pitchDay(s) {
  const { alpha, gamma, delta, open, invest } = s
  const r = open({ name: 'Pitch Day 1', budget: 1000, sharkBudget: 5000, goal: 1500 })
  invest(C, r.id, { [alpha.id]: 1000 })
  invest(D, r.id, { [alpha.id]: 600, [gamma.id]: 400 })
  invest(A, r.id, { [gamma.id]: 200, [delta.id]: 300 })
  invest(T, r.id, { [delta.id]: 500, [gamma.id]: 100 })
  return r
}

test('roundClose: teacher only, once; the results say what each company raised and won', () => {
  const s = setup(); const { m, cls, alpha, gamma, delta, close, round } = s
  const r = pitchDay(s)
  m.state.props.TEACHER_EMAILS = T2
  m.call(T2, 'me'); m.call(T2, 'setRole', 'teacher')
  for (const who of [A, C, X, T2]) assert.throws(() => m.call(who, 'roundClose', cls.id, r.id), /Only the teacher/, who)
  assert.throws(() => close('nope'), NOT_OPEN)
  assert.equal(round(T, r.id).status, 'open')
  m.advance(1000)
  const out = close(r.id)
  assert.equal(out.status, 'closed')
  assert.ok(out.closedAt > out.openedAt)
  assert.deepEqual(out.results, {
    [alpha.id]: { raised: 1600, backers: 2, shark: 0, xp: 250, tags: ['funded', 'top'] },
    [gamma.id]: { raised: 700, backers: 3, shark: 100, xp: 0, tags: [] },
    [delta.id]: { raised: 800, backers: 2, shark: 500, xp: 50, tags: ['shark'] },
  })
  assert.throws(() => close(r.id), NOT_OPEN)
  // Students now see the same results.
  for (const who of [A, C]) assert.deepEqual(round(who, r.id), out, who)
  m.clearCache()
  assert.deepEqual(round(D, r.id), out)
  m.fail.lock = 1
  assert.throws(() => close(s.open({}).id), BUSY) // saved under the lock
})

test('roundClose: company bonus XP: funded +100, most raised +150, the Shark\'s pick +50', () => {
  const s = setup(); const { m, cls, alpha, gamma, delta, close, company } = s
  m.call(A, 'snapshot', cls.id) // a cached class summary must not hide the bonus
  const r = pitchDay(s)
  close(r.id)
  assert.deepEqual(company(alpha, A).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 250 }])
  assert.deepEqual(company(delta, A).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 50 }])
  assert.equal(company(gamma, A).bonus, undefined)
  // A second round adds a second entry; each round pays once.
  m.advance(1000)
  const r2 = s.open({ name: 'Pitch Day 2', goal: 300 })
  s.invest(C, r2.id, { [delta.id]: 300 })
  s.invest(T, r2.id, { [delta.id]: 10 })
  close(r2.id)
  assert.deepEqual(company(delta).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 50 }, { id: r2.id, label: 'Pitch Day 2', xp: 300 }])
  assert.deepEqual(company(alpha).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 250 }])
})

test('roundClose: each prize stands alone (funded without being top, a tie for top, no goal, nobody invested)', () => {
  const s = setup(); const { m, alpha, gamma, delta, open, invest, close, company, badges } = s
  // Two companies tie for the most; both reach the goal; Delta raises less but also reaches it.
  let r = open({ budget: 1000, goal: 400 })
  invest(C, r.id, { [alpha.id]: 500, [delta.id]: 400 })
  invest(A, r.id, { [gamma.id]: 500 })
  let out = close(r.id)
  assert.deepEqual([out.results[alpha.id].tags, out.results[gamma.id].tags, out.results[delta.id].tags], [['funded', 'top'], ['funded', 'top'], ['funded']])
  assert.deepEqual([out.results[alpha.id].xp, out.results[delta.id].xp], [250, 100])
  assert.deepEqual(badges(C), ['funded', 'investor'])
  assert.deepEqual(badges(A), ['funded', 'investor'])
  assert.deepEqual(badges(D), ['funded'])
  // No goal (0): nobody is "funded", the top company still wins.
  m.advance(1000)
  r = open({ goal: 0 })
  invest(D, r.id, { [gamma.id]: 10 })
  out = close(r.id)
  assert.deepEqual(out.results[gamma.id], { raised: 10, backers: 1, shark: 0, xp: 150, tags: ['top'] })
  assert.deepEqual(out.results[alpha.id], { raised: 0, backers: 0, shark: 0, xp: 0, tags: [] })
  // Nobody invested at all: no prizes, no bonus, no badges.
  m.advance(1000)
  const before = [company(alpha).bonus, company(gamma).bonus, company(delta).bonus, badges(B)]
  r = open({ goal: 0 })
  invest(C, r.id, { [alpha.id]: 500 }); invest(C, r.id, {})
  invest(T, r.id, { [alpha.id]: 500 }); invest(T, r.id, {})
  out = close(r.id)
  for (const co of [alpha, gamma, delta]) assert.deepEqual(out.results[co.id], { raised: 0, backers: 0, shark: 0, xp: 0, tags: [] })
  assert.deepEqual([company(alpha).bonus, company(gamma).bonus, company(delta).bonus, badges(B)], before)
})

test('roundClose: badges reach the right students: Fully Funded, Shark\'s Pick, Sharp Investor', () => {
  const s = setup(); const { close, badges, player, uid, snap } = s
  const r = pitchDay(s)
  for (const who of [A, B, C, D]) assert.deepEqual(badges(who), [], who + ' before')
  for (const who of [A, B, C, D]) player(who) // a cached record must not hide the new badge
  close(r.id)
  assert.deepEqual(badges(A), ['funded']) // Alpha reached its goal (Ava backed Gamma and Delta, not the winner)
  assert.deepEqual(badges(B), ['funded']) // every partner gets it, even one who did not invest
  assert.deepEqual(badges(C), ['investor']) // backed the top company
  assert.deepEqual(badges(D), ['investor', 'shark']) // backed the winner, and the Shark's biggest stake was in Delta
  for (const who of [A, B, C]) assert.equal(player(who).xp, M.xp.badge, who)
  assert.equal(player(D).xp, 2 * M.xp.badge)
  assert.ok(player(D).awards['gift:shark'] !== undefined && player(D).awards['gift:investor'] !== undefined)
  // The title cards that go with the badges can now be worn.
  assert.equal(s.m.call(D, 'saveAvatar', s.cls.id, { card: 'shark' }).player.avatar.card, 'shark')
  assert.throws(() => s.m.call(C, 'saveAvatar', s.cls.id, { card: 'funded' }), /still locked/)
  // The teacher (the Shark) is not a player and gets nothing; classmates' cards show no award details.
  assert.ok(!s.m.rows().some((row) => /^players\/.*\/shark$/.test(row[0])))
  s.m.clearCache()
  assert.ok(!JSON.stringify(snap(A).players).includes('gift:'))
  assert.equal(snap(A).players.find((p) => p.uid === uid[D]).xp, player(D).xp)
})

test('roundClose: closing the same round again (if it ever happened) pays nothing twice', () => {
  const s = setup(); const { m, cls, alpha, delta, close, company, player, round } = s
  const r = pitchDay(s)
  const first = close(r.id)
  const xp = [A, B, C, D].map((who) => player(who).xp)
  // Force the round open again behind the server's back.
  const row = m.dataSheet().rows.find((x) => x[0] === 'rounds/' + cls.id)
  const doc = JSON.parse(row[1])
  doc.rounds[r.id].status = 'open'
  row[1] = JSON.stringify(doc)
  m.clearCache()
  const second = close(r.id)
  assert.deepEqual(second.results, first.results)
  assert.deepEqual(company(alpha).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 250 }])
  assert.deepEqual(company(delta).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 50 }])
  assert.deepEqual([A, B, C, D].map((who) => player(who).xp), xp)
  assert.equal(round(T, r.id).status, 'closed')
})

test('roundClose: the results come from what each investor actually saved, even if a save failed half-way', () => {
  const s = setup(); const { m, alpha, gamma, open, invest, close, round } = s
  const r = open({ budget: 1000, goal: 500 })
  // Cam's investment is saved, but the round's running total is not (the sheet is busy)…
  m.fail.write = 4
  assert.throws(() => invest(C, r.id, { [alpha.id]: 500 }), BUSY)
  m.fail.write = 0
  // …so the page tries again, with the same amounts.
  assert.deepEqual(invest(C, r.id, { [alpha.id]: 500 }), { alloc: { [alpha.id]: 500 }, left: 500 })
  invest(D, r.id, { [gamma.id]: 300 })
  assert.deepEqual(s.m.call(C, 'myInvest', s.cls.id), { [r.id]: { [alpha.id]: 500 } })
  const out = close(r.id)
  assert.deepEqual(out.results[alpha.id], { raised: 500, backers: 1, shark: 0, xp: 250, tags: ['funded', 'top'] })
  assert.deepEqual(out.results[gamma.id], { raised: 300, backers: 1, shark: 0, xp: 0, tags: [] })
  assert.deepEqual(nonZero(round(A, r.id).totals), { [alpha.id]: 500, [gamma.id]: 300 })
  assert.deepEqual(s.badges(C), ['investor'])
})

test('roundClose: a failed close can simply be tried again', () => {
  const s = setup(); const { m, alpha, delta, close, company, round, badges } = s
  const r = pitchDay(s)
  m.fail.write = 99
  assert.throws(() => close(r.id), BUSY)
  m.fail.write = 0
  assert.equal(round(T, r.id).status, 'open')
  const out = close(r.id)
  assert.equal(out.results[alpha.id].xp, 250)
  assert.deepEqual(company(alpha).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 250 }])
  assert.deepEqual(company(delta).bonus, [{ id: r.id, label: 'Pitch Day 1', xp: 50 }])
  assert.deepEqual([badges(A), badges(B), badges(C), badges(D)], [['funded'], ['funded'], ['investor'], ['investor', 'shark']])
})

test('investing does not rebuild the class summary; a snapshot during the round reads at most one record', () => {
  const s = setup(); const { m, cls, alpha, open, invest } = s
  const r = open({})
  for (const who of [A, C, T]) m.call(who, 'snapshot', cls.id)
  m.resetCounts()
  invest(C, r.id, { [alpha.id]: 500 })
  assert.equal(m.count.spanReads, 0)
  assert.ok(m.count.cellReads <= 2, 'read ' + m.count.cellReads)
  m.resetCounts()
  for (const who of [A, B, C, D, T]) m.call(who, 'snapshot', cls.id)
  assert.equal(m.count.opens + m.count.nameReads + m.count.cellReads + m.count.spanReads, 0)
})

test('class screen settings are cleaned and clamped before they are saved; only the teacher can change them', () => {
  const { m, cls, snap } = setup()
  m.call(T, 'updateClass', cls.id, {
    board: { goal: 'x'.repeat(500), question: 'Why?', answer: 'Because', timerEnd: 'soon', timerStart: 1800000000000, agenda: ['a', '', 'b', 'c', 'd'], lessonId: 'core-hello', questionDay: 'tomorrow', hide: { idle: 1 }, extra: '<script>' },
  })
  const b = snap(A).cls.board
  assert.equal(b.goal.length, 200)
  assert.equal(b.timerEnd, null)
  assert.equal(b.timerStart, 1800000000000)
  assert.deepEqual(b.agenda, ['a', 'b'])
  assert.equal(b.questionDay, '')
  assert.deepEqual(b.hide, { wins: false, experts: false, idle: true, helpNotes: false })
  assert.equal(b.extra, undefined)
  assert.throws(() => m.call(A, 'updateClass', cls.id, { board: { goal: 'hacked' } }))
  assert.notEqual(snap(A).cls.board.goal, 'hacked')
})

test('builder setting and turned-in links are cleaned by the server', () => {
  const { m, cls, snap, alpha } = setup()
  const set = (builder) => (m.call(T, 'updateClass', cls.id, { settings: { maxCompanySize: 3, quizPassPercent: 70, builder } }), snap(A).cls.settings.builder)
  assert.deepEqual(set({ kind: 'appquest', url: 'https://appquest.mscodelab.org', classCode: 'ab12<script>' }), { kind: 'appquest', url: 'https://appquest.mscodelab.org', classCode: 'AB12SCRIPT' })
  assert.deepEqual(set({ kind: 'appquest', url: 'javascript:alert(1)', classCode: 'X' }), { kind: 'appinventor' })
  assert.deepEqual(set({ kind: 'appquest', url: 'https://ok.example/path?x', classCode: 'X' }), { kind: 'appinventor' })
  m.call(A, 'submit', cls.id, alpha.id, { lessonId: 'core-hello', link: 'javascript:alert(1)', notes: '', claimsBonus: false, aia: null, rid: 'r1' })
  m.call(A, 'submit', cls.id, alpha.id, { lessonId: 'core-events', link: ' https://appquest.mscodelab.org/s/UjRSWeCsK8moc7jNC4rAJoCL ', notes: '', claimsBonus: false, aia: null, rid: 'r2' })
  const links = snap(T).submissions.map((s) => s.link).sort()
  assert.deepEqual(links, ['', 'https://appquest.mscodelab.org/s/UjRSWeCsK8moc7jNC4rAJoCL'])
})

test('Skill Check: one try each while open, cleaned answers, flat XP, teacher-only results and resets', () => {
  const { m, cls, uid, player } = setup()
  const open = (diag) => m.call(T, 'updateClass', cls.id, { settings: { maxCompanySize: 3, quizPassPercent: 70, diag } })
  const NOT = /not open right now/
  assert.throws(() => m.call(A, 'diagSubmit', cls.id, 'pre', { 'var-why': 1 }), NOT)
  open({ pre: 'yes', post: true })
  assert.throws(() => m.call(A, 'diagSubmit', cls.id, 'pre', { 'var-why': 1 }), NOT) // only a real true opens it
  open({ pre: true })
  assert.throws(() => m.call(A, 'diagSubmit', cls.id, 'post', { 'var-why': 1 }), NOT)
  assert.throws(() => m.call(X, 'diagSubmit', cls.id, 'pre', { 'var-why': 1 }), /not in this class/)
  assert.throws(() => m.call(A, 'diagSubmit', cls.id, 'pre', {}), /Answer the questions/)
  const before = player(A).xp
  const rec = m.call(A, 'diagSubmit', cls.id, 'pre', { 'var-why': 1, 'loop-total': -1, '<script>': 2, 'var-change': 99, 'list-item': 'x' })
  assert.deepEqual(rec.pre.answers, { 'var-why': 1, 'loop-total': -1 })
  assert.equal(player(A).xp, before + 40)
  assert.throws(() => m.call(A, 'diagSubmit', cls.id, 'pre', { 'var-why': 0 }), /already finished/)
  assert.deepEqual(m.call(A, 'diagMine', cls.id).pre.answers, { 'var-why': 1, 'loop-total': -1 })
  assert.deepEqual(m.call(B, 'diagMine', cls.id), { uid: uid[B] })
  assert.throws(() => m.call(A, 'diagAll', cls.id), /Only the teacher/)
  assert.throws(() => m.call(T2, 'diagAll', cls.id), /Only the teacher/)
  assert.throws(() => m.call(A, 'diagReset', cls.id, uid[A], 'pre'), /Only the teacher/)
  assert.deepEqual(m.call(T, 'diagAll', cls.id).map((r) => r.uid), [uid[A]])
  m.call(T, 'diagReset', cls.id, uid[A], 'pre')
  assert.equal(m.call(A, 'diagMine', cls.id).pre, undefined)
  m.call(A, 'diagSubmit', cls.id, 'pre', { 'var-why': 0 })
  assert.equal(player(A).xp, before + 40) // a retake pays nothing more
})
