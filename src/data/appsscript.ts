import type { Approval, ClassRoom, Company, Member, Submission, UserProfile } from '../types'
import type { Backend, Unsub } from './backend'
import { getLesson } from '../curriculum'

/** Backend that talks to apps-script/Code.gs through google.script.run.
 *  Data lives in a Google Sheet in the teacher's school Drive. */

interface GoogleScriptRun {
  withSuccessHandler(fn: (v: string) => void): GoogleScriptRun
  withFailureHandler(fn: (e: Error) => void): GoogleScriptRun
  api(method: string, argsJson: string): void
}
declare global {
  interface Window {
    google?: {
      script: {
        run: GoogleScriptRun
        url?: { getLocation(cb: (loc: { hash: string }) => void): void }
      }
    }
  }
}

// Classroom assignment links point at …/exec#/class/<id>/lesson/<id>. The app runs inside
// Google's frame, so read the outer page's hash once and jump there.
try {
  window.google?.script.url?.getLocation((loc) => {
    if (loc.hash && loc.hash.startsWith('/') && !window.location.hash.slice(1).startsWith('/class')) window.location.hash = loc.hash
  })
} catch {
  /* not inside Apps Script */
}

const POLL_MS = 20_000 // class data
const SLOW_POLL_MS = 120_000 // my account and class list change rarely

/** Messages that mean "Google is busy, try again", not "you did something wrong". */
const BUSY_RE =
  /BUSY:|simultaneous invocations|invoked too many times|Lock timeout|could not obtain lock|server error occurred|Service (error|unavailable)|Timed out|NetworkError|HTTP 0|try again later/i
const MAX_TRIES = 6 // the first try plus up to 5 retries

export const isBusy = (e: unknown) => BUSY_RE.test(String((e as Error)?.message ?? e))

function callOnce<T>(method: string, argsJson: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = window.google?.script.run
    if (!run) return reject(new Error('AppVenture must be opened from its Google Apps Script link.'))
    run
      .withSuccessHandler((v) => resolve((v ? JSON.parse(v) : undefined) as T))
      .withFailureHandler((e) => {
        const msg = String(e?.message ?? e).replace(/^(Exception|Error):\s*/, '')
        reject(
          new Error(
            /^Unknown action/.test(msg)
              ? 'This needs the newer server file. Paste the latest apps-script/Code.gs into your script, then Deploy → Manage deployments → Edit → New version (see DEPLOY.md).'
              : msg,
          ),
        )
      })
      .api(method, argsJson)
  })
}

// ---- "Busy… saving your work" note (shown only while a request is being retried)
let busyNote: HTMLElement | null = null
function showBusy(on: boolean) {
  if (on && !busyNote) {
    busyNote = document.createElement('div')
    busyNote.className = 'busy-note'
    busyNote.setAttribute('role', 'status')
    busyNote.textContent = '⏳ Busy… saving your work'
    document.body.appendChild(busyNote)
  } else if (!on && busyNote) {
    busyNote.remove()
    busyNote = null
  }
}

// ---- one request at a time per browser; identical waiting requests share one call
let chain: Promise<unknown> = Promise.resolve()
const waiting = new Map<string, Promise<unknown>>()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function withRetries<T>(method: string, argsJson: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const out = await callOnce<T>(method, argsJson)
      showBusy(false)
      return out
    } catch (e) {
      if (!isBusy(e) || attempt >= MAX_TRIES) {
        showBusy(false)
        throw isBusy(e) ? new Error('The app is very busy right now. Your work so far is safe. Wait a moment and try again.') : e
      }
      showBusy(true)
      // Growing, randomised waits so a whole class doesn't retry at the same instant.
      await sleep(Math.min(8000, 400 * 2 ** attempt) * (0.6 + Math.random() * 0.8))
    }
  }
}

function call<T>(method: string, ...args: unknown[]): Promise<T> {
  const argsJson = JSON.stringify(args)
  const key = method + argsJson
  const same = waiting.get(key)
  if (same) return same as Promise<T>
  const p = chain.then(() => withRetries<T>(method, argsJson))
  chain = p.catch(() => undefined)
  waiting.set(key, p)
  const done = () => {
    if (waiting.get(key) === p) waiting.delete(key)
  }
  p.then(done, done)
  return p
}

// ---- reads asked for in the same moment travel together in one trip
const READS = new Set(['me', 'myClasses', 'snapshot', 'player', 'desk', 'myInvest', 'diagMine', 'diagAll', 'feedbackAll', 'bugList'])
let pendingReads: { method: string; args: unknown[]; resolve: (v: unknown) => void; reject: (e: unknown) => void }[] = []
function read<T>(method: string, ...args: unknown[]): Promise<T> {
  if (!READS.has(method)) return call<T>(method, ...args)
  return new Promise<T>((resolve, reject) => {
    pendingReads.push({ method, args, resolve: resolve as (v: unknown) => void, reject })
    if (pendingReads.length === 1) setTimeout(flushReads, 15)
  })
}
function flushReads() {
  const batch = pendingReads.splice(0, 12)
  if (pendingReads.length) setTimeout(flushReads, 0)
  if (batch.length === 1) {
    const b = batch[0]
    call(b.method, ...b.args).then(b.resolve, b.reject)
    return
  }
  call<({ ok?: unknown; err?: string })[]>('batch', batch.map((b) => [b.method, b.args])).then(
    (answers) => batch.forEach((b, i) => ('err' in answers[i] ? b.reject(new Error(answers[i].err)) : b.resolve(answers[i].ok))),
    // An older server has no "batch": fall back to one call each.
    () => batch.forEach((b) => call(b.method, ...b.args).then(b.resolve, b.reject)),
  )
}

/** Data the server put in the page itself, so the first screen needs no request at all. */
interface Boot {
  at: number
  error?: string
  me?: unknown
  classes?: unknown
  cid?: string
  snapshot?: unknown
  player?: unknown
}
const BOOT: Boot | null = (() => {
  const b = (window as unknown as { __BOOT?: Boot }).__BOOT
  return b && !b.error && b.me ? b : null
})()

const requestId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36)

import type { ArcadeFinish, GameResult, Player, PlayerCard } from '../game/types'
import type { FundingRound, HelpRequest } from '../types'

interface Snapshot {
  players?: PlayerCard[]
  cls: ClassRoom | null
  members: Member[]
  companies: Company[]
  submissions: Submission[]
  approvals: Approval[]
  rounds?: FundingRound[]
}

/** Tells the page when the server cannot be reached ("appventure-online" event, detail = true/false). */
let isOnline = true
function online(ok: boolean) {
  if (ok === isOnline) return
  isOnline = ok
  window.dispatchEvent(new CustomEvent('appventure-online', { detail: ok }))
}

/** A polled value shared by every subscriber. */
class Polled<T> {
  private value: T | undefined
  private last = ''
  private subs = new Set<(v: T) => void>()
  private timer: ReturnType<typeof setInterval> | null = null
  private inflight: Promise<void> | null = null
  private load: () => Promise<T>
  private every: number
  constructor(load: () => Promise<T>, every = POLL_MS) {
    this.load = load
    this.every = every
  }

  get current(): T | undefined {
    return this.value
  }

  /** Put in a value we already know is the newest (for example, the answer to a save). */
  set(v: T) {
    this.last = JSON.stringify(v)
    this.value = v
    this.subs.forEach((cb) => cb(v))
  }

  /** Start with a value that came with the page; the first check waits for the normal interval. */
  seed(v: T) {
    this.last = JSON.stringify(v)
    this.value = v
    this.seeded = true
    return this
  }
  private seeded = false

  subscribe(cb: (v: T) => void): Unsub {
    this.subs.add(cb)
    if (this.value !== undefined) queueMicrotask(() => cb(this.value as T))
    if (!this.timer) {
      if (this.seeded) this.seeded = false
      else void this.refresh()
      this.timer = setInterval(() => {
        if (document.visibilityState === 'visible') void this.refresh()
      }, this.every)
      // Coming back to the tab: check right away instead of waiting for the next turn.
      document.addEventListener('visibilitychange', this.onShow)
    }
    return () => {
      this.subs.delete(cb)
      if (this.subs.size === 0 && this.timer) {
        clearInterval(this.timer)
        this.timer = null
        document.removeEventListener('visibilitychange', this.onShow)
      }
    }
  }

  private onShow = () => {
    if (document.visibilityState === 'visible') void this.refresh()
  }

  refresh(): Promise<void> {
    if (this.inflight) return this.inflight
    this.inflight = this.load()
      .then((v) => {
        const s = JSON.stringify(v)
        if (s !== this.last) {
          this.last = s
          this.value = v
          this.subs.forEach((cb) => cb(v))
        }
      })
      .then(
        () => online(true),
        (e) => {
          console.error(e)
          online(false)
        },
      )
      .finally(() => {
        this.inflight = null
      })
    return this.inflight
  }
}

type Me = UserProfile & { canTeach: boolean }

export function createAppsScriptBackend(): Backend {
  const meStore: Polled<Me | null> = new Polled<Me | null>(
    () =>
      read<Me>('me').catch((e) => {
        authError = e instanceof Error ? e.message : String(e)
        // Too busy to load the page: say so kindly and try again by itself in a few seconds.
        if (/very busy/.test(authError)) setTimeout(() => void meStore.refresh(), 4000 + Math.random() * 4000)
        return null
      }),
    SLOW_POLL_MS,
  )
  const classesStore = new Polled<ClassRoom[]>(() => read<ClassRoom[]>('myClasses'), SLOW_POLL_MS)
  const snapshots = new Map<string, Polled<Snapshot>>()
  let authError = ''

  const players = new Map<string, Polled<Player>>()
  const playerOf = (cid: string) => {
    let s = players.get(cid)
    if (!s) {
      s = new Polled<Player>(() => read<Player>('player', cid), 60_000)
      players.set(cid, s)
    }
    return s
  }
  /** A game action: the answer carries the newest player record, so no extra reads are needed. */
  const play = async (cid: string, method: string, ...args: unknown[]): Promise<GameResult> => {
    const r = await call<GameResult>(method, cid, ...args)
    if (r?.player) playerOf(cid).set(r.player)
    return r
  }
  const snap = (cid: string) => {
    let s = snapshots.get(cid)
    if (!s) {
      s = new Polled<Snapshot>(() => read<Snapshot>('snapshot', cid))
      snapshots.set(cid, s)
    }
    return s
  }
  const watchSnap = <T,>(cid: string, pick: (s: Snapshot) => T, cb: (v: T) => void) => {
    let last = ''
    return snap(cid).subscribe((s) => {
      const v = pick(s)
      const str = JSON.stringify(v)
      if (str !== last) {
        last = str
        cb(v)
      }
    })
  }
  if (BOOT) {
    meStore.seed(BOOT.me as Me)
    classesStore.seed(BOOT.classes as ClassRoom[])
    if (BOOT.cid && BOOT.snapshot) snap(BOOT.cid).seed(BOOT.snapshot as Snapshot)
    if (BOOT.cid && BOOT.player) playerOf(BOOT.cid).seed(BOOT.player as Player)
  }
  /** A write that changes only one class: refresh just that class. */
  const writeClass = async <T,>(cid: string, method: string, ...args: unknown[]): Promise<T> => {
    const out = await call<T>(method, cid, ...args)
    await snap(cid).refresh()
    return out
  }
  /** Run a write, then refresh everything that might have changed. */
  const write = async <T,>(method: string, ...args: unknown[]): Promise<T> => {
    const out = await call<T>(method, ...args)
    await Promise.all([meStore.refresh(), classesStore.refresh(), ...[...snapshots.values()].map((s) => s.refresh())])
    return out
  }

  return {
    mode: 'appsscript',
    onAuth(cb) {
      return meStore.subscribe((u) => {
        if (!u && authError) document.title = 'AppVenture: ' + authError
        cb(u)
      })
    },
    async signIn() {
      /* Google handles sign-in before the page loads. */
    },
    async signOut() {
      window.open('https://accounts.google.com/Logout', '_top')
    },
    setRole: (role) => write('setRole', role),
    setName: (name) => write('setName', name),

    createClass: (name) => write('createClass', name),
    joinClass: (code) => write('joinClass', code),
    updateClass: (cid, patch) => writeClass(cid, 'updateClass', patch),
    deleteClass: (cid) => write('deleteClass', cid),
    watchClass: (cid, cb) => watchSnap(cid, (s) => s.cls, cb),
    watchMyClasses: (cb) => classesStore.subscribe(cb),
    watchMembers: (cid, cb) => watchSnap(cid, (s) => [...(s.members ?? [])].sort((a, b) => a.name.localeCompare(b.name)), cb),
    removeMember: (cid, uid) => writeClass(cid, 'removeMember', uid),

    watchCompanies: (cid, cb) => watchSnap(cid, (s) => [...(s.companies ?? [])].sort((a, b) => a.createdAt - b.createdAt), cb),
    createCompany: (cid, data) => write('createCompany', cid, data),
    joinCompany: (cid, code) => write('joinCompany', cid, code),
    leaveCompany: (cid, coid, uid) => writeClass(cid, 'leaveCompany', coid, uid),
    updateCompany: (cid, coid, patch) => writeClass(cid, 'updateCompany', coid, patch),
    chooseBranch: (cid, coid, branchId, lessonId) => writeClass(cid, 'chooseBranch', coid, branchId, lessonId),
    recordQuiz: async (cid, coid, lessonId, uid, result) => {
      const r = await writeClass<GameResult | null>(cid, 'recordQuiz', coid, lessonId, uid, result)
      if (r?.player) playerOf(cid).set(r.player)
      return r
    },
    help: (() => {
      // One poll per class and role: the server answers a teacher with the whole desk, a student with their own request.
      type Answer = { mine?: HelpRequest | null; help?: HelpRequest[]; idle?: string[] }
      const stores = new Map<string, Polled<Answer>>()
      const desk = (cid: string, every: number) => {
        const k = cid + ':' + every
        let s = stores.get(k)
        if (!s) stores.set(k, (s = new Polled<Answer>(() => read<Answer>('desk', cid), every)))
        return s
      }
      const after = async (cid: string, p: Promise<unknown>) => {
        await p
        await Promise.all([...stores.entries()].filter(([k]) => k.startsWith(cid + ':')).map(([, s]) => s.refresh()))
      }
      return {
        watchMine: (cid, cb) => desk(cid, 30_000).subscribe((a) => cb(a.mine ?? null)),
        watchDesk: (cid, cb) => desk(cid, 10_000).subscribe((a) => cb({ help: a.help ?? [], idle: a.idle ?? [] })),
        ask: (cid, where, note) => after(cid, call('helpAsk', cid, where, note)),
        cancel: (cid) => after(cid, call('helpCancel', cid)),
        done: (cid, uid) => after(cid, call('helpDone', cid, uid)),
        idle: (cid, on) => call<void>('idle', cid, on).catch(() => undefined),
      }
    })(),
    game: {
      watchPlayer: (cid, cb) => playerOf(cid).subscribe(cb),
      watchPlayers: (cid, cb) => watchSnap(cid, (s) => s.players ?? [], cb),
      earn: (cid, events) => play(cid, 'earn', events),
      buy: (cid, item) => play(cid, 'buy', item),
      saveAvatar: (cid, avatar) => play(cid, 'saveAvatar', avatar),
      giveBadge: (cid, uid) => call('giveBadge', cid, uid),
      setGoal: (cid, item) => play(cid, 'setGoal', item),
      arcadeSync: async (cid) => {
        playerOf(cid).set(await call<Player>('arcadeSync', cid))
      },
      arcadeStart: async (cid, game) => {
        const r = await call<{ run: { runId: string; seconds: number; bank: number }; player: Player }>('arcadeStart', cid, game)
        playerOf(cid).set(r.player)
        return r.run
      },
      arcadeFinish: async (cid, runId, score) => {
        const r = await call<{ result: ArcadeFinish; player: Player }>('arcadeFinish', cid, runId, score)
        playerOf(cid).set(r.player)
        return r.result
      },
      arcadeClass: async (cid, action, minutes) => {
        await writeClass(cid, 'arcadeClass', action, minutes)
      },
    },
    setMarket: (cid, coid, market, slot) => writeClass(cid, 'setMarket', coid, market, slot),
    assign: async (cid, items) => {
      await writeClass(cid, 'assign', items)
    },
    unassign: (cid, lessonId) => writeClass(cid, 'unassign', lessonId),
    translate: (lang, texts) => call('translate', lang, texts),
    diag: {
      mine: (cid) => read('diagMine', cid),
      submit: (cid, which, answers) => call('diagSubmit', cid, which, answers),
      all: (cid) => read('diagAll', cid),
      reset: (cid, uid, which) => call('diagReset', cid, uid, which),
    },
    feedback: {
      save: (cid, lessonId, fb) => play(cid, 'feedback', lessonId, fb),
      all: (cid) => read('feedbackAll', cid),
      reportBug: (bug) => call('bugReport', bug),
      bugs: () => read('bugList'),
      setBug: (id, action) => call('bugSet', id, action),
    },
    setSimple: (cid, uid, on) => writeClass(cid, 'setSimple', uid, on),
    pitch: {
      watchRounds: (cid, cb) => watchSnap(cid, (s) => s.rounds ?? [], cb),
      mine: (cid) => read('myInvest', cid),
      open: (cid, opts) => writeClass(cid, 'roundOpen', opts),
      invest: (cid, rid, alloc) => writeClass(cid, 'invest', rid, alloc),
      close: (cid, rid) => writeClass(cid, 'roundClose', rid),
    },
    savePlan: (cid, coid, lessonId, plan) => writeClass(cid, 'savePlan', coid, lessonId, plan),

    // The server already limits students to their own company's submissions.
    watchSubmissions: (cid, _companyId, cb) =>
      watchSnap(cid, (s) => [...(s.submissions ?? [])].sort((a, b) => b.submittedAt - a.submittedAt), cb),
    // The id travels with the request, so a retried save can never store the same build twice.
    submit: (cid, company, sub) => writeClass(cid, 'submit', company.id, { ...sub, rid: requestId() }),
    storage: {
      info: () => call('dataInfo'),
      backupNow: () => call('backupNow'),
    },
    review: async (cid, sid, review) => {
      // The server doesn't know the curriculum, so tell it whether this is a solo lesson.
      const known = snap(cid).current ?? (await call<Snapshot>('snapshot', cid))
      const sub = known.submissions?.find((x) => x.id === sid)
      const solo = !!(sub && getLesson(sub.lessonId)?.individual)
      return writeClass(cid, 'review', sid, review, solo)
    },
    authProblem: () => authError,
    watchApprovals: (cid, cb) => watchSnap(cid, (s) => s.approvals ?? [], cb),
    classroom: {
      listCourses: () => call('crListCourses'),
      importCourse: (courseId, classId) => write('crImportCourse', courseId, classId),
      syncRoster: (cid) => writeClass(cid, 'crSyncRoster'),
      createAssignments: (cid, items, publish) => writeClass(cid, 'crCreateAssignments', items, publish),
      pushGrades: (cid, grades) => writeClass(cid, 'crPushGrades', grades),
      setDue: (cid, dues) => writeClass(cid, 'crSetDue', dues),
      check: (cid) => writeClass(cid, 'crCheck'),
      tracking: (cid, fresh) => call('crTracking', cid, !!fresh),
    },
  }
}
