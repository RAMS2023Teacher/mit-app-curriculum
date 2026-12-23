import { DIAGNOSTIC } from '../curriculum/diagnostic'
import type { DiagRecord, Approval, ClassRoom, Company, Member, Role, Submission, UserProfile } from '../types'
import { DEFAULT_SETTINGS, approvalId, isBetter, makeCode, type Backend, type Unsub } from './backend'
import { getLesson } from '../curriculum'
import { addDays, nextClassDay, todayYmd } from '../lib/due'
import { MANIFEST } from '../game/manifest'
import { addBug, applyEvent, arcadeFinish, arcadeStart, buy as buyItem, creditGifts, newPlayer, saveFeedback, setAvatar, setGoal } from '../game/rules.js'
import type { GameOutcome, GameResult, Player } from '../game/types'
import type { BugReport, FundingRound, HelpRequest, QuizResult } from '../types'

/** Demo backend: everything lives in this browser's localStorage. Open two tabs
 *  (one as the teacher, one as a student) and they stay in sync. */

interface DB {
  version: number
  users: Record<string, UserProfile>
  classes: Record<string, ClassRoom>
  members: Record<string, Record<string, Member>>
  companies: Record<string, Record<string, Company>>
  submissions: Record<string, Record<string, Submission>>
  players: Record<string, Record<string, Player>>
  help: Record<string, Record<string, HelpRequest>>
  idle: Record<string, Record<string, number>>
  rounds: Record<string, Record<string, FundingRound>>
  diag?: Record<string, Record<string, DiagRecord>>
  bugs?: { items: BugReport[] }
  /** classId → roundId → uid (or 'shark') → companyId → dollars */
  invest: Record<string, Record<string, Record<string, Record<string, number>>>>
}

const KEY = 'appventure-demo-db'
const SESSION_KEY = 'appventure-demo-user'
const VERSION = 9

const id = () => Math.random().toString(36).slice(2, 10)

/** lessonId → [started, steps done], the same summary the server gives. */
function progOf(p: Player): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {}
  for (const key of Object.keys(p.awards)) {
    const [kind, lesson] = key.split(':')
    if (kind !== 'start' && kind !== 'step') continue
    const row = (out[lesson] ??= [0, 0])
    if (kind === 'start') row[0] = 1
    else row[1]++
  }
  return out
}

function retotal(r: FundingRound, by: Record<string, Record<string, number>>) {
  r.totals = {}
  r.backers = {}
  r.shark = {}
  for (const [who, alloc] of Object.entries(by))
    for (const [coid, amt] of Object.entries(alloc)) {
      if (!(amt > 0)) continue
      r.totals[coid] = (r.totals[coid] ?? 0) + amt
      r.backers[coid] = (r.backers[coid] ?? 0) + 1
      if (who === 'shark') r.shark[coid] = amt
    }
}

export interface DemoBackend extends Backend {
  mode: 'demo'
  listUsers(): UserProfile[]
  switchUser(uid: string | null): void
  createUser(name: string, role: Role): string
  reset(): void
}

/**
 * 👀 Student view: the sample class with the teacher's own class name, settings and assignments.
 * It lives in memory only, so nothing the teacher does there is saved or sent anywhere.
 */
export function createPreviewBackend(real: ClassRoom, uid: string): DemoBackend {
  const db = JSON.parse(JSON.stringify(seed()).replaceAll('demo-class', real.id)) as DB
  const c = db.classes[real.id]
  c.name = real.name
  c.teacherName = real.teacherName
  c.settings = structuredClone(real.settings)
  c.assignments = structuredClone(real.assignments ?? {})
  c.arcadeUntil = real.arcadeUntil
  db.diag = {}
  return createLocalBackend({ db, uid })
}

/** `memory` keeps everything in this page only: nothing is read from or written to the browser's storage. */
export function createLocalBackend(memory?: { db: DB; uid: string }): DemoBackend {
  let db: DB = memory ? memory.db : load()
  let currentUid: string | null = memory ? memory.uid : safeGet(SESSION_KEY)
  const listeners = new Set<() => void>()

  function load(): DB {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as DB
        if (parsed.version === VERSION) return parsed
      }
    } catch {
      /* storage unavailable */
    }
    return seed()
  }
  function save() {
    if (memory) return emit()
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
    } catch {
      /* ignore */
    }
    emit()
  }
  function emit() {
    listeners.forEach((l) => l())
  }
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && !memory) {
      db = load()
      emit()
    }
  })

  /** Subscribe to a derived value; re-run whenever the DB changes. */
  function watch<T>(get: () => T, cb: (v: T) => void): Unsub {
    let last = ''
    const run = () => {
      const v = get()
      const s = JSON.stringify(v)
      if (s !== last) {
        last = s
        cb(structuredClone(v))
      }
    }
    listeners.add(run)
    queueMicrotask(run)
    return () => listeners.delete(run)
  }

  const liveHelp = (classId: string) =>
    Object.fromEntries(Object.entries(db.help?.[classId] ?? {}).filter(([, r]) => Date.now() - r.at < 3_600_000))
  const playerOf = (classId: string, uid: string): Player => ((db.players[classId] ??= {})[uid] ??= newPlayer(uid))
  const mergeOuts = (p: Player, outs: GameOutcome[]): GameResult => ({
    player: structuredClone(p),
    gained: outs.flatMap((o) => o.gained),
    badges: outs.flatMap((o) => o.badges),
    quiz: outs.find((o) => o.quiz)?.quiz ?? null,
    level: outs.length ? outs[outs.length - 1].level : 0,
    levelUp: outs.some((o) => o.levelUp),
  })
  const me = () => {
    const u = currentUid ? db.users[currentUid] : null
    if (!u) throw new Error('Not signed in')
    return u
  }
  const tick = () => new Promise((r) => setTimeout(r, 60))

  const backend: DemoBackend = {
    mode: 'demo',

    onAuth(cb) {
      return watch(() => (currentUid ? (db.users[currentUid] ?? null) : null), cb)
    },
    async signIn() {
      /* Demo sign-in happens through switchUser */
    },
    async signOut() {
      backend.switchUser(null)
    },
    async setRole(role) {
      me().role = role
      save()
    },
    async setName(name) {
      const u = me()
      u.name = name
      for (const cid of u.classIds) {
        const m = db.members[cid]?.[u.uid]
        if (m) m.name = name
      }
      save()
    },

    async createClass(name) {
      await tick()
      const u = me()
      const c: ClassRoom = {
        id: id(),
        name,
        teacherId: u.uid,
        teacherName: u.name,
        joinCode: makeCode(),
        createdAt: Date.now(),
        settings: { ...DEFAULT_SETTINGS },
      }
      db.classes[c.id] = c
      db.members[c.id] = {}
      db.companies[c.id] = {}
      db.submissions[c.id] = {}
      u.classIds.push(c.id)
      save()
      return c
    },
    async joinClass(code) {
      await tick()
      const u = me()
      const c = Object.values(db.classes).find((x) => x.joinCode === code.trim().toUpperCase())
      if (!c) throw new Error('No class found with that code. Check with your teacher.')
      if (!u.classIds.includes(c.id)) u.classIds.push(c.id)
      db.members[c.id][u.uid] ??= { uid: u.uid, name: u.name, email: u.email, companyId: null, joinedAt: Date.now() }
      save()
      return c
    },
    async updateClass(classId, patch) {
      Object.assign(db.classes[classId], patch)
      save()
    },
    async deleteClass(classId) {
      delete db.classes[classId]
      Object.values(db.users).forEach((u) => (u.classIds = u.classIds.filter((c) => c !== classId)))
      save()
    },
    watchClass(classId, cb) {
      return watch(() => db.classes[classId] ?? null, cb)
    },
    watchMyClasses(cb) {
      return watch(() => {
        const u = currentUid ? db.users[currentUid] : null
        if (!u) return []
        return u.classIds.map((c) => db.classes[c]).filter(Boolean)
      }, cb)
    },
    watchMembers(classId, cb) {
      return watch(() => {
        const teacher = db.classes[classId]?.teacherId === currentUid
        return Object.values(db.members[classId] ?? {})
          .map((m) => (teacher || m.uid === currentUid ? m : { ...m, simple: undefined }))
          .sort((a, b) => a.name.localeCompare(b.name))
      }, cb)
    },
    async removeMember(classId, uid) {
      const m = db.members[classId]?.[uid]
      if (m?.companyId) await backend.leaveCompany(classId, m.companyId, uid)
      delete db.members[classId][uid]
      const u = db.users[uid]
      if (u) u.classIds = u.classIds.filter((c) => c !== classId)
      save()
    },

    watchCompanies(classId, cb) {
      return watch(() => Object.values(db.companies[classId] ?? {}).sort((a, b) => a.createdAt - b.createdAt), cb)
    },
    async createCompany(classId, data) {
      await tick()
      const u = me()
      const member = db.members[classId][u.uid]
      if (member.companyId) throw new Error('You are already in a company.')
      const c: Company = {
        id: id(),
        classId,
        ...data,
        memberIds: [u.uid],
        memberNames: { [u.uid]: u.name },
        inviteCode: makeCode(5),
        choices: {},
        quizzes: {},
        createdAt: Date.now(),
      }
      db.companies[classId][c.id] = c
      member.companyId = c.id
      save()
      return c
    },
    async joinCompany(classId, inviteCode) {
      await tick()
      const u = me()
      const c = Object.values(db.companies[classId]).find((x) => x.inviteCode === inviteCode.trim().toUpperCase())
      if (!c) throw new Error('No company found with that invite code.')
      const max = db.classes[classId].settings.maxCompanySize
      if (c.memberIds.length >= max) throw new Error(`That company is full (max ${max} people).`)
      if (!c.memberIds.includes(u.uid)) c.memberIds.push(u.uid)
      c.memberNames[u.uid] = u.name
      db.members[classId][u.uid].companyId = c.id
      save()
      return c
    },
    async leaveCompany(classId, companyId, uid) {
      const who = uid ?? me().uid
      const c = db.companies[classId][companyId]
      if (!c) return
      c.memberIds = c.memberIds.filter((m) => m !== who)
      delete c.memberNames[who]
      const m = db.members[classId][who]
      if (m) m.companyId = null
      if (c.memberIds.length === 0) delete db.companies[classId][companyId]
      save()
    },
    async updateCompany(classId, companyId, patch) {
      Object.assign(db.companies[classId][companyId], patch)
      save()
    },
    async chooseBranch(classId, companyId, branchId, lessonId) {
      const c = db.companies[classId][companyId]
      if (lessonId) c.choices[branchId] = lessonId
      else delete c.choices[branchId]
      save()
    },
    async recordQuiz(classId, companyId, lessonId, uid, result) {
      const c = db.companies[classId][companyId]
      let game: GameResult | null = null
      const { answers, ...rest } = result
      let saved: QuizResult = rest
      if (!result.excused && answers && uid === currentUid) {
        const p = playerOf(classId, uid)
        const out = applyEvent(p, { t: 'quiz', lesson: lessonId, answers }, MANIFEST, {
          now: Date.now(),
          passPercent: db.classes[classId].settings.quizPassPercent,
          team: c.memberIds.length > 1,
        })
        saved = { ...rest, score: out.quiz!.score, total: out.quiz!.total }
        game = { ...out, player: structuredClone(p) }
      }
      const byUser = (c.quizzes[lessonId] ??= {})
      if (isBetter(byUser[uid], saved)) byUser[uid] = saved
      save()
      return game
    },
    help: {
      watchMine(classId, cb) {
        return watch(() => (currentUid ? (liveHelp(classId)[currentUid] ?? null) : null), cb)
      },
      watchDesk(classId, cb) {
        return watch(
          () => ({
            help: Object.values(liveHelp(classId)).sort((a, b) => a.at - b.at),
            idle: Object.entries(db.idle?.[classId] ?? {})
              .filter(([, at]) => Date.now() - at < 300_000)
              .map(([uid]) => uid),
          }),
          cb,
        )
      },
      async ask(classId, where, note) {
        const u = me()
        const m = db.members[classId][u.uid]
        ;((db.help ??= {})[classId] ??= {})[u.uid] = {
          uid: u.uid,
          name: u.name,
          companyId: m?.companyId ?? null,
          at: Date.now(),
          where: where.label.slice(0, 120),
          note: note.slice(0, 140),
          avatar: db.players[classId]?.[u.uid]?.avatar ?? {},
        }
        save()
      },
      async cancel(classId) {
        delete db.help?.[classId]?.[me().uid]
        save()
      },
      async done(classId, uid) {
        delete db.help?.[classId]?.[uid]
        save()
      },
      async idle(classId, on) {
        const uid = me().uid
        const map = ((db.idle ??= {})[classId] ??= {})
        if (on) map[uid] = Date.now()
        else delete map[uid]
        save()
      },
    },
    game: {
      watchPlayer(classId, cb) {
        return watch(() => (currentUid ? (db.players[classId]?.[currentUid] ?? newPlayer(currentUid)) : newPlayer('none')), cb)
      },
      watchPlayers(classId, cb) {
        return watch(() => Object.values(db.players[classId] ?? {}).map((p) => ({ uid: p.uid, xp: p.xp, avatar: p.avatar, arcade: p.arcade?.games ?? {}, prog: progOf(p) })), cb)
      },
      async earn(classId, events) {
        const p = playerOf(classId, me().uid)
        const outs = events.map((ev) => {
          if (ev.t !== 'start' && ev.t !== 'step') throw new Error('Unknown event.')
          return applyEvent(p, ev, MANIFEST, { now: Date.now() })
        })
        save()
        return mergeOuts(p, outs)
      },
      async buy(classId, item) {
        const p = playerOf(classId, me().uid)
        buyItem(p, item, MANIFEST, Date.now())
        save()
        return mergeOuts(p, [])
      },
      async saveAvatar(classId, avatar) {
        const p = playerOf(classId, me().uid)
        setAvatar(p, avatar, MANIFEST)
        const out = applyEvent(p, { t: 'avatar' } as never, MANIFEST, { now: Date.now() })
        save()
        return mergeOuts(p, [out])
      },
      async setGoal(classId, item) {
        const p = playerOf(classId, me().uid)
        setGoal(p, item, MANIFEST)
        save()
        return mergeOuts(p, [])
      },
      async arcadeSync(classId) {
        creditGifts(playerOf(classId, me().uid), db.classes[classId]?.arcadeGifts, MANIFEST)
        save()
      },
      async arcadeStart(classId, game) {
        const p = playerOf(classId, me().uid)
        const c = db.classes[classId]
        creditGifts(p, c?.arcadeGifts, MANIFEST)
        const run = arcadeStart(p, game, MANIFEST, { now: Date.now(), open: (c?.arcadeUntil ?? 0) > Date.now(), runId: id() })
        save()
        return run
      },
      async arcadeFinish(classId, runId, score) {
        const out = arcadeFinish(playerOf(classId, me().uid), runId, score, MANIFEST, { now: Date.now(), today: new Date().toISOString().slice(0, 10) })
        save()
        return out
      },
      async arcadeClass(classId, action, minutes) {
        const c = db.classes[classId]
        if (action === 'open') c.arcadeUntil = Date.now() + (minutes || 60) * 60000
        else if (action === 'close') c.arcadeUntil = 0
        else c.arcadeGifts = [...(c.arcadeGifts ?? []).slice(-9), { at: Date.now(), secs: (minutes || 5) * 60 }]
        save()
      },
      async giveBadge(classId, uid) {
        const out = applyEvent(playerOf(classId, uid), { t: 'gift', badge: 'teacher' }, MANIFEST, { now: Date.now(), trusted: true })
        save()
        return { given: out.badges.length > 0 }
      },
    },
    async setMarket(classId, companyId, market, slot) {
      const c = db.companies[classId][companyId]
      const markets = c.markets ?? (c.market ? [c.market] : [])
      if (slot === 1 && !markets.length) throw new Error('Pick your main market first.')
      if (markets[1 - slot] === market) throw new Error('Pick a different market from the one you already have.')
      markets[slot] = market
      c.markets = markets
      c.market = markets[0]
      save()
    },
    async assign(classId, items) {
      const c = db.classes[classId]
      c.assignments ??= {}
      for (const it of items) c.assignments[it.lessonId] = { due: it.due, at: c.assignments[it.lessonId]?.at ?? Date.now() }
      if (c.classroom) for (const it of items) if (c.classroom.coursework[it.lessonId]) c.classroom.coursework[it.lessonId].due = it.due
      save()
    },
    async unassign(classId, lessonId) {
      delete db.classes[classId].assignments?.[lessonId]
      save()
    },
    diag: {
      async mine(classId) {
        return structuredClone(db.diag?.[classId]?.[me().uid] ?? { uid: me().uid })
      },
      async submit(classId, which, answers) {
        if (!db.classes[classId]?.settings.diag?.[which]) throw new Error('That Skill Check is not open right now.')
        const rec = (((db.diag ??= {})[classId] ??= {})[me().uid] ??= { uid: me().uid })
        if (rec[which]) throw new Error('You already finished this Skill Check.')
        rec[which] = { at: Date.now(), answers: { ...answers } }
        applyEvent(playerOf(classId, me().uid), { t: 'check', which }, MANIFEST, { now: Date.now(), trusted: true })
        save()
        return structuredClone(rec)
      },
      async all(classId) {
        return structuredClone(Object.values(db.diag?.[classId] ?? {}))
      },
      async reset(classId, uid, which) {
        delete db.diag?.[classId]?.[uid]?.[which]
        save()
      },
    },
    feedback: {
      async save(classId, lessonId, fb) {
        const p = playerOf(classId, me().uid)
        saveFeedback(p, lessonId, fb, MANIFEST, Date.now())
        const outs = 'key' in fb ? [] : [applyEvent(p, { t: 'rate', lesson: lessonId }, MANIFEST, { now: Date.now(), trusted: true })]
        save()
        return mergeOuts(p, outs)
      },
      async all(classId) {
        return structuredClone(
          Object.values(db.players[classId] ?? {}).map((p) => ({
            uid: p.uid,
            fb: p.fb ?? {},
            first: Object.fromEntries(Object.entries(p.quizFirst).flatMap(([k, q]) => (q.a ? [[k, q.a]] : []))),
          })),
        )
      },
      async reportBug(bug) {
        const u = me()
        db.bugs = addBug(db.bugs ?? { items: [] }, { ...bug, uid: u.uid, name: u.name, role: u.role ?? 'student' }, Date.now(), id())
        save()
      },
      async bugs() {
        return structuredClone(db.bugs?.items ?? []).reverse()
      },
      async setBug(bugId, action) {
        const items = db.bugs?.items ?? []
        db.bugs = { items: action === 'delete' ? items.filter((b) => b.id !== bugId) : items.map((b) => (b.id === bugId ? { ...b, fixed: action === 'fixed' ? Date.now() : 0 } : b)) }
        save()
        return structuredClone(db.bugs.items).reverse()
      },
    },
    async setSimple(classId, uid, on) {
      const m = db.members[classId]?.[uid]
      if (!m) return
      if (on) m.simple = true
      else delete m.simple
      save()
    },
    pitch: {
      watchRounds(classId, cb) {
        return watch(() => {
          const teacher = db.classes[classId]?.teacherId === currentUid
          return Object.values(db.rounds?.[classId] ?? {})
            .sort((a, b) => a.openedAt - b.openedAt)
            .map((r) => (!teacher && r.status === 'open' && r.hide ? { ...r, totals: {}, backers: {}, shark: {} } : r))
        }, cb)
      },
      async mine(classId) {
        const who = db.classes[classId]?.teacherId === currentUid ? 'shark' : me().uid
        const out: Record<string, Record<string, number>> = {}
        for (const [rid, by] of Object.entries(db.invest?.[classId] ?? {})) if (by[who]) out[rid] = by[who]
        return structuredClone(out)
      },
      async open(classId, opts) {
        const all = ((db.rounds ??= {})[classId] ??= {})
        if (Object.values(all).some((r) => r.status === 'open')) throw new Error('Close the open round first.')
        const r: FundingRound = {
          id: id(),
          name: (opts.name ?? '').trim().slice(0, 40) || 'Pitch Day',
          status: 'open',
          budget: opts.budget || 1000,
          sharkBudget: opts.sharkBudget ?? 5000,
          goal: opts.goal ?? 2000,
          hide: opts.hide !== false,
          openedAt: Date.now(),
          closedAt: 0,
          totals: {},
          backers: {},
          shark: {},
        }
        all[r.id] = r
        save()
        return structuredClone(r)
      },
      async invest(classId, roundId, alloc) {
        const r = db.rounds?.[classId]?.[roundId]
        if (!r || r.status !== 'open') throw new Error('That funding round is not open.')
        const u = me()
        const teacher = db.classes[classId].teacherId === u.uid
        const clean: Record<string, number> = {}
        let sum = 0
        for (const [coid, v] of Object.entries(alloc)) {
          const amt = Math.round(Number(v))
          if (!(amt > 0)) continue
          const co = db.companies[classId][coid]
          if (!co) throw new Error('That company is not in this class.')
          if (!teacher && co.memberIds.includes(u.uid)) throw new Error('You cannot invest in your own company.')
          if (amt % 10) throw new Error('Invest in steps of $10.')
          clean[coid] = amt
          sum += amt
        }
        const budget = teacher ? r.sharkBudget : r.budget
        if (sum > budget) throw new Error(`That is $${sum - budget} more than you have to invest.`)
        const who = teacher ? 'shark' : u.uid
        const by = (((db.invest ??= {})[classId] ??= {})[roundId] ??= {})
        by[who] = clean
        retotal(r, by)
        save()
        return { alloc: clean, left: budget - sum }
      },
      async close(classId, roundId) {
        const r = db.rounds?.[classId]?.[roundId]
        if (!r || r.status !== 'open') throw new Error('That funding round is not open.')
        const by = db.invest?.[classId]?.[roundId] ?? {}
        retotal(r, by)
        const companies = Object.values(db.companies[classId] ?? {})
        const top = Math.max(0, ...companies.map((c) => r.totals[c.id] ?? 0))
        const sharkTop = Math.max(0, ...companies.map((c) => r.shark[c.id] ?? 0))
        const gift = (uid: string, badge: string) =>
          applyEvent(playerOf(classId, uid), { t: 'gift', badge }, MANIFEST, { now: Date.now(), trusted: true })
        r.results = {}
        const winners = new Set<string>()
        for (const c of companies) {
          const raised = r.totals[c.id] ?? 0
          const tags: string[] = []
          let xp = 0
          if (r.goal > 0 && raised >= r.goal) (tags.push('funded'), (xp += 100))
          if (top > 0 && raised === top) (tags.push('top'), (xp += 150), winners.add(c.id))
          if (sharkTop > 0 && (r.shark[c.id] ?? 0) === sharkTop) (tags.push('shark'), (xp += 50))
          r.results[c.id] = { raised, backers: r.backers[c.id] ?? 0, shark: r.shark[c.id] ?? 0, xp, tags }
          if (xp > 0) c.bonus = [...(c.bonus ?? []).filter((x) => x.id !== r.id), { id: r.id, label: r.name, xp }]
          if (tags.includes('funded')) c.memberIds.forEach((u) => gift(u, 'funded'))
          if (tags.includes('shark')) c.memberIds.forEach((u) => gift(u, 'shark'))
        }
        for (const [uid, a] of Object.entries(by)) if (uid !== 'shark' && Object.entries(a).some(([coid, v]) => v > 0 && winners.has(coid))) gift(uid, 'investor')
        r.status = 'closed'
        r.closedAt = Date.now()
        save()
        return structuredClone(r)
      },
    },
    async savePlan(classId, companyId, lessonId, plan) {
      const c = db.companies[classId][companyId]
      c.plans = { ...(c.plans ?? {}), [lessonId]: plan }
      save()
    },

    watchSubmissions(classId, companyId, cb) {
      return watch(
        () =>
          Object.values(db.submissions[classId] ?? {})
            .filter((s) => !companyId || s.companyId === companyId)
            .sort((a, b) => b.submittedAt - a.submittedAt),
        cb,
      )
    },
    async submit(classId, company, sub) {
      await tick()
      const u = me()
      const s: Submission = {
        id: id(),
        classId,
        companyId: company.id,
        companyName: company.name,
        ...sub,
        status: 'pending',
        feedback: '',
        bonusApproved: false,
        submittedBy: u.uid,
        submittedByName: u.name,
        submittedAt: Date.now(),
        reviewedAt: null,
      }
      db.submissions[classId][s.id] = s
      save()
    },
    async review(classId, submissionId, review) {
      const sub = db.submissions[classId][submissionId]
      Object.assign(sub, review, { reviewedAt: Date.now() })
      if (review.status === 'approved') {
        // Personal XP for shipping is paid on the teacher's approval.
        const co = db.companies[classId][sub.companyId]
        const who = getLesson(sub.lessonId)?.individual ? [sub.submittedBy] : (co?.memberIds ?? [sub.submittedBy])
        for (const uid of who)
          applyEvent(playerOf(classId, uid), { t: 'ship', lesson: sub.lessonId, bonus: review.bonusApproved }, MANIFEST, {
            now: Date.now(),
            trusted: true,
            team: (co?.memberIds.length ?? 1) > 1,
          })
      }
      save()
    },

    watchApprovals(classId, cb) {
      return watch(() => {
        const out: Record<string, Approval> = {}
        const all = Object.values(db.submissions[classId] ?? {}).sort((a, b) => a.submittedAt - b.submittedAt)
        for (const sub of all) {
          if (sub.status !== 'approved') continue
          const solo = !!getLesson(sub.lessonId)?.individual
          const aid = approvalId(sub.companyId, sub.lessonId, solo ? sub.submittedBy : undefined)
          out[aid] = {
            id: aid,
            companyId: sub.companyId,
            lessonId: sub.lessonId,
            ...(solo ? { uid: sub.submittedBy } : {}),
            bonus: sub.bonusApproved || !!out[aid]?.bonus,
            at: sub.reviewedAt ?? sub.submittedAt,
          }
        }
        return Object.values(out)
      }, cb)
    },

    // Pretend Google Classroom so the screens can be tried in the demo.
    classroom: {
      async listCourses() {
        await tick()
        return [
          { id: 'gc-1', name: 'Digital Literacy & CS', section: 'Period 3' },
          { id: 'gc-2', name: 'Digital Literacy & CS', section: 'Period 5' },
        ]
      },
      async importCourse(courseId, classId) {
        await tick()
        const name = courseId === 'gc-2' ? 'Digital Literacy & CS · Period 5' : 'Digital Literacy & CS · Period 3'
        const c = classId ? db.classes[classId] : await backend.createClass(name)
        db.classes[c.id].classroom ??= { courseId, courseName: name, coursework: {} }
        // Demo roster: the class's existing students "come from" Classroom; new courses get two pretend students.
        let added = 0
        if (!classId) {
          for (const [uid, nm] of [['gc-s1', 'Riley T.'], ['gc-s2', 'Jamie L.']]) {
            db.users[uid] ??= { uid, name: nm, role: 'student', classIds: [] }
            if (!db.users[uid].classIds.includes(c.id)) db.users[uid].classIds.push(c.id)
            db.members[c.id][uid] = { uid, name: nm, companyId: null, joinedAt: Date.now() }
            added++
          }
        }
        db.classes[c.id].classroom!.lastRosterSync = Date.now()
        save()
        return { classId: c.id, added, total: Object.keys(db.members[c.id]).length }
      },
      async syncRoster(classId) {
        await tick()
        db.classes[classId].classroom!.lastRosterSync = Date.now()
        save()
        return { added: 0, total: Object.keys(db.members[classId]).length }
      },
      async createAssignments(classId, items, publish) {
        await tick()
        const link = db.classes[classId].classroom!
        const out = items.map((it) => {
          if (link.coursework[it.lessonId]) return { lessonId: it.lessonId, ok: true, error: 'Already created' }
          link.coursework[it.lessonId] = { id: id(), link: 'https://classroom.google.com/', points: it.points, due: it.due ?? '', state: publish ? 'PUBLISHED' : 'DRAFT', postedAt: Date.now() }
          const c = db.classes[classId]
          ;(c.assignments ??= {})[it.lessonId] = { due: it.due ?? '', at: Date.now() }
          return { lessonId: it.lessonId, ok: true }
        })
        save()
        return out
      },
      async pushGrades(classId, grades) {
        await tick()
        const link = db.classes[classId].classroom!
        const known = grades.filter((g) => link.coursework[g.lessonId])
        link.lastGradeSync = Date.now()
        save()
        return { updated: known.length, unchanged: 0, skipped: grades.length - known.length, errors: [] }
      },
      async setDue(classId, dues) {
        await backend.assign(classId, Object.entries(dues).map(([lessonId, due]) => ({ lessonId, due })))
        return { errors: [] }
      },
      async check(classId) {
        await tick()
        return { checked: Object.keys(db.classes[classId].classroom?.coursework ?? {}).length, gone: [] }
      },
      // Pretend turn-in status, worked out from each student's AppVenture progress.
      async tracking(classId) {
        await tick()
        const c = db.classes[classId]
        const today = todayYmd()
        const students: Record<string, Record<string, { state: 'graded' | 'done' | 'late' | 'missing' | 'assigned'; grade: number | null; link: string }>> = {}
        for (const m of Object.values(db.members[classId] ?? {})) {
          const co = m.companyId ? db.companies[classId][m.companyId] : null
          students[m.uid] = {}
          for (const [lessonId, cw] of Object.entries(c.classroom?.coursework ?? {})) {
            const approved = !!co && Object.values(db.submissions[classId] ?? {}).some((s) => s.companyId === co.id && s.lessonId === lessonId && s.status === 'approved')
            const due = cw.due || c.assignments?.[lessonId]?.due || ''
            students[m.uid][lessonId] = {
              state: approved ? 'done' : due && due < today ? 'missing' : 'assigned',
              grade: null,
              link: 'https://classroom.google.com/',
            }
          }
        }
        return { at: Date.now(), students }
      },
    },

    listUsers() {
      return Object.values(db.users)
    },
    switchUser(uid) {
      currentUid = uid
      if (memory) return emit()
      try {
        if (uid) localStorage.setItem(SESSION_KEY, uid)
        else localStorage.removeItem(SESSION_KEY)
      } catch {
        /* ignore */
      }
      emit()
    },
    createUser(name, role) {
      const u: UserProfile = { uid: id(), name, role, classIds: [] }
      db.users[u.uid] = u
      save()
      return u.uid
    },
    reset() {
      db = seed()
      save()
      backend.switchUser(null)
    },
  }
  return backend
}

function safeGet(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- seed data

function seed(): DB {
  const day = 86_400_000
  const now = Date.now()
  const db: DB = { version: VERSION, users: {}, classes: {}, members: {}, companies: {}, submissions: {}, players: { 'demo-class': {} }, help: {}, idle: {}, rounds: {}, invest: {} }
  const teacher: UserProfile = { uid: 'demo-teacher', name: 'Demo Teacher', role: 'teacher', classIds: ['demo-class'] }
  db.users[teacher.uid] = teacher
  db.classes['demo-class'] = {
    id: 'demo-class',
    name: 'Period 3 · App Development',
    teacherId: teacher.uid,
    teacherName: teacher.name,
    joinCode: 'DEMO42',
    createdAt: now - 30 * day,
    settings: { ...DEFAULT_SETTINGS },
  }
  db.members['demo-class'] = {}
  db.companies['demo-class'] = {}
  db.submissions['demo-class'] = {}

  const student = (uid: string, name: string, companyId: string | null) => {
    db.users[uid] = { uid, name, role: 'student', classIds: ['demo-class'] }
    db.members['demo-class'][uid] = { uid, name, companyId, joinedAt: now - 29 * day }
  }

  type Seed = {
    id: string
    name: string
    tagline: string
    logo: Company['logo']
    people: [string, string][]
    choices: Record<string, string>
    done: string[]
    pending?: string
    returned?: string
    quizOnly?: string[]
    plan?: { lessonId: string; plan: Company['plans'] extends Record<string, infer P> | undefined ? P : never }
  }
  const seeds: Seed[] = [
    {
      id: 'co-pirates',
      name: 'Pixel Pirates',
      tagline: 'Games worth the plunder',
      logo: { shape: 'shield', bg: '#1d3557', fg: '#ffffff', ring: '#e63946', icon: '🏴‍☠️', initials: 'PP', pattern: 'stripes' },
      people: [['s-ava', 'Ava'], ['s-liam', 'Liam']],
      choices: { mini: 'mini-quiz', path: 'games-sprites' },
      done: ['core-hello', 'core-events', 'side-design', 'core-variables', 'core-conditionals', 'mini-quiz', 'core-loops', 'core-lists', 'core-procedures', 'games-sprites'],
      quizOnly: ['games-motion'],
    },
    {
      id: 'co-snap',
      name: 'Snap Studio',
      tagline: 'Every moment, remixed',
      logo: { shape: 'circle', bg: '#7b2cbf', fg: '#ffffff', ring: '#ffd166', icon: '📸', initials: 'SS', pattern: 'dots' },
      people: [['s-mia', 'Mia'], ['s-noah', 'Noah']],
      choices: { mini: 'mini-sound', path: 'media-camera' },
      done: ['core-hello', 'core-events', 'core-variables', 'core-conditionals', 'side-debug', 'mini-sound', 'core-loops', 'core-lists', 'core-procedures'],
      pending: 'media-camera',
    },
    {
      id: 'co-byte',
      name: 'ByteSize Tools',
      tagline: 'Small apps, big help',
      logo: { shape: 'hex', bg: '#06d6a0', fg: '#073b4c', ring: '#073b4c', icon: '🛠️', initials: 'BT', pattern: 'none' },
      people: [['s-zoe', 'Zoe'], ['s-eli', 'Eli']],
      choices: { mini: 'mini-convert' },
      done: ['core-hello', 'core-events', 'core-variables', 'core-conditionals', 'mini-convert'],
      returned: 'core-loops',
    },
    {
      id: 'co-llama',
      name: 'Neon Llama',
      tagline: 'Glow up your phone',
      logo: { shape: 'star', bg: '#ff006e', fg: '#ffffff', ring: '#3a86ff', icon: '🦙', initials: 'NL', pattern: 'split' },
      people: [['s-sam', 'Sam'], ['s-jordan', 'Jordan'], ['s-kai', 'Kai']],
      choices: {},
      done: ['core-hello', 'core-events'],
      pending: 'core-variables',
    },
    {
      id: 'co-orbit',
      name: 'Orbit Apps',
      tagline: 'Tools that keep you on track',
      logo: { shape: 'diamond', bg: '#073b4c', fg: '#ffffff', ring: '#11b39e', icon: '🛸', initials: 'OA', pattern: 'dots' },
      people: [['s-maya', 'Maya'], ['s-leo', 'Leo']],
      choices: { mini: 'mini-convert', path: 'tools-forms' },
      done: ['core-hello', 'core-events', 'core-variables', 'core-conditionals', 'mini-convert', 'core-loops', 'core-lists', 'core-procedures', 'tools-forms', 'tools-tinydb', 'tools-sensors'],
      plan: {
        lessonId: 'tools-capstone',
        plan: {
          idea: 'Practice Log for the school band',
          pitch: 'Our app lets band students log practice minutes so that the director can see who needs help.',
          must: ['Add today\'s minutes with a date', 'See a list of past practice', 'Weekly total'],
          nice: ['A goal for the week', 'A metronome sound'],
          roles: { 's-maya': 'Builds the TinyDB saving and the list', 's-leo': 'Builds the weekly total and designs the screen' },
          approved: false,
          feedback: '',
          updatedAt: Date.now() - 3 * 3_600_000,
        },
      },
    },
  ]

  const fakeReport = (lessonId: string, pass = true): Submission['aia'] => {
    const lesson = getLesson(lessonId)
    return {
      fileName: `${lessonId}.aia`,
      projectName: lesson?.project.name.replace(/\W/g, '') ?? 'MyApp',
      screens: ['Screen1'],
      components: { Form: 1, Button: 2, Label: 1 },
      blocks: { component_event: 2 },
      events: ['Button.Click'],
      methods: [],
      screenProps: { AppName: 'MyApp' },
      totalBlocks: 18,
      checks: (lesson?.checks ?? []).map((c, i) => ({ label: c.label, passed: pass || i > 0 })),
    }
  }

  let t = now - 25 * day
  for (const s of seeds) {
    s.people.forEach(([uid, name]) => student(uid, name, s.id))
    const company: Company = {
      id: s.id,
      classId: 'demo-class',
      name: s.name,
      tagline: s.tagline,
      logo: s.logo,
      memberIds: s.people.map((p) => p[0]),
      memberNames: Object.fromEntries(s.people),
      inviteCode: makeCode(5),
      choices: s.choices,
      quizzes: {},
      createdAt: t,
    }
    db.companies['demo-class'][s.id] = company
    const [firstUid, firstName] = s.people[0]
    const addSub = (lessonId: string, status: Submission['status'], at: number, extra: Partial<Submission> = {}) => {
      const sid = `${s.id}-${lessonId}-${status}`
      db.submissions['demo-class'][sid] = {
        id: sid,
        classId: 'demo-class',
        companyId: s.id,
        companyName: s.name,
        lessonId,
        link: '',
        notes: status === 'pending' ? 'We added an extra feature! Check out the second button.' : '',
        claimsBonus: status === 'pending',
        aia: fakeReport(lessonId, status !== 'returned'),
        status,
        feedback: status === 'approved' ? 'Nice work! 🎉' : '',
        bonusApproved: false,
        submittedBy: firstUid,
        submittedByName: firstName,
        submittedAt: at,
        reviewedAt: status === 'pending' ? null : at + day / 4,
        ...extra,
      }
    }
    // Every member takes each quiz. `onlyFirst` leaves the partner(s) still to do it.
    const quiz = (lessonId: string, at: number, onlyFirst = false) => {
      const total = getLesson(lessonId)?.quiz.length ?? 4
      company.quizzes[lessonId] = {}
      s.people.forEach(([uid, name], i) => {
        if (onlyFirst && i > 0) return
        company.quizzes[lessonId][uid] = { score: Math.max(3, total - ((lessonId.length + i) % 2)), total, by: uid, byName: name, at: at + i * 3_600_000 }
      })
    }
    s.done.forEach((lessonId, i) => {
      const at = t + i * 1.6 * day
      quiz(lessonId, at)
      addSub(lessonId, 'approved', at + day / 3, { bonusApproved: i % 3 === 0 })
      // Each member's personal XP for the same work.
      const L = MANIFEST.lessons[lessonId]
      s.people.forEach(([uid], k) => {
        const p = (db.players['demo-class'][uid] ??= newPlayer(uid))
        const ctx = { now: at, passPercent: 70, team: s.people.length > 1, trusted: true }
        applyEvent(p, { t: 'start', lesson: lessonId }, MANIFEST, ctx)
        for (let st = 0; st < L.steps; st++) applyEvent(p, { t: 'step', lesson: lessonId, i: st }, MANIFEST, ctx)
        // Some first tries miss one question, so not everyone has every quiz badge.
        const answers = L.quiz.map((a, q) => ((i + k) % 3 === 0 && q === 0 ? (a + 1) % 4 : a))
        applyEvent(p, { t: 'quiz', lesson: lessonId, answers }, MANIFEST, ctx)
        applyEvent(p, { t: 'ship', lesson: lessonId, bonus: i % 3 === 0 }, MANIFEST, ctx)
      })
    })
    s.quizOnly?.forEach((l) => quiz(l, now - day, true))
    if (s.pending) {
      quiz(s.pending, now - day)
      addSub(s.pending, 'pending', now - day / 6)
    }
    if (s.plan) company.plans = { [s.plan.lessonId]: s.plan.plan }
    if (s.returned) {
      quiz(s.returned, now - 2 * day)
      addSub(s.returned, 'returned', now - 2 * day, {
        feedback: 'Your countdown never stops at 0. Add an if block that sets Clock1.TimerEnabled to false when the count reaches 0, then resubmit!',
      })
    }
    t += day / 2
  }
  student('s-riley', 'Riley', null)
  db.help['demo-class'] = {
    's-eli': {
      uid: 's-eli',
      name: 'Eli',
      companyId: 'co-byte',
      at: now - 3 * 60_000,
      where: 'Loops & Timers · Step 3: The timer loop',
      note: 'Our countdown goes below zero',
      avatar: db.players['demo-class']['s-eli']?.avatar ?? {},
    },
  }
  db.idle['demo-class'] = { 's-jordan': now }
  // Markets, pitch cards, and a few assigned lessons, so the new screens have something to show.
  const extra: Record<string, { markets: string[]; pitch: NonNullable<Company['pitch']> }> = {
    'co-pirates': { markets: ['gamers', 'students'], pitch: { product: 'Coin Chase', oneLiner: 'A 60-second coin race you can play between classes.', problem: 'Short breaks are boring and most games take too long.', ask: 'We will add 3 new levels and a best-score board.', link: '' } },
    'co-snap': { markets: ['creators'], pitch: { product: 'Sticker Cam', oneLiner: 'Take a photo and draw on it in seconds.', problem: 'Photo apps have too many buttons for quick edits.', ask: 'We will add stamps and a save button.', link: '' } },
    'co-byte': { markets: ['families'], pitch: { product: '', oneLiner: '', problem: '', ask: '', link: '' } },
  }
  for (const [coid, x] of Object.entries(extra)) {
    const c = db.companies['demo-class'][coid]
    if (!c) continue
    c.markets = x.markets
    c.market = x.markets[0]
    if (x.pitch.product) c.pitch = x.pitch
  }
  // Due dates always land on a class day.
  const iso = (d: number) => nextClassDay(addDays(todayYmd(), d))
  db.classes['demo-class'].assignments = {
    'core-hello': { due: iso(-20), at: now - 28 * day },
    'core-events': { due: iso(-14), at: now - 28 * day },
    'core-variables': { due: iso(-6), at: now - 20 * day },
    'core-conditionals': { due: iso(2), at: now - 10 * day },
    'core-loops': { due: iso(9), at: now - 3 * day },
  }
  // Lesson feedback, so the Feedback tab has something to show.
  const fb = (uid: string, lesson: string, f: NonNullable<Player['fb']>[string]) => {
    const p = (db.players['demo-class'][uid] ??= newPlayer(uid))
    ;(p.fb ??= {})[lesson] = f
  }
  fb('s-ava', 'core-loops', { rating: 4, hardest: 'step:2', change: 'Show the finished countdown first', ratedAt: now - 5 * day })
  fb('s-liam', 'core-loops', { rating: 3, hardest: 'step:2', change: '', ratedAt: now - 5 * day, flags: { 'step:2': { reason: 'unclear', note: 'Which blank is the number?', at: now - 6 * day } } })
  fb('s-mia', 'core-loops', { rating: 5, hardest: '', change: '', ratedAt: now - 4 * day, flags: { 'step:2': { reason: 'hard', note: '', at: now - 5 * day } } })
  fb('s-eli', 'core-loops', { help: { 'step:2': 2 }, flags: { 'step:2': { reason: 'broken', note: 'It keeps counting below zero', at: now - day } } })
  fb('s-zoe', 'core-lists', { flags: { 'quiz:1': { reason: 'unclear', note: '', at: now - day } } })
  // 🧪 Skill Check: everyone took the pre check, most took the post check.
  db.diag = { 'demo-class': {} }
  db.classes['demo-class'].settings.diag = { pre: false, post: true }
  let r = 7
  const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646
  const hard = new Set(['6-8.CT.b.5', '6-8.CT.d.2'])
  Object.keys(db.members['demo-class']).forEach((uid, n) => {
    const take = (chance: number): DiagRecord['pre'] => ({
      at: now - 2 * day,
      answers: Object.fromEntries(
        DIAGNOSTIC.map((q) => {
          const ok = rnd() < chance - (hard.has(q.standard) ? 0.4 : 0)
          return [q.id, ok ? q.answer : rnd() < 0.3 ? -1 : (q.answer + 1 + Math.floor(rnd() * 2)) % q.choices.length]
        }),
      ),
    })
    const skill = 0.3 + rnd() * 0.3
    const rec: DiagRecord = { uid, pre: take(skill) }
    if (n % 4 !== 3 && uid !== 's-ava') rec.post = take(skill + 0.3)
    db.diag!['demo-class'][uid] = rec
  })
  return db
}
