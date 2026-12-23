/**
 * AppVenture: Google Apps Script server.
 *
 * Runs as a web app in YOUR school Google account. All class data is stored in a
 * Google Sheet in your Drive ("AppVenture Data", created on first use), so it stays
 * inside your district's Google Workspace.
 *
 * Deploy: Deploy → New deployment → Web app
 *   Execute as: Me        Who has access: Anyone within <your district>
 *
 * What is stored about students: their school email (only in the "users" rows, which
 * only you can see), the display name they type, and their class progress. Nothing else.
 *
 * Google Classroom: to import classes and create assignments, add the service in the
 * editor: Services (+) → Google Classroom API → Add. Then deploy a new version.
 */

// Where the app's page is loaded from. Updates you push to GitHub show up automatically.
var BUNDLE_URL = 'https://raw.githubusercontent.com/RAMS2023Teacher/mit-app-curriculum/main/apps-script/index.html'

// Optional: only allow accounts on this domain (the deployment setting already does this).
var ALLOWED_DOMAIN = 'holliston.k12.ma.us'

// ---------------------------------------------------------------- web app entry

function doGet() {
  var html = loadBundle_()
  // Send the signed-in user's own data with the page, so the first screen needs no extra trips.
  var boot = bootData_()
  var tag = '<script>window.__BOOT=' + JSON.stringify(boot).replace(/</g, '\\u003c') + '</' + 'script>'
  html = html.indexOf('<head>') !== -1 ? html.replace('<head>', function () { return '<head>' + tag }) : tag + html
  return HtmlService.createHtmlOutput(html)
    .setTitle('AppVenture')
    .setFaviconUrl(BUNDLE_URL.replace(/index\.html$/, 'favicon.png'))
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
}

/** Who is opening the page, their classes, and (if they have exactly one class) that class and their game record. */
function bootData_() {
  try {
    var email = email_()
    var me = uidFor_(email)
    var db = Store_()
    var boot = { at: Date.now(), me: API_.me(db, me, email), classes: API_.myClasses(db, me, email) }
    if (boot.classes.length === 1 && boot.me.role === 'student') {
      var cid = boot.classes[0].id
      boot.cid = cid
      boot.snapshot = API_.snapshot(db, me, email, cid)
      boot.player = API_.player(db, me, email, cid)
    }
    return boot
  } catch (e) {
    return { at: Date.now(), error: String((e && e.message) || e) }
  }
}

function loadBundle_() {
  var cache = CacheService.getScriptCache()
  var count = cache.get('bundle:n')
  if (count) {
    var keys = []
    for (var i = 0; i < Number(count); i++) keys.push('bundle:' + i)
    var parts = cache.getAll(keys)
    if (Object.keys(parts).length === keys.length) return keys.map(function (k) { return parts[k] }).join('')
  }
  var res = UrlFetchApp.fetch(BUNDLE_URL, { muteHttpExceptions: true })
  if (res.getResponseCode() !== 200) throw new Error('Could not load the app from ' + BUNDLE_URL + ' (HTTP ' + res.getResponseCode() + ')')
  var text = res.getContentText()
  var size = 90000
  var out = {}
  var n = Math.ceil(text.length / size)
  for (var j = 0; j < n; j++) out['bundle:' + j] = text.slice(j * size, (j + 1) * size)
  out['bundle:n'] = String(n)
  cache.putAll(out, 600) // 10 minutes
  return text
}

/** Run this from the editor after pushing an update to see it right away. */
function clearAppCache() {
  CacheService.getScriptCache().remove('bundle:n')
  CacheService.getScriptCache().remove('manifest:n')
}

// ---------------------------------------------------------------- storage
//
// Rules (see tests/server.test.cjs, which checks every one of these):
//  - An error is never "missing". Reads are tried up to 4 times; if they still fail the
//    request stops with a BUSY error. Nothing is created or overwritten.
//  - Storage is created only when no id was ever saved, inside a lock, re-checking inside it.
//  - A row that does not parse is an error (DAMAGED), never an empty record, and is never overwritten.
//  - A failed save never adds a second row for the same record.
//  - Every storage id ever used is remembered in the "storage:history" script property.

var SHEET_NAME = 'data'
var BUSY_MSG = 'BUSY: The app is very busy right now. Your work is safe.'

function props_() {
  return PropertiesService.getScriptProperties()
}

function busy_(cause) {
  if (cause) console.error(cause)
  return new Error(BUSY_MSG)
}

/** Try up to 4 times with growing waits; then give up with BUSY (never with an empty value). */
function retry_(fn) {
  var last
  for (var i = 0; i < 4; i++) {
    try {
      return fn()
    } catch (e) {
      last = e
      if (i < 3) Utilities.sleep(150 * Math.pow(2, i))
    }
  }
  throw busy_(last)
}

function remember_(key, id) {
  var props = props_()
  var hist = JSON.parse(props.getProperty('storage:history') || '[]')
  if (!hist.some(function (h) { return h.key === key && h.id === id })) {
    hist.push({ key: key, id: id, at: Date.now() })
    props.setProperty('storage:history', JSON.stringify(hist))
  }
}

/** Reads a saved id. A failed read throws BUSY; only a real "never saved" returns null. */
function savedId_(key) {
  return retry_(function () {
    return props_().getProperty(key)
  })
}

/** Makes a spreadsheet for `key` only if no id was ever saved for it. Must not be called while holding the lock. */
function createOnce_(key, title, setup) {
  var lock = LockService.getScriptLock()
  try {
    lock.waitLock(20000)
  } catch (e) {
    throw busy_(e)
  }
  try {
    var id = props_().getProperty(key) // re-check inside the lock
    if (id) return id
    var ss = SpreadsheetApp.create(title)
    if (setup) setup(ss)
    props_().setProperty(key, ss.getId())
    remember_(key, ss.getId())
    return ss.getId()
  } finally {
    lock.releaseLock()
  }
}

function sheet_() {
  var id = savedId_('SHEET_ID')
  if (!id) {
    id = createOnce_('SHEET_ID', 'AppVenture Data', function (ss) {
      var sh0 = ss.getSheets()[0]
      sh0.setName(SHEET_NAME)
      sh0.getRange(1, 1, 1, 3).setValues([['path', 'json', 'updated']])
      sh0.setFrozenRows(1)
    })
  }
  // The id exists, so the data exists. If it can't be opened right now, stop: never make a new one.
  return retry_(function () {
    var sh = SpreadsheetApp.openById(id).getSheetByName(SHEET_NAME)
    if (!sh) throw new Error('The "data" tab is missing from the AppVenture Data sheet.')
    return sh
  })
}

/**
 * One request's view of the data. Reads only the rows it is asked for:
 * the list of record names (column A) once, then one cell per record.
 */
function Store_() {
  // The sheet is opened only when a record is actually needed, so cache-only requests stay cheap.
  var opened = null
  var sh = {
    getLastRow: function () { return (opened = opened || sheet_()).getLastRow() },
    getRange: function (a, b, c, d) { return (opened = opened || sheet_()).getRange(a, b, c, d) },
    appendRow: function (r) { return (opened = opened || sheet_()).appendRow(r) },
    deleteRow: function (r) { return (opened = opened || sheet_()).deleteRow(r) },
  }
  var rowOf = null
  var memo = {}
  var touched = []

  function index() {
    if (rowOf) return rowOf
    var last = retry_(function () { return sh.getLastRow() })
    var names = last > 1 ? retry_(function () { return sh.getRange(2, 1, last - 1, 1).getValues() }) : []
    rowOf = {}
    for (var i = 0; i < names.length; i++) if (names[i][0] && !rowOf[names[i][0]]) rowOf[names[i][0]] = i + 2
    return rowOf
  }
  function parse(path, raw) {
    try {
      var v = JSON.parse(raw)
      if (v === null || typeof v !== 'object') throw new Error('not an object')
      return v
    } catch (e) {
      throw new Error('DAMAGED: The saved data for "' + path + '" could not be read. Nothing was changed. Please tell your teacher.')
    }
  }
  function read(path) {
    if (Object.prototype.hasOwnProperty.call(memo, path)) return memo[path]
    var r = index()[path]
    if (!r) return (memo[path] = null) // the name list was read successfully, so this record really doesn't exist
    var raw = retry_(function () { return sh.getRange(r, 2, 1, 1).getValue() })
    return (memo[path] = parse(path, raw))
  }
  /** Read many records with one call when there are a lot of them. */
  function readMany(paths) {
    var need = paths.filter(function (p) { return !Object.prototype.hasOwnProperty.call(memo, p) && index()[p] })
    if (need.length > 6) {
      var rows = need.map(function (p) { return index()[p] })
      var lo = Math.min.apply(null, rows)
      var hi = Math.max.apply(null, rows)
      var vals = retry_(function () { return sh.getRange(lo, 2, hi - lo + 1, 1).getValues() })
      need.forEach(function (p) { memo[p] = parse(p, vals[index()[p] - lo][0]) })
    }
    return paths.map(read)
  }
  var clone = function (v) { return v ? JSON.parse(JSON.stringify(v)) : null }

  return {
    touched: touched,
    get: function (path) {
      return clone(read(path))
    },
    list: function (prefix) {
      var paths = Object.keys(index()).filter(function (p) { return p.indexOf(prefix) === 0 && p.slice(prefix.length).indexOf('/') === -1 })
      return readMany(paths).map(clone)
    },
    /** Record names only (no record contents are read). */
    names: function () {
      return Object.keys(index())
    },
    /** Load every record with one read (used to build the class summary). */
    loadAll: function () {
      readMany(Object.keys(index()))
    },
    set: function (path, obj) {
      var json = JSON.stringify(obj)
      if (json.length > 45000) throw new Error('That is too much data to save at once.')
      var r = index()[path]
      if (r) {
        read(path) // refuses to overwrite a damaged record
        retry_(function () { sh.getRange(r, 2, 1, 2).setValues([[json, new Date()]]) })
      } else {
        // Not retried: if a failed append did save, trying again would add a second row.
        try {
          sh.appendRow([path, json, new Date()])
        } catch (e) {
          throw busy_(e)
        }
        rowOf[path] = retry_(function () { return sh.getLastRow() })
      }
      memo[path] = JSON.parse(json)
      touched.push(path)
    },
    del: function (path) {
      var r = index()[path]
      if (!r) return
      retry_(function () { sh.deleteRow(r) })
      delete rowOf[path]
      memo[path] = null
      for (var p in rowOf) if (rowOf[p] > r) rowOf[p]--
      touched.push(path)
    },
  }
}

/** Run a change while holding the lock, with a fresh view of the data. Never call this while already holding it. */
function withLock_(fn) {
  var lock = LockService.getScriptLock()
  try {
    lock.waitLock(12000)
  } catch (e) {
    throw busy_(e)
  }
  try {
    var db = Store_()
    var out = fn(db)
    invalidate_(db.touched)
    return out
  } finally {
    lock.releaseLock()
  }
}

// ---- class summary cache: one build serves everyone in the class for up to a minute

function bigGet_(key) {
  var cache = CacheService.getScriptCache()
  var n = cache.get(key + ':n')
  if (!n) return null
  var keys = []
  for (var i = 0; i < Number(n); i++) keys.push(key + ':' + i)
  var parts = cache.getAll(keys)
  if (Object.keys(parts).length !== keys.length) return null
  return keys.map(function (k) { return parts[k] }).join('')
}
function bigPut_(key, text, seconds) {
  var size = 90000
  var out = {}
  var n = Math.ceil(text.length / size)
  if (n > 40) return // too big to cache; just rebuild each time
  for (var j = 0; j < n; j++) out[key + ':' + j] = text.slice(j * size, (j + 1) * size)
  out[key + ':n'] = String(n)
  CacheService.getScriptCache().putAll(out, seconds)
}

/** Everything in one class: { cls, members, companies, submissions, approvals, emails }. */
function classBundle_(cid) {
  var cache = CacheService.getScriptCache()
  var hit = bigGet_('cb:' + cid)
  if (hit) return JSON.parse(hit)
  // Someone else is already building it: wait a moment for theirs instead of building a second one.
  for (var i = 0; i < 16 && cache.get('cbb:' + cid); i++) {
    Utilities.sleep(250)
    hit = bigGet_('cb:' + cid)
    if (hit) return JSON.parse(hit)
  }
  cache.put('cbb:' + cid, '1', 20)
  try {
    var ver = cache.get('cbv:' + cid) || '0'
    var db = Store_()
    db.loadAll()
    var b = {
      cls: db.get('classes/' + cid),
      members: db.list('members/' + cid + '/'),
      companies: db.list('companies/' + cid + '/'),
      submissions: db.list('submissions/' + cid + '/'),
      approvals: db.list('approvals/' + cid + '/'),
      // Classmates' public game info only: XP and avatar. (Up to a minute old; a student's own record is always fresh.)
      players: db.list('players/' + cid + '/').map(function (p) {
        // prog: lessonId → [mission started, build steps done] for the teacher's gradebook.
        var prog = {}
        for (var k in p.awards || {}) {
          var t = k.split(':')
          if (t[0] !== 'start' && t[0] !== 'step') continue
          var pr = (prog[t[1]] = prog[t[1]] || [0, 0])
          if (t[0] === 'start') pr[0] = 1
          else pr[1]++
        }
        return { uid: p.uid, xp: p.xp, avatar: p.avatar, arcade: (p.arcade || {}).games || {}, prog: prog }
      }),
      emails: {},
    }
    b.members.forEach(function (m) {
      var u = db.get('users/' + m.uid)
      if (u) b.emails[m.uid] = u.email
    })
    // Only keep it if nothing changed while we were reading.
    if ((cache.get('cbv:' + cid) || '0') === ver) bigPut_('cb:' + cid, JSON.stringify(b), 60)
    return b
  } finally {
    cache.remove('cbb:' + cid)
  }
}

/** After a save, drop the cached summary of every class that was changed. */
function invalidate_(paths) {
  var seen = {}
  var cache = CacheService.getScriptCache()
  paths.forEach(function (p) {
    var parts = p.split('/')
    if (parts[0] === 'users') cache.removeAll(['who:' + parts[1], 'mc:' + parts[1]])
    if (parts[0] === 'players') cache.remove('pl:' + parts[1] + ':' + parts[2])
    // (The random part matters: two changes in the same millisecond must not look like one.)
    if (parts[0] === 'classes') cache.put('ccv', String(Date.now()) + ':' + Math.random(), 21600) // class lists are stale
    var cid = parts[0] === 'classes' ? parts[1] : /^(members|companies|submissions|approvals)$/.test(parts[0]) ? parts[1] : null
    if (!cid || seen[cid]) return
    seen[cid] = 1
    cache.put('cbv:' + cid, String(Date.now()) + ':' + Math.random(), 21600)
    cache.remove('cb:' + cid + ':n')
  })
}

// ---------------------------------------------------------------- backups
//
// Once a day the whole data tab is copied into a dated tab of a second spreadsheet,
// "AppVenture Backups". The last 8 days are kept. It runs while the teacher uses the app.

var BACKUPS_KEPT = 8

function today_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')
}

function backup_(force) {
  var props = props_()
  var today = today_()
  if (!force && props.getProperty('backup:last') === today) return false
  var cache = CacheService.getScriptCache()
  if (!force && cache.get('backup:running')) return false
  cache.put('backup:running', '1', 120)
  try {
    var src = sheet_()
    var bid = savedId_('BACKUP_ID') || createOnce_('BACKUP_ID', 'AppVenture Backups', null)
    var bss = retry_(function () { return SpreadsheetApp.openById(bid) })
    var old = bss.getSheetByName(today)
    var copy = src.copyTo(bss) // copy first, so today's old backup is only removed once the new one exists
    if (old) bss.deleteSheet(old)
    copy.setName(today)
    var dated = bss.getSheets().filter(function (sh) { return /^\d{4}-\d{2}-\d{2}$/.test(sh.getName()) })
    dated.sort(function (a, b) { return a.getName() < b.getName() ? -1 : 1 })
    while (dated.length > BACKUPS_KEPT) bss.deleteSheet(dated.shift())
    bss.getSheets().forEach(function (sh) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(sh.getName()) && bss.getSheets().length > 1) bss.deleteSheet(sh)
    })
    props.setProperty('backup:last', today)
    props.setProperty('backup:at', String(Date.now()))
    return true
  } finally {
    cache.remove('backup:running')
  }
}

/** Called from teacher pages. A backup problem must never break the teacher's page. */
function backupTick_() {
  try {
    backup_(false)
  } catch (e) {
    console.error(e)
  }
}

// ---------------------------------------------------------------- game rules
//
// Each student has a personal record: players/<class>/<student>. It holds their XP, level,
// badges, shop purchases and avatar. The rules below are the same file the page uses.

// <game-rules> Generated from src/game/rules.js by `npm run sync:server`. Do not edit here.
var Game = (function () {
  // Personal XP, levels, badges, shop and avatar rules.
  // Plain JavaScript with no imports: this exact file runs in the browser (demo mode)
  // AND is copied into apps-script/Code.gs by `npm run sync:server`, so both follow the same rules.
  // `m` is the manifest (see src/game/manifest.ts): lessons, xp values, levels, badges, parts, power-ups.

  function newPlayer(uid) {
    return { uid: uid, xp: 0, spent: 0, awards: {}, log: [], quizFirst: {}, owned: {}, powerups: {}, shopLog: [], avatar: {}, avatarSet: false }
  }

  /** The arcade part of a player record, created the first time it is needed. */
  function arcadeOf(p) {
    if (!p.arcade) p.arcade = { bank: 0, runs: [], plays: 0, games: {}, gifts: 0 }
    return p.arcade
  }

  /** Levels count all XP ever earned, so they never go down when XP is spent. */
  function levelOf(xp, m) {
    let i = 0
    while (i + 1 < m.levels.length && xp >= m.levels[i + 1].min) i++
    return { n: i + 1, title: m.levels[i].title, min: m.levels[i].min, next: i + 1 < m.levels.length ? m.levels[i + 1].min : null }
  }

  function spendable(p) {
    return p.xp - p.spent
  }

  function hasBadge(p, id) {
    return p.awards['badge:' + id] !== undefined
  }

  /** Counts worked out from the award keys, so they can't get out of step with the XP. */
  function stats(p) {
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
  function applyEvent(p, ev, m, ctx) {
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
  function unlocked(p, key, m) {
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
  function howToGet(key, m) {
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
  function buy(p, item, m, now) {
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

  function defaultAvatar(m) {
    const a = {}
    for (const slot of m.slots) a[slot] = m.slotDefaults[slot]
    return a
  }

  /** Save an avatar. Refuses any item the player has not unlocked. */
  function setAvatar(p, avatar, m) {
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
  function setGoal(p, item, m) {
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
  function gameUnlocked(p, gameId, m) {
    const g = m.games[gameId]
    if (!g) return false
    return !g.unlockLevel || levelOf(p.xp, m).n >= g.unlockLevel
  }

  /** How long one race lasts for this player (Overtime adds seconds). */
  function raceSeconds(p, gameId, m) {
    return m.games[gameId].seconds + m.arcade.overtimeSeconds * (p.powerups.overtime || 0)
  }

  /** Add any class-wide gifts of play time this player has not had yet. `gifts` is the class's list of { at, secs }. */
  function creditGifts(p, gifts, m) {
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
  function arcadeStart(p, gameId, m, ctx) {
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
  function arcadeFinish(p, runId, score, m, ctx) {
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
  const FLAG_REASONS = ['unclear', 'broken', 'hard', 'easy', 'other']

  function short(v, max) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max)
  }

  /**
   * Save one piece of lesson feedback on a player. fb is one of:
   *   { key: 'step:3' | 'quiz:1', reason, note }  flag that place as confusing (reason '' removes the flag)
   *   { rating: 1-5, hardest, change }            rate the lesson
   */
  function saveFeedback(p, lesson, fb, m, now) {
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
  function addBug(doc, bug, now, id) {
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
  return { newPlayer, arcadeOf, levelOf, spendable, hasBadge, stats, applyEvent, unlocked, howToGet, buy, defaultAvatar, setAvatar, setGoal, gameUnlocked, raceSeconds, creditGifts, arcadeStart, arcadeFinish, saveFeedback, addBug }
})()
// </game-rules>

/** Lessons, quiz answer keys, prices and badges, loaded from GitHub next to the app page. */
function manifest_() {
  var hit = bigGet_('manifest')
  if (hit) return JSON.parse(hit)
  var text = retry_(function () {
    var res = UrlFetchApp.fetch(BUNDLE_URL.replace(/index\.html$/, 'manifest.json'), { muteHttpExceptions: true })
    if (res.getResponseCode() !== 200) throw new Error('manifest HTTP ' + res.getResponseCode())
    return res.getContentText()
  })
  var m = JSON.parse(text)
  bigPut_('manifest', text, 600)
  return m
}

// Help requests: one small record per class (help/<class>), mirrored in the cache so polling doesn't read the sheet.
var HELP_TTL_MS = 60 * 60 * 1000

function helpLive_(doc) {
  var now = Date.now()
  var out = { reqs: {} }
  for (var k in doc.reqs || {}) if (now - doc.reqs[k].at < HELP_TTL_MS) out.reqs[k] = doc.reqs[k]
  return out
}
function helpGet_(db, cid) {
  var cache = CacheService.getScriptCache()
  var hit = cache.get('help:' + cid)
  if (hit) return JSON.parse(hit)
  var doc = db.get('help/' + cid) || { reqs: {} }
  cache.put('help:' + cid, JSON.stringify(doc), 600)
  return doc
}
function helpSave_(db, cid, doc) {
  db.set('help/' + cid, doc)
  CacheService.getScriptCache().put('help:' + cid, JSON.stringify(doc), 600)
}

// Funding rounds: one small record per class (rounds/<class>), mirrored in the cache like help requests,
// so thirty students investing at once do not make the class summary rebuild.
function roundsGet_(db, cid) {
  var cache = CacheService.getScriptCache()
  var hit = cache.get('rounds:' + cid)
  if (hit) return JSON.parse(hit)
  var doc = db.get('rounds/' + cid) || { rounds: {} }
  cache.put('rounds:' + cid, JSON.stringify(doc), 600)
  return doc
}
function roundsSave_(db, cid, doc) {
  db.set('rounds/' + cid, doc)
  CacheService.getScriptCache().put('rounds:' + cid, JSON.stringify(doc), 600)
}
/** What a viewer may see of the rounds: totals are hidden from students while a secret round is open. */
function roundsFor_(doc, teacher) {
  var out = []
  for (var k in doc.rounds) {
    var r = JSON.parse(JSON.stringify(doc.rounds[k]))
    if (!teacher && r.status === 'open' && r.hide) {
      r.totals = {}
      r.backers = {}
      r.shark = {}
    }
    out.push(r)
  }
  return out.sort(function (x, y) { return x.openedAt - y.openedAt })
}

function player_(db, cid, uid) {
  return db.get('players/' + cid + '/' + uid) || Game.newPlayer(uid)
}

/** What a game action sends back to the page. */
function gameResult_(player, outs) {
  var r = { player: player, gained: [], badges: [], quiz: null, level: 0, levelUp: false }
  outs.forEach(function (o) {
    r.gained = r.gained.concat(o.gained)
    r.badges = r.badges.concat(o.badges)
    if (o.quiz) r.quiz = o.quiz
    r.level = o.level
    if (o.levelUp) r.levelUp = true
  })
  if (!r.level) r.level = Game.levelOf(player.xp, manifest_()).n
  return r
}

// ---------------------------------------------------------------- identity

function email_() {
  var e = (Session.getActiveUser().getEmail() || '').toLowerCase()
  if (!e) throw new Error('Please sign in with your school Google account to use AppVenture.')
  if (ALLOWED_DOMAIN && e.slice(-ALLOWED_DOMAIN.length - 1) !== '@' + ALLOWED_DOMAIN) throw new Error('Please use your @' + ALLOWED_DOMAIN + ' account.')
  return e
}

/** Short, stable ID per person so emails never appear in class data. */
function uidFor_(email) {
  var salt = savedId_('SALT')
  if (!salt) {
    // First ever visit. Two people arriving together must end up with the same salt.
    var lock = LockService.getScriptLock()
    try {
      lock.waitLock(20000)
    } catch (e) {
      throw busy_(e)
    }
    try {
      salt = props_().getProperty('SALT')
      if (!salt) {
        salt = Utilities.getUuid()
        props_().setProperty('SALT', salt)
      }
    } finally {
      lock.releaseLock()
    }
  }
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + email)
  return 'u' + Utilities.base64EncodeWebSafe(bytes).replace(/[^A-Za-z0-9]/g, '').slice(0, 14)
}

function isTeacherEmail_(email) {
  var owner = (Session.getEffectiveUser().getEmail() || '').toLowerCase()
  if (email === owner) return true
  var extra = (PropertiesService.getScriptProperties().getProperty('TEACHER_EMAILS') || '').toLowerCase()
  return extra.split(',').map(function (s) { return s.trim() }).indexOf(email) !== -1
}

function isOwner_(email) {
  return email === (Session.getEffectiveUser().getEmail() || '').toLowerCase()
}

var CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
function code_(n) {
  var s = ''
  for (var i = 0; i < n; i++) s += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length))
  return s
}
function id_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 12)
}
function clean_(s, max) {
  return String(s == null ? '' : s).slice(0, max)
}
function assert_(ok, msg) {
  if (!ok) throw new Error(msg)
}

// ---------------------------------------------------------------- API

/**
 * Single entry point called from the page: google.script.run.api(method, argsJson).
 * Every method checks permissions here on the server.
 */
function api(method, argsJson) {
  var args = JSON.parse(argsJson || '[]')
  var email = email_()
  var me = uidFor_(email)
  if (method === 'batch') {
    // Several reads in one trip. Each gets its own answer or error; one shared view of the data.
    var calls = args[0] || []
    assert_(calls.length <= 12, 'Too many at once.')
    var shared = Store_()
    return JSON.stringify(
      calls.map(function (c) {
        try {
          assert_(MODES_[c[0]] === 'read', 'Only reads can be batched.')
          return { ok: API_[c[0]].apply(null, [shared, me, email].concat(c[1] || [])) }
        } catch (e) {
          return { err: String((e && e.message) || e) }
        }
      }),
    )
  }
  if (!Object.prototype.hasOwnProperty.call(API_, method)) throw new Error('Unknown action: ' + method)
  var mode = MODES_[method] || 'write'
  // Reads take no lock. "slow" actions (Classroom, backups) lock only around their own saves.
  if (mode !== 'write') return JSON.stringify(API_[method].apply(null, [Store_(), me, email].concat(args)))
  sheet_() // make sure storage exists before taking the lock
  return JSON.stringify(
    withLock_(function (db) {
      return API_[method].apply(null, [db, me, email].concat(args))
    }),
  )
}

var MODES_ = {
  me: 'read',
  snapshot: 'read',
  myClasses: 'read',
  dataInfo: 'read',
  player: 'read',
  desk: 'read',
  idle: 'read',
  myInvest: 'read',
  diagMine: 'read',
  diagAll: 'read',
  feedbackAll: 'read',
  bugList: 'read',
  translate: 'slow',
  roundClose: 'slow',
  crTracking: 'slow',
  crSetDue: 'slow',
  crCheck: 'slow',
  crListCourses: 'read',
  backupNow: 'slow',
  crImportCourse: 'slow',
  crSyncRoster: 'slow',
  crCreateAssignments: 'slow',
  crPushGrades: 'slow',
}

function user_(db, me) {
  var u = db.get('users/' + me)
  assert_(u, 'Account not found. Reload the page.')
  return u
}
function cls_(db, cid) {
  var c = db.get('classes/' + cid)
  assert_(c, 'Class not found.')
  return c
}
function isTeacherOf_(db, me, cid) {
  var c = db.get('classes/' + cid)
  return !!c && c.teacherId === me
}
function isMember_(db, me, cid) {
  return !!db.get('members/' + cid + '/' + me)
}
function company_(db, cid, coid) {
  var co = db.get('companies/' + cid + '/' + coid)
  assert_(co, 'Company not found.')
  return co
}
function mustBeInCompany_(db, me, cid, co) {
  assert_(isTeacherOf_(db, me, cid) || co.memberIds.indexOf(me) !== -1, 'You are not in that company.')
}

var DEFAULT_SETTINGS = { maxCompanySize: 3, quizPassPercent: 70 }

function meFresh_(db, me, email) {
  var u = db.get('users/' + me)
  if (!u) {
    // First visit: create the account. Saves need the lock; re-check inside it.
    u = withLock_(function (fresh) {
      var x = fresh.get('users/' + me)
      if (!x) {
        x = { uid: me, email: email, name: '', role: null, classIds: [] }
        fresh.set('users/' + me, x)
      }
      return x
    })
  }
  return { uid: u.uid, email: u.email, name: u.name, role: u.role, classIds: u.classIds, canTeach: isTeacherEmail_(email), isOwner: isOwner_(email) }
}

var API_ = {
  me: function (db, me, email) {
    var cache = CacheService.getScriptCache()
    var hit = cache.get('who:' + me)
    if (hit) return JSON.parse(hit)
    var out = meFresh_(db, me, email)
    cache.put('who:' + me, JSON.stringify(out), 120)
    return out
  },

  setRole: function (db, me, email, role) {
    assert_(role === 'student' || role === 'teacher', 'Unknown role.')
    if (role === 'teacher') assert_(isTeacherEmail_(email), 'Only teachers can choose the teacher role. Choose Student.')
    var u = user_(db, me)
    u.role = role
    db.set('users/' + me, u)
  },

  setName: function (db, me, email, name) {
    var u = user_(db, me)
    u.name = clean_(name, 40).trim()
    db.set('users/' + me, u)
    u.classIds.forEach(function (cid) {
      var m = db.get('members/' + cid + '/' + me)
      if (m) {
        m.name = u.name
        db.set('members/' + cid + '/' + me, m)
      }
    })
  },

  myClasses: function (db, me) {
    var cache = CacheService.getScriptCache()
    var ver = cache.get('ccv') || '0'
    var hit = cache.get('mc:' + me)
    if (hit) {
      var h = JSON.parse(hit)
      if (h.ver === ver) {
        if (h.teacher) backupTick_()
        return h.list
      }
    }
    var u = db.get('users/' + me)
    if (!u) return []
    if (u.role === 'teacher') backupTick_()
    var list = u.classIds
      .map(function (cid) { return db.get('classes/' + cid) })
      .filter(function (c) { return !!c })
    var json = JSON.stringify({ ver: ver, teacher: u.role === 'teacher', list: list })
    if (json.length < 90000) cache.put('mc:' + me, json, 120)
    return list
  },

  createClass: function (db, me, email, name) {
    var u = user_(db, me)
    assert_(u.role === 'teacher', 'Only teachers can create classes.')
    var c = {
      id: id_(),
      name: clean_(name, 80),
      teacherId: me,
      teacherName: u.name,
      joinCode: code_(6),
      createdAt: Date.now(),
      settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    }
    db.set('classes/' + c.id, c)
    u.classIds.push(c.id)
    db.set('users/' + me, u)
    return c
  },

  joinClass: function (db, me, email, code) {
    var u = user_(db, me)
    code = clean_(code, 10).trim().toUpperCase()
    var c = db.list('classes/').filter(function (x) { return x.joinCode === code })[0]
    assert_(c, 'No class found with that code. Check with your teacher.')
    if (u.classIds.indexOf(c.id) === -1) u.classIds.push(c.id)
    db.set('users/' + me, u)
    if (!db.get('members/' + c.id + '/' + me)) db.set('members/' + c.id + '/' + me, { uid: me, name: u.name, companyId: null, joinedAt: Date.now() })
    return c
  },

  updateClass: function (db, me, email, cid, patch) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can change the class.')
    var c = cls_(db, cid)
    if (patch.name != null) c.name = clean_(patch.name, 80)
    if (patch.settings) {
      c.settings = patch.settings
      if (c.settings.diag) c.settings.diag = { pre: c.settings.diag.pre === true, post: c.settings.diag.post === true, required: c.settings.diag.required === true }
      var bd = c.settings.builder
      if (bd) {
        // Shown to every student as a link, so only a plain https address and a short code are kept.
        var url = String(bd.url || '')
        c.settings.builder =
          bd.kind === 'appquest' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url)
            ? { kind: 'appquest', url: url, classCode: String(bd.classCode || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) }
            : { kind: 'appinventor' }
      }
    }
    if (patch.board) c.board = cleanBoard_(patch.board)
    db.set('classes/' + cid, c)
  },

  deleteClass: function (db, me, email, cid) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can delete the class.')
    db.del('classes/' + cid)
    var u = user_(db, me)
    u.classIds = u.classIds.filter(function (x) { return x !== cid })
    db.set('users/' + me, u)
  },

  /** Everything a class page needs, filtered for the viewer. */
  snapshot: function (db, me, email, cid) {
    var b = classBundle_(cid)
    if (!b.cls) return { cls: null }
    var teacher = b.cls.teacherId === me
    var mine = null
    b.members.forEach(function (m) {
      if (m.uid === me) mine = m
    })
    assert_(teacher || mine, 'You are not in this class.')
    var subs = b.submissions
    var members = b.members
    if (teacher) {
      backupTick_()
      // Teachers see each student's email on the roster; students never do.
      members = members.map(function (m) {
        if (b.emails[m.uid]) m.email = b.emails[m.uid]
        return m
      })
    } else {
      subs = subs.filter(function (s) { return s.companyId === mine.companyId })
      // Simple mode is between the student and the teacher. Classmates never see who uses it.
      members = members.map(function (m) {
        if (m.uid !== me) delete m.simple
        return m
      })
    }
    return {
      cls: b.cls,
      members: members,
      companies: b.companies,
      submissions: subs,
      approvals: b.approvals,
      players: b.players || [],
      rounds: roundsFor_(roundsGet_(db, cid), teacher),
    }
  },

  /** Teacher home "Your data" card. Reads record names only. */
  dataInfo: function (db, me, email) {
    assert_(isTeacherEmail_(email), 'Only teachers can see this.')
    var props = props_()
    var names = db.names()
    var students = {}
    var classes = 0
    names.forEach(function (n) {
      var p = n.split('/')
      if (p[0] === 'members') students[p[2]] = 1
      if (p[0] === 'classes') classes++
    })
    var sid = props.getProperty('SHEET_ID')
    remember_('SHEET_ID', sid)
    var hist = JSON.parse(props.getProperty('storage:history') || '[]').filter(function (h) { return h.key === 'SHEET_ID' })
    var bid = props.getProperty('BACKUP_ID')
    var backups = []
    if (bid) {
      try {
        backups = SpreadsheetApp.openById(bid).getSheets().map(function (sh) { return sh.getName() }).filter(function (n) { return /^\d{4}-/.test(n) }).sort().reverse()
      } catch (e) {
        backups = []
      }
    }
    return {
      dataUrl: 'https://docs.google.com/spreadsheets/d/' + sid,
      backupsUrl: bid ? 'https://docs.google.com/spreadsheets/d/' + bid : '',
      students: Object.keys(students).length,
      classes: classes,
      today: today_(),
      lastBackup: props.getProperty('backup:last') || '',
      lastBackupAt: Number(props.getProperty('backup:at') || 0),
      backups: backups,
      otherData: hist.filter(function (h) { return h.id !== sid }).map(function (h) { return 'https://docs.google.com/spreadsheets/d/' + h.id }),
    }
  },

  backupNow: function (db, me, email) {
    assert_(isTeacherEmail_(email), 'Only teachers can make a backup.')
    backup_(true)
    return API_.dataInfo(Store_(), me, email)
  },

  removeMember: function (db, me, email, cid, uid) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can remove students.')
    var m = db.get('members/' + cid + '/' + uid)
    if (m && m.companyId) API_.leaveCompany(db, me, email, cid, m.companyId, uid)
    db.del('members/' + cid + '/' + uid)
    var u = db.get('users/' + uid)
    if (u) {
      u.classIds = u.classIds.filter(function (x) { return x !== cid })
      db.set('users/' + uid, u)
    }
  },

  /** Teacher: Simple mode for one student (bigger words, one instruction per step, fewer quiz choices). */
  setSimple: function (db, me, email, cid, uid, on) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can change this.')
    var m = db.get('members/' + cid + '/' + uid)
    assert_(m, 'That student is not in this class.')
    if (on) m.simple = true
    else delete m.simple
    db.set('members/' + cid + '/' + uid, m)
  },

  // ------------------------------------------------------------ lesson feedback and problem reports

  /** 🤔 A student flags a confusing step or question, or rates a lesson. */
  feedback: function (db, me, email, cid, lesson, fb) {
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    var m = manifest_()
    var player = player_(db, cid, me)
    lesson = clean_(lesson, 40)
    fb = fb || {}
    Game.saveFeedback(player, lesson, fb, m, Date.now())
    var outs = fb.key === undefined ? [Game.applyEvent(player, { t: 'rate', lesson: lesson }, m, { now: Date.now(), trusted: true })] : []
    db.set('players/' + cid + '/' + me, player)
    return gameResult_(player, outs)
  },

  /** Teacher: the whole class's feedback and first-try quiz answers. */
  feedbackAll: function (db, me, email, cid) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can see this.')
    return db.list('players/' + cid + '/').map(function (p) {
      var first = {}
      for (var k in p.quizFirst || {}) if (p.quizFirst[k].a) first[k] = p.quizFirst[k].a
      return { uid: p.uid, fb: p.fb || {}, first: first }
    })
  },

  /** 🐞 Anyone signed in can report a problem with the app. */
  bugReport: function (db, me, email, bug) {
    var u = user_(db, me)
    bug = bug || {}
    var doc = Game.addBug(
      db.get('bugs/all') || { items: [] },
      { uid: me, name: u.name, role: u.role, text: bug.text, page: bug.page, screen: bug.screen, browser: bug.browser, errors: bug.errors },
      Date.now(),
      id_(),
    )
    db.set('bugs/all', doc)
  },

  bugList: function (db, me, email) {
    assert_(isTeacherEmail_(email), 'Only teachers can see this.')
    return ((db.get('bugs/all') || {}).items || []).reverse()
  },

  bugSet: function (db, me, email, id, action) {
    assert_(isTeacherEmail_(email), 'Only teachers can change this.')
    var doc = db.get('bugs/all') || { items: [] }
    if (action === 'delete') doc.items = doc.items.filter(function (b) { return b.id !== id })
    else doc.items.forEach(function (b) { if (b.id === id) b.fixed = action === 'fixed' ? Date.now() : 0 })
    db.set('bugs/all', doc)
    return doc.items.slice().reverse()
  },

  createCompany: function (db, me, email, cid, data) {
    var m = db.get('members/' + cid + '/' + me)
    assert_(m, 'Join the class first.')
    assert_(!m.companyId, 'You are already in a company.')
    var co = {
      id: id_(),
      classId: cid,
      name: clean_(data.name, 28),
      tagline: clean_(data.tagline, 48),
      logo: data.logo,
      memberIds: [me],
      memberNames: {},
      inviteCode: code_(5),
      choices: {},
      quizzes: {},
      createdAt: Date.now(),
    }
    co.memberNames[me] = m.name
    db.set('companies/' + cid + '/' + co.id, co)
    m.companyId = co.id
    db.set('members/' + cid + '/' + me, m)
    return co
  },

  joinCompany: function (db, me, email, cid, invite) {
    var m = db.get('members/' + cid + '/' + me)
    assert_(m, 'Join the class first.')
    invite = clean_(invite, 10).trim().toUpperCase()
    var co = db.list('companies/' + cid + '/').filter(function (x) { return x.inviteCode === invite })[0]
    assert_(co, 'No company found with that invite code.')
    var max = cls_(db, cid).settings.maxCompanySize
    if (co.memberIds.indexOf(me) === -1) {
      assert_(co.memberIds.length < max, 'That company is full (max ' + max + ' people).')
      co.memberIds.push(me)
    }
    co.memberNames[me] = m.name
    db.set('companies/' + cid + '/' + co.id, co)
    m.companyId = co.id
    db.set('members/' + cid + '/' + me, m)
    return co
  },

  leaveCompany: function (db, me, email, cid, coid, who) {
    var target = who || me
    assert_(target === me || isTeacherOf_(db, me, cid), 'Only the teacher can remove someone else.')
    var co = db.get('companies/' + cid + '/' + coid)
    if (!co) return
    co.memberIds = co.memberIds.filter(function (x) { return x !== target })
    delete co.memberNames[target]
    if (co.memberIds.length === 0) db.del('companies/' + cid + '/' + coid)
    else db.set('companies/' + cid + '/' + coid, co)
    var m = db.get('members/' + cid + '/' + target)
    if (m) {
      m.companyId = null
      db.set('members/' + cid + '/' + target, m)
    }
  },

  updateCompany: function (db, me, email, cid, coid, patch) {
    var co = company_(db, cid, coid)
    mustBeInCompany_(db, me, cid, co)
    if (patch.name != null) co.name = clean_(patch.name, 28)
    if (patch.tagline != null) co.tagline = clean_(patch.tagline, 48)
    if (patch.logo) co.logo = patch.logo
    if (patch.pitch) {
      co.pitch = {
        product: clean_(patch.pitch.product, 40),
        oneLiner: clean_(patch.pitch.oneLiner, 140),
        problem: clean_(patch.pitch.problem, 200),
        ask: clean_(patch.pitch.ask, 200),
        link: /^https?:\/\//i.test(String(patch.pitch.link || '')) ? clean_(patch.pitch.link, 300) : '',
      }
    }
    db.set('companies/' + cid + '/' + coid, co)
  },

  /** A company picks who it builds for. slot 0 is its main market; slot 1 is the market it diversifies into. */
  setMarket: function (db, me, email, cid, coid, market, slot) {
    var co = company_(db, cid, coid)
    mustBeInCompany_(db, me, cid, co)
    var m = manifest_()
    assert_(m.markets && m.markets.indexOf(market) !== -1, 'Unknown market.')
    slot = slot ? 1 : 0
    var markets = co.markets || (co.market ? [co.market] : [])
    assert_(slot === 0 || markets.length >= 1, 'Pick your main market first.')
    assert_(markets[1 - slot] !== market, 'Pick a different market from the one you already have.')
    markets[slot] = market
    co.markets = markets
    co.market = markets[0]
    db.set('companies/' + cid + '/' + coid, co)
  },

  chooseBranch: function (db, me, email, cid, coid, branchId, lessonId) {
    var co = company_(db, cid, coid)
    mustBeInCompany_(db, me, cid, co)
    if (lessonId) co.choices[branchId] = clean_(lessonId, 40)
    else {
      assert_(isTeacherOf_(db, me, cid), 'Only the teacher can undo a path choice.')
      delete co.choices[branchId]
    }
    db.set('companies/' + cid + '/' + coid, co)
  },

  recordQuiz: function (db, me, email, cid, coid, lessonId, uid, result) {
    var co = company_(db, cid, coid)
    var c = cls_(db, cid)
    var teacher = c.teacherId === me
    // Students record only their own score; the teacher may excuse someone.
    assert_(teacher ? !!result.excused : uid === me && !result.excused, 'You can only record your own quiz.')
    assert_(co.memberIds.indexOf(uid) !== -1, 'That student is not in this company.')
    // The server marks the quiz itself from the answer key. The page's own score is not trusted.
    var game = null
    if (!result.excused && Array.isArray(result.answers)) {
      var m = manifest_()
      var player = player_(db, cid, me)
      var out = Game.applyEvent(player, { t: 'quiz', lesson: lessonId, answers: result.answers }, m, {
        now: Date.now(),
        passPercent: c.settings.quizPassPercent,
        team: co.memberIds.length > 1,
      })
      db.set('players/' + cid + '/' + me, player)
      result = { score: out.quiz.score, total: out.quiz.total }
      game = gameResult_(player, [out])
    }
    var byUser = co.quizzes[lessonId] || {}
    var prev = byUser[uid]
    var better
    if (!prev) better = true
    else if (result.excused) better = !prev.excused && prev.score / Math.max(1, prev.total) < 0.7
    else if (prev.excused) better = true
    else better = result.score / result.total >= prev.score / prev.total
    if (better) {
      byUser[uid] = {
        score: Number(result.score) || 0,
        total: Number(result.total) || 0,
        by: me,
        byName: teacher ? 'Teacher' : (co.memberNames[me] || ''),
        at: Date.now(),
        excused: !!result.excused,
      }
      co.quizzes[lessonId] = byUser
      db.set('companies/' + cid + '/' + coid, co)
    }
    return game
  },

  // ------------------------------------------------------------ help requests and idle

  /** ✋ "I'm stuck". One request per student; it expires after an hour. */
  helpAsk: function (db, me, email, cid, where, note) {
    var member = db.get('members/' + cid + '/' + me)
    assert_(member, 'You are not in this class.')
    where = where || {}
    var player = player_(db, cid, me)
    // Count requests per lesson step (for the lesson feedback report). No names are kept with the counts.
    var lesson = clean_(where.lesson, 40)
    if (lesson) {
      player.fb = player.fb || {}
      var fb = (player.fb[lesson] = player.fb[lesson] || {})
      fb.help = fb.help || {}
      var stepKey = clean_(where.step == null ? where.stage : 'step:' + where.step, 20) || 'lesson'
      fb.help[stepKey] = (fb.help[stepKey] || 0) + 1
      db.set('players/' + cid + '/' + me, player)
    }
    var doc = helpLive_(db.get('help/' + cid) || { reqs: {} })
    doc.reqs[me] = {
      uid: me,
      name: member.name,
      companyId: member.companyId || null,
      at: Date.now(),
      where: clean_(where.label, 120),
      note: clean_(note, 140),
      avatar: player.avatar || {},
    }
    helpSave_(db, cid, doc)
    return doc.reqs[me]
  },

  /** "I figured it out": the student cancels their own request. */
  helpCancel: function (db, me, email, cid) {
    var doc = helpLive_(db.get('help/' + cid) || { reqs: {} })
    if (doc.reqs[me]) {
      delete doc.reqs[me]
      helpSave_(db, cid, doc)
    }
  },

  /** "✓ Helped": the teacher clears a request. */
  helpDone: function (db, me, email, cid, uid) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can mark a request as helped.')
    var doc = helpLive_(db.get('help/' + cid) || { reqs: {} })
    if (doc.reqs[uid]) {
      delete doc.reqs[uid]
      helpSave_(db, cid, doc)
    }
  },

  /** Polled by the class display (every 10 s) and by a waiting student (every 30 s). Normally answered from the cache. */
  desk: function (db, me, email, cid) {
    var b = classBundle_(cid)
    assert_(b.cls, 'Class not found.')
    var doc = helpLive_(helpGet_(db, cid))
    if (b.cls.teacherId !== me) return { mine: doc.reqs[me] || null }
    var keys = b.members.map(function (m) { return 'idle:' + cid + ':' + m.uid })
    var idle = keys.length ? CacheService.getScriptCache().getAll(keys) : {}
    return {
      help: Object.keys(doc.reqs).map(function (k) { return doc.reqs[k] }).sort(function (x, y) { return x.at - y.at }),
      idle: Object.keys(idle).map(function (k) { return k.split(':')[2] }),
    }
  },

  /** A student's page reports "idle" after 2 quiet minutes, and "back" when they act. Cache only: no saves, no lock. */
  idle: function (db, me, email, cid, on) {
    var b = classBundle_(cid)
    assert_(b.members.some(function (m) { return m.uid === me }), 'You are not in this class.')
    var cache = CacheService.getScriptCache()
    if (on) cache.put('idle:' + cid + ':' + me, '1', 300) // forgotten after 5 minutes, so a closed laptop doesn't stay marked
    else cache.remove('idle:' + cid + ':' + me)
  },

  /** A student's own game record (XP, level, badges, purchases, avatar). */
  player: function (db, me, email, cid) {
    var cache = CacheService.getScriptCache()
    var hit = cache.get('pl:' + cid + ':' + me)
    if (hit) return JSON.parse(hit)
    var p = player_(db, cid, me)
    var json = JSON.stringify(p)
    if (json.length < 90000) cache.put('pl:' + cid + ':' + me, json, 120)
    return p
  },

  /** Mission accepted and build steps. Each can only be paid once, and the lesson and step must exist. */
  earn: function (db, me, email, cid, events) {
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    assert_(Array.isArray(events) && events.length <= 10, 'Too many at once.')
    var m = manifest_()
    var player = player_(db, cid, me)
    var outs = events.map(function (ev) {
      assert_(ev && (ev.t === 'start' || ev.t === 'step'), 'Unknown event.')
      return Game.applyEvent(player, { t: ev.t, lesson: String(ev.lesson), i: ev.i }, m, { now: Date.now() })
    })
    db.set('players/' + cid + '/' + me, player)
    return gameResult_(player, outs)
  },

  buy: function (db, me, email, cid, item) {
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    var player = player_(db, cid, me)
    Game.buy(player, String(item), manifest_(), Date.now())
    db.set('players/' + cid + '/' + me, player)
    return gameResult_(player, [])
  },

  saveAvatar: function (db, me, email, cid, avatar) {
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    var m = manifest_()
    var player = player_(db, cid, me)
    Game.setAvatar(player, avatar || {}, m)
    var out = Game.applyEvent(player, { t: 'avatar' }, m, { now: Date.now() })
    db.set('players/' + cid + '/' + me, player)
    return gameResult_(player, [out])
  },

  /** Teacher gives a student the "Teacher's Pick" badge. */
  giveBadge: function (db, me, email, cid, uid) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can give this badge.')
    assert_(db.get('members/' + cid + '/' + uid), 'That student is not in this class.')
    var player = player_(db, cid, uid)
    var out = Game.applyEvent(player, { t: 'gift', badge: 'teacher' }, manifest_(), { now: Date.now(), trusted: true })
    db.set('players/' + cid + '/' + uid, player)
    return { given: out.badges.length > 0 }
  },

  savePlan: function (db, me, email, cid, coid, lessonId, plan) {
    var co = company_(db, cid, coid)
    mustBeInCompany_(db, me, cid, co)
    var teacher = isTeacherOf_(db, me, cid)
    var prev = (co.plans || {})[lessonId]
    co.plans = co.plans || {}
    co.plans[lessonId] = {
      idea: clean_(plan.idea, 120),
      pitch: clean_(plan.pitch, 300),
      must: (plan.must || []).slice(0, 3).map(function (s) { return clean_(s, 120) }),
      nice: (plan.nice || []).slice(0, 8).map(function (s) { return clean_(s, 120) }),
      roles: plan.roles || {},
      // Only the teacher can approve a plan or write feedback.
      approved: teacher ? !!plan.approved : false,
      feedback: teacher ? clean_(plan.feedback, 600) : (prev ? prev.feedback : ''),
      updatedAt: Date.now(),
    }
    db.set('companies/' + cid + '/' + coid, co)
  },

  submit: function (db, me, email, cid, coid, sub) {
    var co = company_(db, cid, coid)
    assert_(co.memberIds.indexOf(me) !== -1, 'You are not in that company.')
    var s = {
      // The page sends an id so that a retried request can never save the same build twice.
      id: /^[a-z0-9]{8,24}$/.test(String(sub.rid || '')) ? String(sub.rid) : id_(),
      classId: cid,
      companyId: coid,
      companyName: co.name,
      lessonId: clean_(sub.lessonId, 40),
      link: /^https?:\/\//i.test(String(sub.link || '').trim()) ? clean_(String(sub.link).trim(), 500) : '',
      notes: clean_(sub.notes, 1000),
      claimsBonus: !!sub.claimsBonus,
      aia: sub.aia || null,
      status: 'pending',
      feedback: '',
      bonusApproved: false,
      submittedBy: me,
      submittedByName: co.memberNames[me] || '',
      submittedAt: Date.now(),
      reviewedAt: null,
    }
    if (sub.contributions) {
      s.contributions = {}
      for (var k in sub.contributions) s.contributions[k] = clean_(sub.contributions[k], 500)
    }
    db.set('submissions/' + cid + '/' + s.id, s)
  },

  review: function (db, me, email, cid, sid, rev, solo) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can review builds.')
    var s = db.get('submissions/' + cid + '/' + sid)
    assert_(s, 'Submission not found.')
    var wasApproved = s.status === 'approved'
    s.status = rev.status === 'approved' ? 'approved' : 'returned'
    s.feedback = clean_(rev.feedback, 2000)
    s.bonusApproved = s.status === 'approved' && !!rev.bonusApproved
    // Rubric scores stay on the submission (seen by the company and the teacher), never on the class-wide approval.
    var rub = {}
    ;['works', 'idea', 'own'].forEach(function (k) {
      var n = Math.round(Number((rev.rubric || {})[k]))
      if (n >= 1 && n <= 4) rub[k] = n
    })
    if (Object.keys(rub).length) s.rubric = rub
    else delete s.rubric
    s.reviewedAt = Date.now()
    db.set('submissions/' + cid + '/' + sid, s)
    var m = manifest_()
    if (m.lessons[s.lessonId]) solo = !!m.lessons[s.lessonId].individual
    var aid = s.companyId + '__' + s.lessonId + (solo ? '__' + s.submittedBy : '')
    if (s.status === 'approved' && m.lessons[s.lessonId]) {
      // Personal XP for shipping is paid now, on the teacher's approval.
      var co = db.get('companies/' + cid + '/' + s.companyId)
      var who = solo ? [s.submittedBy] : co ? co.memberIds : [s.submittedBy]
      who.forEach(function (uid) {
        var player = player_(db, cid, uid)
        Game.applyEvent(player, { t: 'ship', lesson: s.lessonId, bonus: s.bonusApproved }, m, {
          now: Date.now(),
          trusted: true,
          team: !!co && co.memberIds.length > 1,
        })
        db.set('players/' + cid + '/' + uid, player)
      })
    }
    if (s.status === 'approved') {
      var a = { id: aid, companyId: s.companyId, lessonId: s.lessonId, bonus: s.bonusApproved, at: Date.now() }
      if (solo) a.uid = s.submittedBy
      db.set('approvals/' + cid + '/' + aid, a)
    } else if (wasApproved) db.del('approvals/' + cid + '/' + aid)
  },

  // ------------------------------------------------------------ shop goal and arcade

  /** "Save up for it": pin a shop item as a goal (or clear it with ""). */
  setGoal: function (db, me, email, cid, item) {
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    var player = player_(db, cid, me)
    Game.setGoal(player, item, manifest_())
    db.set('players/' + cid + '/' + me, player)
    return gameResult_(player, [])
  },

  /** Start a race. The server keeps the clock and the run id, and takes the play time now. */
  arcadeStart: function (db, me, email, cid, game) {
    var c = cls_(db, cid)
    assert_(isMember_(db, me, cid), 'The arcade is only open in your own class.')
    var m = manifest_()
    var player = player_(db, cid, me)
    Game.creditGifts(player, c.arcadeGifts, m)
    var out = Game.arcadeStart(player, String(game), m, { now: Date.now(), open: (c.arcadeUntil || 0) > Date.now(), runId: id_() })
    db.set('players/' + cid + '/' + me, player)
    return { run: out, player: player }
  },

  arcadeFinish: function (db, me, email, cid, runId, score) {
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    var player = player_(db, cid, me)
    var out = Game.arcadeFinish(player, String(runId), score, manifest_(), { now: Date.now(), today: today_() })
    db.set('players/' + cid + '/' + me, player)
    return { result: out, player: player }
  },

  /** Adds any class gift of play time to the student's bank (called when they open the arcade). */
  arcadeSync: function (db, me, email, cid) {
    var c = cls_(db, cid)
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    var player = player_(db, cid, me)
    var before = JSON.stringify(player.arcade || null)
    Game.creditGifts(player, c.arcadeGifts, manifest_())
    if (JSON.stringify(player.arcade || null) !== before) db.set('players/' + cid + '/' + me, player)
    return player
  },

  /** Teacher: open the arcade for N minutes, close it, or give everyone 5 minutes of play. */
  arcadeClass: function (db, me, email, cid, action, minutes) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can open the arcade.')
    var c = cls_(db, cid)
    if (action === 'open') c.arcadeUntil = Date.now() + Math.max(5, Math.min(180, Number(minutes) || 60)) * 60000
    else if (action === 'close') c.arcadeUntil = 0
    else if (action === 'gift') {
      // One small note on the class; each student's bank picks it up when they next open the arcade.
      c.arcadeGifts = (c.arcadeGifts || []).filter(function (g) { return Date.now() - g.at < 30 * 86400000 }).slice(-9)
      c.arcadeGifts.push({ at: Date.now(), secs: Math.max(1, Math.min(15, Number(minutes) || 5)) * 60 })
    } else assert_(false, 'Unknown action.')
    db.set('classes/' + cid, c)
    return { arcadeUntil: c.arcadeUntil || 0 }
  },

  // ------------------------------------------------------------ 🧪 Skill Check (before and after the unit)

  /** My own checks. */
  diagMine: function (db, me, email, cid) {
    assert_(isMember_(db, me, cid) || isTeacherOf_(db, me, cid), 'You are not in this class.')
    return db.get('diag/' + cid + '/' + me) || { uid: me }
  },

  /**
   * Turn in a check: `answers` is { questionId: choice }, where -1 means "I don't know yet".
   * One try each, only while the teacher has it open. Pays the same XP whatever the score. Never a grade.
   */
  diagSubmit: function (db, me, email, cid, which, answers) {
    assert_(which === 'pre' || which === 'post', 'Unknown Skill Check.')
    assert_(isMember_(db, me, cid), 'You are not in this class.')
    var open = (cls_(db, cid).settings || {}).diag || {}
    assert_(open[which] === true, 'That Skill Check is not open right now.')
    var rec = db.get('diag/' + cid + '/' + me) || { uid: me }
    assert_(!rec[which], 'You already finished this Skill Check.')
    var clean = {}
    var n = 0
    for (var k in answers || {}) {
      if (!/^[a-z0-9-]{1,24}$/.test(k)) continue
      var v = Math.round(Number(answers[k]))
      if (!(v >= -1 && v <= 9)) continue
      assert_(++n <= 60, 'Too many answers.')
      clean[k] = v
    }
    assert_(n > 0, 'Answer the questions first.')
    rec[which] = { at: Date.now(), answers: clean }
    db.set('diag/' + cid + '/' + me, rec)
    var player = player_(db, cid, me)
    Game.applyEvent(player, { t: 'check', which: which }, manifest_(), { now: Date.now(), trusted: true })
    db.set('players/' + cid + '/' + me, player)
    return rec
  },

  /** Teacher: every student's checks. */
  diagAll: function (db, me, email, cid) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can see the class results.')
    return db.list('diag/' + cid + '/')
  },

  /** Teacher: let one student take a check again. */
  diagReset: function (db, me, email, cid, uid, which) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can reset a Skill Check.')
    assert_(which === 'pre' || which === 'post', 'Unknown Skill Check.')
    var path = 'diag/' + cid + '/' + String(uid)
    var rec = db.get(path)
    if (!rec || !rec[which]) return
    delete rec[which]
    db.set(path, rec)
  },

  // ------------------------------------------------------------ Pitch Day: funding rounds

  /** Teacher opens a funding round. Every student gets the same play money; the teacher is the lead Shark. */
  roundOpen: function (db, me, email, cid, opts) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can open a funding round.')
    opts = opts || {}
    var doc = db.get('rounds/' + cid) || { rounds: {} }
    for (var k in doc.rounds) assert_(doc.rounds[k].status !== 'open', 'Close the open round first.')
    var num = function (v, d, lo, hi) { v = Math.round(Number(v)); return v >= lo && v <= hi ? v : d }
    var r = {
      id: id_(),
      name: clean_(opts.name, 40) || 'Pitch Day',
      status: 'open',
      budget: num(opts.budget, 1000, 100, 100000),
      sharkBudget: num(opts.sharkBudget, 5000, 0, 1000000),
      goal: num(opts.goal, 2000, 0, 10000000),
      hide: opts.hide !== false, // totals stay secret until the round closes, unless the teacher shows them live
      openedAt: Date.now(),
      closedAt: 0,
      totals: {},
      backers: {},
      shark: {},
    }
    doc.rounds[r.id] = r
    roundsSave_(db, cid, doc)
    return r
  },

  /**
   * Invest play money in other companies. `alloc` is { companyId: dollars }.
   * The whole allocation is replaced each time, so students can change their minds until the round closes.
   */
  invest: function (db, me, email, cid, rid, alloc) {
    var doc = db.get('rounds/' + cid) || { rounds: {} }
    var r = doc.rounds[rid]
    assert_(r && r.status === 'open', 'That funding round is not open.')
    var b = classBundle_(cid)
    var teacher = b.cls && b.cls.teacherId === me
    var mine = b.members.filter(function (x) { return x.uid === me })[0]
    assert_(teacher || mine, 'You are not in this class.')
    var known = {}
    b.companies.forEach(function (c) { known[c.id] = c })
    var clean = {}
    var sum = 0
    for (var coid in alloc || {}) {
      var amt = Math.round(Number(alloc[coid]))
      if (!(amt > 0)) continue
      assert_(known[coid], 'That company is not in this class.')
      assert_(teacher || known[coid].memberIds.indexOf(me) === -1, 'You cannot invest in your own company.')
      assert_(amt % 10 === 0, 'Invest in steps of $10.')
      clean[coid] = amt
      sum += amt
    }
    var budget = teacher ? r.sharkBudget : r.budget
    assert_(sum <= budget, 'That is $' + (sum - budget) + ' more than you have to invest.')
    var path = 'invest/' + cid + '/' + rid + '/' + (teacher ? 'shark' : me)
    var old = (db.get(path) || { alloc: {} }).alloc
    // Keep running totals on the round, so nobody has to add up every student's record.
    var ids = {}
    for (var a in old) ids[a] = 1
    for (var c2 in clean) ids[c2] = 1
    for (var id in ids) {
      var was = old[id] || 0
      var now = clean[id] || 0
      if (teacher) r.shark[id] = now
      r.totals[id] = (r.totals[id] || 0) - was + now
      r.backers[id] = (r.backers[id] || 0) - (was > 0 ? 1 : 0) + (now > 0 ? 1 : 0)
    }
    db.set(path, { alloc: clean, at: Date.now() })
    roundsSave_(db, cid, doc)
    return { alloc: clean, left: budget - sum }
  },

  /** A student's (or the Shark's) own investments in every round of this class. */
  myInvest: function (db, me, email, cid) {
    var b = classBundle_(cid)
    var teacher = b.cls && b.cls.teacherId === me
    var doc = roundsGet_(db, cid)
    var out = {}
    for (var rid in doc.rounds) {
      var rec = db.get('invest/' + cid + '/' + rid + '/' + (teacher ? 'shark' : me))
      if (rec) out[rid] = rec.alloc
    }
    return out
  },

  /**
   * Teacher closes the round. Funding pays company XP and badges only (never grades):
   * reached the goal +100, most raised +150, the Shark's biggest investment +50.
   */
  roundClose: function (db, me, email, cid, rid) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can close a funding round.')
    var m = manifest_()
    return withLock_(function (fresh) {
      fresh.loadAll()
      var doc = fresh.get('rounds/' + cid) || { rounds: {} }
      var r = doc.rounds[rid]
      assert_(r && r.status === 'open', 'That funding round is not open.')
      var companies = fresh.list('companies/' + cid + '/')
      // Add up every saved investment again. The running totals on the round are only for showing during the
      // round: if a save failed half-way they can be off, and the results must never be.
      var investors = {}
      r.totals = {}
      r.backers = {}
      r.shark = {}
      fresh.names().forEach(function (n) {
        var p = n.split('/')
        if (p[0] !== 'invest' || p[1] !== cid || p[2] !== rid) return
        var alloc = (fresh.get(n) || {}).alloc || {}
        for (var coid in alloc) {
          if (!(alloc[coid] > 0)) continue
          r.totals[coid] = (r.totals[coid] || 0) + alloc[coid]
          r.backers[coid] = (r.backers[coid] || 0) + 1
          if (p[3] === 'shark') r.shark[coid] = alloc[coid]
        }
        if (p[3] !== 'shark') investors[p[3]] = alloc
      })
      var top = 0
      var sharkTop = 0
      companies.forEach(function (c) {
        top = Math.max(top, r.totals[c.id] || 0)
        sharkTop = Math.max(sharkTop, r.shark[c.id] || 0)
      })
      r.results = {}
      var gift = function (uid, badge) {
        var p = player_(fresh, cid, uid)
        var out = Game.applyEvent(p, { t: 'gift', badge: badge }, m, { now: Date.now(), trusted: true })
        if (out.badges.length) fresh.set('players/' + cid + '/' + uid, p)
      }
      var winners = {}
      companies.forEach(function (c) {
        var raised = r.totals[c.id] || 0
        var tags = []
        var xp = 0
        if (r.goal > 0 && raised >= r.goal) { tags.push('funded'); xp += 100 }
        if (top > 0 && raised === top) { tags.push('top'); xp += 150; winners[c.id] = 1 }
        if (sharkTop > 0 && (r.shark[c.id] || 0) === sharkTop) { tags.push('shark'); xp += 50 }
        r.results[c.id] = { raised: raised, backers: r.backers[c.id] || 0, shark: r.shark[c.id] || 0, xp: xp, tags: tags }
        if (xp > 0) {
          c.bonus = (c.bonus || []).filter(function (x) { return x.id !== rid })
          c.bonus.push({ id: rid, label: r.name, xp: xp })
          fresh.set('companies/' + cid + '/' + c.id, c)
        }
        if (tags.indexOf('funded') !== -1) c.memberIds.forEach(function (u) { gift(u, 'funded') })
        if (tags.indexOf('shark') !== -1) c.memberIds.forEach(function (u) { gift(u, 'shark') })
      })
      // Students who backed the top-funded company spotted a winner.
      Object.keys(investors).forEach(function (uid) {
        for (var coid in investors[uid]) if (winners[coid] && investors[uid][coid] > 0) return gift(uid, 'investor')
      })
      r.status = 'closed'
      r.closedAt = Date.now()
      roundsSave_(fresh, cid, doc)
      return r
    })
  },

  // ------------------------------------------------------------ assignments (with or without Google Classroom)

  /** Teacher assigns lessons to the class with optional due dates: items = [{ lessonId, due: 'YYYY-MM-DD' | '' }]. */
  assign: function (db, me, email, cid, items) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can assign lessons.')
    var c = cls_(db, cid)
    var m = manifest_()
    c.assignments = c.assignments || {}
    ;(items || []).forEach(function (it) {
      assert_(m.lessons[it.lessonId], 'Unknown lesson.')
      var due = /^\d{4}-\d{2}-\d{2}$/.test(String(it.due || '')) ? it.due : ''
      var prev = c.assignments[it.lessonId]
      c.assignments[it.lessonId] = { due: due, at: prev ? prev.at : Date.now() }
    })
    db.set('classes/' + cid, c)
    return c.assignments
  },

  unassign: function (db, me, email, cid, lessonId) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can change assignments.')
    var c = cls_(db, cid)
    if (c.assignments) delete c.assignments[lessonId]
    db.set('classes/' + cid, c)
  },

  // ------------------------------------------------------------ translation

  /** Translate page text for the Display settings language choice. Cached, so each sentence is only translated once. */
  translate: function (db, me, email, lang, texts) {
    assert_(lang === 'pt', 'That language is not available yet.')
    assert_(Array.isArray(texts) && texts.length <= 80, 'Too many at once.')
    var cache = CacheService.getScriptCache()
    var keyOf = function (t) {
      return 'tr:' + lang + ':' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t)).slice(0, 22)
    }
    var keys = texts.map(function (t) { return keyOf(String(t).slice(0, 600)) })
    var have = keys.length ? cache.getAll(keys) : {}
    var started = Date.now()
    var fresh = {}
    var out = texts.map(function (t, i) {
      if (have[keys[i]] != null) return have[keys[i]]
      if (Date.now() - started > 8000) return '' // out of time: the page keeps the English and asks again later
      try {
        var tr = LanguageApp.translate(String(t).slice(0, 600), 'en', lang)
        fresh[keys[i]] = tr
        return tr
      } catch (e) {
        return ''
      }
    })
    if (Object.keys(fresh).length) cache.putAll(fresh, 21600)
    return out
  },

  // ------------------------------------------------------------ Google Classroom

  crListCourses: function (db, me, email) {
    classroomReady_(email)
    var out = []
    var token
    do {
      var res = Classroom.Courses.list({ teacherId: 'me', courseStates: ['ACTIVE'], pageSize: 100, pageToken: token })
      ;(res.courses || []).forEach(function (c) {
        out.push({ id: c.id, name: c.name, section: c.section || '' })
      })
      token = res.nextPageToken
    } while (token)
    return out
  },

  crImportCourse: function (db, me, email, courseId, classId) {
    classroomReady_(email)
    var course = Classroom.Courses.get(courseId)
    var cid = withLock_(function (fresh) {
      var c
      if (classId) {
        assert_(isTeacherOf_(fresh, me, classId), 'Only the teacher can link this class.')
        c = cls_(fresh, classId)
      } else {
        c = API_.createClass(fresh, me, email, course.name + (course.section ? ' · ' + course.section : ''))
      }
      c.classroom = c.classroom || { courseId: courseId, courseName: course.name, coursework: {} }
      c.classroom.courseId = courseId
      c.classroom.courseName = course.name
      fresh.set('classes/' + c.id, c)
      return c.id
    })
    var r = importRoster_(cid, courseId)
    return { classId: cid, added: r.added, total: r.total }
  },

  crSyncRoster: function (db, me, email, cid) {
    classroomReady_(email)
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can sync the roster.')
    var c = cls_(db, cid)
    assert_(c.classroom, 'This class is not linked to Google Classroom yet.')
    return importRoster_(cid, c.classroom.courseId)
  },

  crCreateAssignments: function (db, me, email, cid, items, publish) {
    classroomReady_(email)
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can create assignments.')
    var c = cls_(db, cid)
    assert_(c.classroom, 'Link this class to Google Classroom first.')
    var courseId = c.classroom.courseId
    var topicId = c.classroom.topicId
    if (!topicId) {
      try {
        topicId = Classroom.Courses.Topics.create({ name: 'AppVenture' }, courseId).topicId
      } catch (e0) {
        topicId = ''
      }
    }
    var base = ScriptApp.getService().getUrl()
    var results = []
    var made = {}
    // Talk to Classroom first (slow, no lock)…
    items.forEach(function (it) {
      try {
        if (c.classroom.coursework[it.lessonId]) {
          results.push({ lessonId: it.lessonId, ok: true, error: 'Already created' })
          return
        }
        var body = {
            title: clean_(it.title, 200),
            description: clean_(it.description, 4000),
            materials: [{ link: { url: base + '#/class/' + cid + '/lesson/' + it.lessonId, title: 'Open in AppVenture' } }],
            workType: 'ASSIGNMENT',
            state: publish ? 'PUBLISHED' : 'DRAFT',
            maxPoints: Number(it.points) || 100,
            topicId: topicId,
          }
        var due = dueParts_(it.due)
        if (due) {
          body.dueDate = due.dueDate
          body.dueTime = due.dueTime
        }
        var cw
        try {
          cw = Classroom.Courses.CourseWork.create(body, courseId)
        } catch (e1) {
          // Google sometimes refuses the topic; post without it rather than fail.
          delete body.topicId
          cw = Classroom.Courses.CourseWork.create(body, courseId)
        }
        made[it.lessonId] = { id: cw.id, link: cw.alternateLink, points: Number(it.points) || 100, due: due ? it.due : '', state: body.state, postedAt: Date.now() }
        results.push({ lessonId: it.lessonId, ok: true })
      } catch (e) {
        results.push({ lessonId: it.lessonId, ok: false, error: String(e.message || e) })
      }
    })
    // …then save what was made (quick, locked).
    withLock_(function (fresh) {
      var cc = cls_(fresh, cid)
      cc.classroom.topicId = topicId
      cc.assignments = cc.assignments || {}
      for (var k in made) {
        cc.classroom.coursework[k] = made[k]
        // Posting a lesson also assigns it in AppVenture, with the same due date.
        cc.assignments[k] = { due: made[k].due || (cc.assignments[k] || {}).due || '', at: (cc.assignments[k] || {}).at || Date.now() }
      }
      fresh.set('classes/' + cid, cc)
    })
    return results
  },

  /** Change due dates: dues = { lessonId: 'YYYY-MM-DD' | '' }. Updates AppVenture and any posted Classroom work. */
  crSetDue: function (db, me, email, cid, dues) {
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can change due dates.')
    var c = cls_(db, cid)
    var errors = []
    for (var lessonId in dues || {}) {
      var cw = c.classroom && c.classroom.coursework[lessonId]
      if (!cw) continue
      try {
        var parts = dueParts_(dues[lessonId])
        // An empty body clears the due date in Classroom.
        Classroom.Courses.CourseWork.patch(parts || {}, c.classroom.courseId, cw.id, { updateMask: 'dueDate,dueTime' })
      } catch (e) {
        errors.push(lessonId + ': ' + String(e.message || e))
      }
    }
    withLock_(function (fresh) {
      var cc = cls_(fresh, cid)
      cc.assignments = cc.assignments || {}
      var known = manifest_().lessons
      for (var id in dues) {
        if (!known[id]) continue
        var due = /^\d{4}-\d{2}-\d{2}$/.test(String(dues[id] || '')) ? dues[id] : ''
        cc.assignments[id] = { due: due, at: (cc.assignments[id] || {}).at || Date.now() }
        if (cc.classroom && cc.classroom.coursework[id]) cc.classroom.coursework[id].due = due
      }
      fresh.set('classes/' + cid, cc)
    })
    return { errors: errors }
  },

  /** Re-read each posted assignment from Classroom: picks up changed points, dates and state, and frees ones deleted there. */
  crCheck: function (db, me, email, cid) {
    classroomReady_(email)
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can do this.')
    var c = cls_(db, cid)
    assert_(c.classroom, 'Link this class to Google Classroom first.')
    var seen = {}
    var gone = []
    for (var lessonId in c.classroom.coursework) {
      var cw = c.classroom.coursework[lessonId]
      try {
        var live = Classroom.Courses.CourseWork.get(c.classroom.courseId, cw.id)
        seen[lessonId] = { points: live.maxPoints || cw.points, state: live.state || cw.state, due: live.dueDate ? dueString_(live.dueDate, live.dueTime) : '' }
      } catch (e) {
        if (/not found|404|deleted/i.test(String(e.message || e))) gone.push(lessonId)
      }
    }
    withLock_(function (fresh) {
      var cc = cls_(fresh, cid)
      for (var id in seen) {
        if (!cc.classroom.coursework[id]) continue
        for (var k in seen[id]) cc.classroom.coursework[id][k] = seen[id][k]
        // Students see the due date from the class's assignments, so keep that the same as Classroom's.
        if (cc.assignments && cc.assignments[id]) cc.assignments[id].due = seen[id].due
      }
      gone.forEach(function (id) { delete cc.classroom.coursework[id] })
      fresh.set('classes/' + cid, cc)
    })
    CacheService.getScriptCache().remove('crw:' + cid + ':n')
    return { checked: Object.keys(seen).length, gone: gone }
  },

  /**
   * Who has turned in what, read from Classroom: per student and assignment, one of
   * graded / done / late / missing / assigned. Kept for 2 minutes so the page opens at once; `fresh` forces a re-read.
   */
  crTracking: function (db, me, email, cid, fresh) {
    classroomReady_(email)
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can see this.')
    if (!fresh) {
      var hit = bigGet_('crw:' + cid)
      if (hit) return JSON.parse(hit)
    }
    var c = cls_(db, cid)
    assert_(c.classroom, 'Link this class to Google Classroom first.')
    var courseId = c.classroom.courseId
    var byWork = {}
    for (var lessonId in c.classroom.coursework) byWork[c.classroom.coursework[lessonId].id] = lessonId
    // Two paged calls cover the whole course: every assignment, and every submission.
    var works = {}
    var token
    do {
      var res = Classroom.Courses.CourseWork.list(courseId, { pageSize: 100, pageToken: token })
      ;(res.courseWork || []).forEach(function (w) { works[w.id] = w })
      token = res.nextPageToken
    } while (token)
    var subs = []
    token = undefined
    do {
      var r2 = Classroom.Courses.CourseWork.StudentSubmissions.list(courseId, '-', { pageSize: 100, pageToken: token })
      subs = subs.concat(r2.studentSubmissions || [])
      token = r2.nextPageToken
    } while (token)
    var b = classBundle_(cid)
    db.loadAll()
    var uidOf = {}
    b.members.forEach(function (m) {
      var u = db.get('users/' + m.uid)
      if (u && u.gid) uidOf[u.gid] = m.uid
    })
    var now = Date.now()
    var students = {}
    subs.forEach(function (sub) {
      var lesson = byWork[sub.courseWorkId]
      var uid = uidOf[sub.userId]
      var w = works[sub.courseWorkId]
      if (!lesson || !uid || !w) return
      var dueMs = w.dueDate ? Date.UTC(w.dueDate.year, w.dueDate.month - 1, w.dueDate.day, (w.dueTime || {}).hours || 0, (w.dueTime || {}).minutes || 0) : 0
      var state = 'assigned'
      if (sub.state === 'RETURNED' && sub.assignedGrade != null) state = 'graded'
      else if (sub.state === 'RETURNED' || sub.state === 'TURNED_IN') state = sub.late ? 'late' : 'done'
      else if (dueMs && dueMs < now) state = 'missing'
      ;(students[uid] = students[uid] || {})[lesson] = { state: state, grade: sub.assignedGrade != null ? sub.assignedGrade : sub.draftGrade != null ? sub.draftGrade : null, link: sub.alternateLink || '' }
    })
    var out = { at: now, students: students }
    bigPut_('crw:' + cid, JSON.stringify(out), 120)
    return out
  },

  crPushGrades: function (db, me, email, cid, grades) {
    classroomReady_(email)
    assert_(isTeacherOf_(db, me, cid), 'Only the teacher can send grades.')
    var c = cls_(db, cid)
    assert_(c.classroom, 'Link this class to Google Classroom first.')
    var courseId = c.classroom.courseId
    var out = { updated: 0, unchanged: 0, skipped: 0, errors: [] }
    var byLesson = {}
    var newPoints = {}
    grades.forEach(function (g) {
      ;(byLesson[g.lessonId] = byLesson[g.lessonId] || []).push(g)
    })
    Object.keys(byLesson).forEach(function (lessonId) {
      var cw = c.classroom.coursework[lessonId]
      if (!cw) {
        out.skipped += byLesson[lessonId].length
        return
      }
      // If the teacher changed the points in Classroom, scale grades to the new total.
      var scale = 1
      try {
        var live = Classroom.Courses.CourseWork.get(courseId, cw.id)
        if (live && live.maxPoints && cw.points && live.maxPoints !== cw.points) {
          scale = live.maxPoints / cw.points
          newPoints[lessonId] = live.maxPoints
        }
      } catch (e) {
        /* keep the saved points */
      }
      // Map Classroom user id → that student's submission for this assignment.
      var subs = {}
      var token
      do {
        var res = Classroom.Courses.CourseWork.StudentSubmissions.list(courseId, cw.id, { pageSize: 100, pageToken: token })
        ;(res.studentSubmissions || []).forEach(function (s) {
          subs[s.userId] = s
        })
        token = res.nextPageToken
      } while (token)
      byLesson[lessonId].forEach(function (g) {
        var points = Math.round(g.points * scale * 10) / 10
        var u = db.get('users/' + g.uid)
        var sub = u && u.gid ? subs[u.gid] : null
        if (!sub) {
          out.skipped++
          return
        }
        if (sub.draftGrade === points || sub.assignedGrade === points) {
          out.unchanged++
          return
        }
        try {
          Classroom.Courses.CourseWork.StudentSubmissions.patch({ draftGrade: points }, courseId, cw.id, sub.id, { updateMask: 'draftGrade' })
          out.updated++
        } catch (e) {
          out.errors.push((u.name || 'A student') + ': ' + String(e.message || e))
        }
      })
    })
    withLock_(function (fresh) {
      var cc = cls_(fresh, cid)
      for (var k in newPoints) if (cc.classroom.coursework[k]) cc.classroom.coursework[k].points = newPoints[k]
      cc.classroom.lastGradeSync = Date.now()
      fresh.set('classes/' + cid, cc)
    })
    return out
  },
}

/** 'YYYY-MM-DD' → Classroom's dueDate + dueTime for 11:59 PM local time (given in UTC). Past or empty dates give null. */
function dueParts_(due) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(due || ''))) return null
  var p = String(due).split('-').map(Number)
  var local = new Date(p[0], p[1] - 1, p[2], 23, 59, 0)
  if (local.getTime() < Date.now()) return null
  return {
    dueDate: { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1, day: local.getUTCDate() },
    dueTime: { hours: local.getUTCHours(), minutes: local.getUTCMinutes() },
  }
}
/** Classroom's dueDate + dueTime (given in UTC) → the local day 'YYYY-MM-DD'. The opposite of dueParts_. */
function dueString_(d, t) {
  var two = function (n) { return (n < 10 ? '0' : '') + n }
  var local = new Date(Date.UTC(d.year, d.month - 1, d.day, (t && t.hours) || 0, (t && t.minutes) || 0))
  return local.getFullYear() + '-' + two(local.getMonth() + 1) + '-' + two(local.getDate())
}

/** The Class Screen's settings, with every field checked and clamped (it is shown to the whole room). */
function cleanBoard_(b) {
  var ms = function (v) { v = Number(v); return v > 0 && v < 4102444800000 ? Math.round(v) : null }
  var hide = b.hide || {}
  return {
    goal: clean_(b.goal, 200),
    question: clean_(b.question, 300),
    answer: clean_(b.answer, 300),
    timerEnd: ms(b.timerEnd),
    timerStart: ms(b.timerStart),
    agenda: (Array.isArray(b.agenda) ? b.agenda : []).slice(0, 3).map(function (x) { return clean_(x, 80) }).filter(String),
    lessonId: clean_(b.lessonId, 40),
    questionDay: /^\d{4}-\d{2}-\d{2}$/.test(String(b.questionDay || '')) ? b.questionDay : '',
    hide: { wins: !!hide.wins, experts: !!hide.experts, idle: !!hide.idle, helpNotes: !!hide.helpNotes },
  }
}

function classroomReady_(email) {
  assert_(isOwner_(email), 'Only the account that owns this AppVenture script can use Google Classroom.')
  assert_(typeof Classroom !== 'undefined', 'Turn on Google Classroom first: in the script editor, Services (+) → Google Classroom API → Add, then deploy a new version.')
}

/** Adds every student in the linked course to the class (first name + last initial). */
function importRoster_(cid, courseId) {
  // Read the roster from Classroom first (slow, no lock)…
  var students = []
  var token
  do {
    var res = Classroom.Courses.Students.list(courseId, { pageSize: 100, pageToken: token })
    ;(res.students || []).forEach(function (st) {
      students.push(st)
    })
    token = res.nextPageToken
  } while (token)
  // …then save (locked). Existing students and their work are never changed, only added to.
  return withLock_(function (db) {
    db.loadAll()
    var c = cls_(db, cid)
    var added = 0
    var total = 0
    students.forEach(function (st) {
      var p = st.profile || {}
      var mail = String(p.emailAddress || '').toLowerCase()
      if (!mail) return
      total++
      var given = (p.name && p.name.givenName) || ''
      var family = (p.name && p.name.familyName) || ''
      var short = (given + (family ? ' ' + family.charAt(0) + '.' : '')).trim() || 'Student'
      var uid = uidFor_(mail)
      var u = db.get('users/' + uid)
      var before = JSON.stringify(u)
      if (!u) u = { uid: uid, email: mail, name: short, role: 'student', classIds: [] }
      if (!u.name) u.name = short
      if (!u.role) u.role = 'student'
      u.gid = st.userId
      if (u.classIds.indexOf(cid) === -1) u.classIds.push(cid)
      if (JSON.stringify(u) !== before) db.set('users/' + uid, u)
      if (!db.get('members/' + cid + '/' + uid)) {
        db.set('members/' + cid + '/' + uid, { uid: uid, name: u.name, companyId: null, joinedAt: Date.now() })
        added++
      }
    })
    c.classroom.lastRosterSync = Date.now()
    db.set('classes/' + cid, c)
    return { added: added, total: total }
  })
}
