// Personal XP, levels, badges, shop and avatar rules.
// Plain JavaScript with no imports: this exact file runs in the browser (demo mode)
// AND is copied into apps-script/Code.gs by `npm run sync:server`, so both follow the same rules.
// `m` is the manifest (see src/game/manifest.ts): lessons, xp values, levels, badges, parts, power-ups.

export function newPlayer(uid) {
  return { uid: uid, xp: 0, spent: 0, awards: {}, log: [], quizFirst: {}, owned: {}, powerups: {}, shopLog: [], avatar: {}, avatarSet: false }
}

/** The arcade part of a player record, created the first time it is needed. */
export function arcadeOf(p) {
  if (!p.arcade) p.arcade = { bank: 0, runs: [], plays: 0, games: {}, gifts: 0 }
  return p.arcade
}

/** Levels count all XP ever earned, so they never go down when XP is spent. */
export function levelOf(xp, m) {
  let i = 0
  while (i + 1 < m.levels.length && xp >= m.levels[i + 1].min) i++
  return { n: i + 1, title: m.levels[i].title, min: m.levels[i].min, next: i + 1 < m.levels.length ? m.levels[i + 1].min : null }
}

export function spendable(p) {
  return p.xp - p.spent
}

export function hasBadge(p, id) {
  return p.awards['badge:' + id] !== undefined
}

/** Counts worked out from the award keys, so they can't get out of step with the XP. */
export function stats(p) {
  const s = { steps: 0, lessons: 0, perfect: 0, first: 0, bonus: 0, shipped: 0, team: 0 }
  for (const k in p.awards) {
    const t = k.slice(0, k.indexOf(':'))
    if (t === 'step') s.steps++
    else if (t === 'done') s.lessons++
    else if (t === 'perfect') s.perfect++
    else if (t === 'first') s.first++
    else if (t === 'bonus') s.bonus++
    else if (t === 'ship') s.shipped++
    else if (t === 'team') s.team++
  }
  return s
}

function badgeMet(p, rule, s) {
  switch (rule.type) {
    case 'steps': return s.steps >= rule.n
    case 'lessons': return s.lessons >= rule.n
    case 'perfect': return s.perfect >= rule.n
    case 'first': return s.first >= rule.n
    case 'bonus': return s.bonus >= rule.n
    case 'shipped': return s.shipped >= rule.n
    case 'team': return s.team >= 1
    case 'lesson': return p.awards['done:' + rule.id] !== undefined
    case 'anyLesson': return rule.ids.some(function (id) { return p.awards['done:' + id] !== undefined })
    case 'allLessons': return rule.ids.every(function (id) { return p.awards['done:' + id] !== undefined })
    case 'avatar': return !!p.avatarSet
    case 'gift': return p.awards['gift:' + rule.id] !== undefined
    default: return false
  }
}

/** Every award has a unique key, so nothing can be paid twice. */
function award(p, key, xp, label, out) {
  if (p.awards[key] !== undefined) return false
  p.awards[key] = xp
  p.xp += xp
  if (xp > 0) {
    p.log.unshift({ at: out.now, key: key, xp: xp, label: label })
    if (p.log.length > 20) p.log.length = 20
    out.gained.push({ key: key, xp: xp, label: label })
  }
  return true
}

function checkBadges(p, m, out) {
  let again = true
  while (again) {
    again = false
    const s = stats(p)
    for (const b of m.badges) {
      if (!hasBadge(p, b.id) && badgeMet(p, b.rule, s)) {
        award(p, 'badge:' + b.id, m.xp.badge, 'Badge: ' + b.name, out)
        out.badges.push(b.id)
        again = true
      }
    }
  }
}

function fail(msg) {
  throw new Error(msg)
}

/**
 * Apply one event to a player. ctx = { now, passPercent, team, trusted }.
 * "ship" and "gift" only happen on the teacher's say-so, so they need ctx.trusted.
 * Returns { gained[], badges[], level, levelUp, quiz? }.
 */
export function applyEvent(p, ev, m, ctx) {
  const out = { gained: [], badges: [], now: ctx.now, quiz: null, level: 0, levelUp: false }
  const before = levelOf(p.xp, m).n
  const L = ev.lesson ? m.lessons[ev.lesson] : null
  if (ev.t !== 'gift' && ev.t !== 'avatar' && ev.t !== 'check' && !L) fail('Unknown lesson.')
  const name = L ? L.title : ''
  if (ev.t === 'start') {
    award(p, 'start:' + ev.lesson, m.xp.start, 'Mission accepted: ' + name, out)
  } else if (ev.t === 'step') {
    const i = Number(ev.i)
    if (!(i >= 0 && i < L.steps && Math.floor(i) === i)) fail('Unknown step.')
    award(p, 'step:' + ev.lesson + ':' + i, m.xp.step, 'Step ' + (i + 1) + ': ' + name, out)
  } else if (ev.t === 'quiz') {
    const a = ev.answers
    if (!Array.isArray(a) || a.length !== L.quiz.length) fail('That quiz does not match the lesson. Reload the page and try again.')
    let score = 0
    for (let i = 0; i < L.quiz.length; i++) if (a[i] === L.quiz[i]) score++
    const total = L.quiz.length
    const passed = (score / total) * 100 >= (ctx.passPercent || 70)
    const firstTry = !p.quizFirst[ev.lesson]
    // The first try's answers are kept once, for the teacher's lesson feedback report.
    if (firstTry) p.quizFirst[ev.lesson] = { score: score, total: total, at: ctx.now, a: a.map(Number) }
    if (passed) award(p, 'quiz:' + ev.lesson, m.xp.quiz, 'Quiz passed: ' + name, out)
    if (score === total) {
      award(p, 'perfect:' + ev.lesson, m.xp.perfect, 'Perfect quiz: ' + name, out)
      if (firstTry) award(p, 'first:' + ev.lesson, m.xp.first, 'Perfect on the first try: ' + name, out)
    }
    out.quiz = { score: score, total: total, passed: passed }
  } else if (ev.t === 'ship') {
    if (!ctx.trusted) fail('Only your teacher can approve a build.')
    award(p, 'ship:' + ev.lesson, m.xp.ship, 'Build approved: ' + name, out)
    if (ev.bonus) award(p, 'bonus:' + ev.lesson, m.xp.bonus, 'Bonus quest: ' + name, out)
  } else if (ev.t === 'gift') {
    if (!ctx.trusted) fail('Only your teacher can give that.')
    award(p, 'gift:' + ev.badge, 0, '', out)
  } else if (ev.t === 'check') {
    // 🧪 Skill Check: the same XP for finishing, whatever the score. It is never a grade.
    if (!ctx.trusted) fail('Take the Skill Check to earn that.')
    award(p, 'check:' + (ev.which === 'post' ? 'post' : 'pre'), 40, 'Skill Check done', out)
  } else if (ev.t === 'rate') {
    // Rating a lesson pays the same small XP whatever the rating says.
    if (!ctx.trusted) fail('Rate the lesson to earn that.')
    award(p, 'rate:' + ev.lesson, 10, 'Thanks for your feedback: ' + name, out)
  } else if (ev.t !== 'avatar') {
    fail('Unknown event.')
  }
  // Whole lesson complete: this student passed the quiz AND the build is approved.
  if (L && p.awards['quiz:' + ev.lesson] !== undefined && p.awards['ship:' + ev.lesson] !== undefined) {
    if (award(p, 'done:' + ev.lesson, m.xp.done, 'Lesson complete: ' + name, out)) {
      if (ctx.team) award(p, 'team:' + ev.lesson, 0, '', out)
      // Finishing a lesson banks arcade play time (up to the cap).
      const a = arcadeOf(p)
      a.bank = Math.min(m.arcade.bankCap, a.bank + m.arcade.bankPerLesson)
    }
  }
  checkBadges(p, m, out)
  out.level = levelOf(p.xp, m).n
  out.levelUp = out.level > before
  return out
}

/** Is this item available to the player? `key` is like "eyes:shades". */
export function unlocked(p, key, m) {
  const part = m.parts[key]
  if (!part) return false
  const r = part.rule
  if (r.type === 'none') return true
  if (r.type === 'level') return levelOf(p.xp, m).n >= r.n
  if (r.type === 'badge') return hasBadge(p, r.id)
  if (r.type === 'cost') return p.owned['part:' + key] !== undefined
  if (r.type === 'game') return ((p.arcade && p.arcade.games[r.game]) || {}).best >= r.n
  return false
}

/** How to get a locked item, in words. */
export function howToGet(key, m) {
  const r = m.parts[key].rule
  if (r.type === 'level') return 'Reach level ' + r.n
  if (r.type === 'badge') {
    const b = m.badges.filter(function (x) { return x.id === r.id })[0]
    return 'Earn the badge "' + (b ? b.name : r.id) + '"'
  }
  if (r.type === 'cost') return 'Buy for ' + r.n + ' XP'
  if (r.type === 'game') return 'Score ' + r.n + ' in ' + (m.games[r.game] ? m.games[r.game].name : 'the arcade')
  return ''
}

/** Buy "part:<slot>:<id>" or the next level of "powerup:<id>". The price and balance are checked here, never in the page. */
export function buy(p, item, m, now) {
  let price, label
  if (item.indexOf('part:') === 0) {
    const key = item.slice(5)
    const part = m.parts[key]
    if (!part || part.rule.type !== 'cost') fail('That item is not for sale.')
    if (p.owned[item] !== undefined) fail('You already own that.')
    price = part.rule.n
    label = part.name
  } else if (item.indexOf('powerup:') === 0) {
    const id = item.slice(8)
    const pu = m.powerups[id]
    if (!pu) fail('That item is not for sale.')
    const next = (p.powerups[id] || 0) + 1
    if (next > pu.prices.length) fail('That power-up is already at its top level.')
    price = pu.prices[next - 1]
    label = pu.name + ' level ' + next
  } else fail('That item is not for sale.')
  const have = spendable(p)
  if (have < price) fail('You need ' + (price - have) + ' more XP to buy that.')
  p.spent += price
  if (item.indexOf('part:') === 0) p.owned[item] = now
  else p.powerups[item.slice(8)] = (p.powerups[item.slice(8)] || 0) + 1
  if (p.goal === item) delete p.goal
  p.shopLog.unshift({ at: now, item: item, price: price, label: label })
  if (p.shopLog.length > 30) p.shopLog.length = 30
  return { price: price, label: label }
}

export function defaultAvatar(m) {
  const a = {}
  for (const slot of m.slots) a[slot] = m.slotDefaults[slot]
  return a
}

/** Save an avatar. Refuses any item the player has not unlocked. */
export function setAvatar(p, avatar, m) {
  const clean = {}
  const def = defaultAvatar(m)
  let custom = false
  for (const slot of m.slots) {
    const id = avatar && typeof avatar[slot] === 'string' ? avatar[slot] : def[slot]
    const key = slot + ':' + id
    if (!m.parts[key]) fail('Unknown avatar part.')
    if (!unlocked(p, key, m)) fail('"' + m.parts[key].name + '" is still locked. ' + howToGet(key, m) + '.')
    clean[slot] = id
    if (id !== def[slot]) custom = true
  }
  p.avatar = clean
  if (custom) p.avatarSet = true
}

/** Pin something to save up for (a shop item), or clear it with "". */
export function setGoal(p, item, m) {
  if (!item) {
    delete p.goal
    return
  }
  const key = String(item).indexOf('part:') === 0 ? String(item).slice(5) : ''
  const part = m.parts[key]
  if (!part || part.rule.type !== 'cost') fail('You can only save up for something from the shop.')
  if (p.owned[item] !== undefined) fail('You already own that.')
  p.goal = item
}

// ---------------------------------------------------------------- arcade

/** Is this game open to the player yet? */
export function gameUnlocked(p, gameId, m) {
  const g = m.games[gameId]
  if (!g) return false
  return !g.unlockLevel || levelOf(p.xp, m).n >= g.unlockLevel
}

/** How long one race lasts for this player (Overtime adds seconds). */
export function raceSeconds(p, gameId, m) {
  return m.games[gameId].seconds + m.arcade.overtimeSeconds * (p.powerups.overtime || 0)
}

/** Add any class-wide gifts of play time this player has not had yet. `gifts` is the class's list of { at, secs }. */
export function creditGifts(p, gifts, m) {
  const a = arcadeOf(p)
  for (const g of gifts || []) {
    if (g.at > (a.gifts || 0)) {
      a.bank = Math.min(m.arcade.bankCap, a.bank + g.secs)
      a.gifts = g.at
    }
  }
}

/**
 * Start a race. ctx = { now, open, runId }. The server calls this, so the clock and the run id
 * cannot be faked by the page. Play time is taken from the bank now.
 */
export function arcadeStart(p, gameId, m, ctx) {
  const g = m.games[gameId]
  if (!g) fail('Unknown game.')
  if (!ctx.open) fail('The arcade is closed right now. Your teacher opens it.')
  if (!gameUnlocked(p, gameId, m)) fail(g.name + ' unlocks at level ' + g.unlockLevel + '.')
  const a = arcadeOf(p)
  const secs = raceSeconds(p, gameId, m)
  if (a.bank < secs) fail('You need ' + secs + ' seconds of play time for a race. Finish a lesson to earn more.')
  a.bank -= secs
  a.runs = a.runs.filter(function (r) { return ctx.now - r.at < 15 * 60 * 1000 }).slice(-4)
  a.runs.push({ id: ctx.runId, at: ctx.now, game: gameId, secs: secs })
  return { runId: ctx.runId, seconds: secs, bank: a.bank }
}

/**
 * Finish a race. ctx = { now, today }. Refused if the run is unknown or already used, if it ended
 * too soon, or if the score is higher than the game allows.
 */
export function arcadeFinish(p, runId, score, m, ctx) {
  const a = arcadeOf(p)
  const run = a.runs.filter(function (r) { return r.id === runId })[0]
  if (!run) fail('That race is not known or was already counted.')
  const g = m.games[run.game]
  const took = (ctx.now - run.at) / 1000
  score = Math.floor(Number(score))
  a.runs = a.runs.filter(function (r) { return r.id !== runId })
  if (!(score >= 0) || took < run.secs - 3 || took > run.secs + 600 || score > run.secs * g.maxPerSecond) fail('That score could not be counted.')
  const before = Object.keys(m.parts).filter(function (k) { return unlocked(p, k, m) })
  const rec = a.games[run.game] || (a.games[run.game] = { best: 0, day: '', dayBest: 0 })
  if (rec.day !== ctx.today) {
    rec.day = ctx.today
    rec.dayBest = 0
  }
  const newBest = score > rec.best
  if (score > rec.dayBest) rec.dayBest = score
  if (newBest) rec.best = score
  a.plays = (a.plays || 0) + 1
  const won = Object.keys(m.parts).filter(function (k) { return m.parts[k].rule.type === 'game' && before.indexOf(k) === -1 && unlocked(p, k, m) })
  return { game: run.game, score: score, best: rec.best, dayBest: rec.dayBest, newBest: newBest, won: won }
}

// ---------------------------------------------------------------- lesson feedback and problem reports

/** Why a step or question was confusing. The page shows the words; only these ids are stored. */
export const FLAG_REASONS = ['unclear', 'broken', 'hard', 'easy', 'other']

function short(v, max) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max)
}

/**
 * Save one piece of lesson feedback on a player. fb is one of:
 *   { key: 'step:3' | 'quiz:1', reason, note }  flag that place as confusing (reason '' removes the flag)
 *   { rating: 1-5, hardest, change }            rate the lesson
 */
export function saveFeedback(p, lesson, fb, m, now) {
  const L = m.lessons[lesson]
  if (!L) fail('Unknown lesson.')
  const all = p.fb || (p.fb = {})
  const f = all[lesson] || (all[lesson] = {})
  if (fb && fb.key !== undefined) {
    const hit = /^(step|quiz):(\d{1,2})$/.exec(String(fb.key))
    if (!hit || Number(hit[2]) >= (hit[1] === 'step' ? L.steps : L.quiz.length)) fail('Unknown step.')
    f.flags = f.flags || {}
    if (!fb.reason) delete f.flags[fb.key]
    else {
      if (FLAG_REASONS.indexOf(fb.reason) === -1) fail('Pick a reason.')
      f.flags[fb.key] = { reason: fb.reason, note: short(fb.note, 140), at: now }
    }
  } else {
    const r = Math.round(Number(fb && fb.rating))
    if (!(r >= 1 && r <= 5)) fail('Pick a face first.')
    f.rating = r
    f.hardest = short(fb.hardest, 40)
    f.change = short(fb.change, 140)
    f.ratedAt = now
  }
  return f
}

/**
 * Add a problem report to the list. `doc` is { items: [] }. Five a day per person; the list stays small enough
 * for one sheet cell by dropping fixed reports first, then the oldest ones.
 */
export function addBug(doc, bug, now, id) {
  const items = doc.items || (doc.items = [])
  const text = short(bug.text, 400)
  if (text.length < 5) fail('Tell us what went wrong in a few words.')
  if (items.filter(function (b) { return b.uid === bug.uid && now - b.at < 86400000 }).length >= 5) fail('You already sent 5 reports today. Tell your teacher in person.')
  items.push({
    id: id, at: now, uid: bug.uid, name: short(bug.name, 40), role: bug.role === 'teacher' ? 'teacher' : 'student',
    text: text, page: short(bug.page, 120), screen: short(bug.screen, 20), browser: short(bug.browser, 160),
    errors: (Array.isArray(bug.errors) ? bug.errors : []).slice(-3).map(function (e) { return short(e, 160) }),
    fixed: 0,
  })
  while (items.length > 1 && JSON.stringify(doc).length > 40000) {
    let i = 0
    while (i < items.length - 1 && !items[i].fixed) i++
    items.splice(items[i].fixed ? i : 0, 1)
  }
  return doc
}
