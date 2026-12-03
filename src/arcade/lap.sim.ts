/**
 * Launch Lap: the rules, with no DOM. The renderer (lap.ts) and the tests both drive this.
 *
 * The kart is modelled as (distance along the track, lateral offset from the centre line).
 * Positive lateral offset is to the kart's right. All lengths are canvas pixels (960×540),
 * except the reported `distance`, which is in "metres" (DIST_SCALE per pixel).
 */

export const WIDTH = 960
export const HEIGHT = 540
/** Half the width of the road. Further out than this is off the road. */
export const ROAD_HALF = 36
/** The kart can never be further than this from the centre line. */
export const MAX_LAT = 58
export const FEATURE_COUNT = 8
export const MAX_CHARGES = 3
/** The score can never be more than seconds × this. */
export const MAX_PER_SECOND = 300
/** Metres per pixel of track, tuned so a great run scores about 60 to 70% of the cap. */
export const DIST_SCALE = 15

const BASE_SPEED = 132
const STEER_SPEED = 135
const BOOST_TIME = 1
const BOOST_MULT = 1.45
const PAD_TIME = 0.8
const PAD_MULT = 1.35
const SPIN_TIME = 1
const PUSH_BACK = 40
const DRIFT = 24

export type SimEvent = 'pickup' | 'hit' | 'boost' | 'lap' | 'shield' | 'end'
export interface SimInput {
  steer?: -1 | 0 | 1
  boost?: boolean
}
export interface Vec {
  x: number
  y: number
}

// ---------- track geometry ----------

/** Control points of the closed loop, clockwise on screen, starting at the start line. */
const CONTROL: Vec[] = [
  { x: 210, y: 85 },
  { x: 480, y: 78 },
  { x: 750, y: 85 },
  { x: 872, y: 172 },
  { x: 868, y: 325 },
  { x: 772, y: 438 },
  { x: 625, y: 442 },
  { x: 480, y: 402 },
  { x: 340, y: 442 },
  { x: 215, y: 402 },
  { x: 97, y: 292 },
  { x: 94, y: 172 },
]

export interface Track {
  /** Length of one lap in pixels. */
  length: number
  halfWidth: number
  /** Point on the centre line at a distance (wraps around). */
  pointAt(d: number): Vec
  /** Unit direction of travel at a distance. */
  dirAt(d: number): Vec
  /** Canvas position for a distance and a lateral offset (positive = right of travel). */
  posAt(d: number, lat: number): Vec
  /** Signed curvature in 1/pixels: positive turns right. */
  curvatureAt(d: number): number
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3)
}

function buildTrack(): Track {
  const n = CONTROL.length
  const raw: Vec[] = []
  const SUB = 40
  for (let i = 0; i < n; i++) {
    const a = CONTROL[(i + n - 1) % n]
    const b = CONTROL[i]
    const c = CONTROL[(i + 1) % n]
    const d = CONTROL[(i + 2) % n]
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB
      raw.push({ x: catmull(a.x, b.x, c.x, d.x, t), y: catmull(a.y, b.y, c.y, d.y, t) })
    }
  }
  const cum: number[] = [0]
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i]
    const q = raw[(i + 1) % raw.length]
    cum.push(cum[i] + Math.hypot(q.x - p.x, q.y - p.y))
  }
  const length = cum[raw.length]

  // Resample at even spacing so lookups are simple and fast.
  const count = Math.round(length / 3)
  const gap = length / count
  const pts: Vec[] = []
  let j = 0
  for (let i = 0; i < count; i++) {
    const d = i * gap
    while (cum[j + 1] < d) j++
    const t = (d - cum[j]) / (cum[j + 1] - cum[j] || 1)
    const p = raw[j]
    const q = raw[(j + 1) % raw.length]
    pts.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
  }
  const dirs: Vec[] = []
  const angles: number[] = []
  for (let i = 0; i < count; i++) {
    const p = pts[(i + count - 1) % count]
    const q = pts[(i + 1) % count]
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
    dirs.push({ x: (q.x - p.x) / len, y: (q.y - p.y) / len })
    angles.push(Math.atan2(q.y - p.y, q.x - p.x))
  }
  const curv: number[] = []
  const SPAN = 4
  for (let i = 0; i < count; i++) {
    let da = angles[(i + SPAN) % count] - angles[(i + count - SPAN) % count]
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    curv.push(da / (2 * SPAN * gap))
  }

  const locate = (d: number): { i: number; k: number; t: number } => {
    const u = (((d % length) + length) % length) / gap
    const i = Math.floor(u) % count
    return { i, k: (i + 1) % count, t: u - Math.floor(u) }
  }
  const pointAt = (d: number): Vec => {
    const { i, k, t } = locate(d)
    return { x: pts[i].x + (pts[k].x - pts[i].x) * t, y: pts[i].y + (pts[k].y - pts[i].y) * t }
  }
  const dirAt = (d: number): Vec => {
    const { i, k, t } = locate(d)
    const x = dirs[i].x + (dirs[k].x - dirs[i].x) * t
    const y = dirs[i].y + (dirs[k].y - dirs[i].y) * t
    const len = Math.hypot(x, y) || 1
    return { x: x / len, y: y / len }
  }
  const posAt = (d: number, lat: number): Vec => {
    const p = pointAt(d)
    const v = dirAt(d)
    return { x: p.x - v.y * lat, y: p.y + v.x * lat }
  }
  const curvatureAt = (d: number): number => {
    const { i, k, t } = locate(d)
    return curv[i] + (curv[k] - curv[i]) * t
  }
  return { length, halfWidth: ROAD_HALF, pointAt, dirAt, posAt, curvatureAt }
}

/** The one track every race uses. */
export const track: Track = buildTrack()

// ---------- parts on the track ----------

export interface Feature {
  s: number
  name: string
}
export interface DebtPatch {
  s0: number
  s1: number
  l0: number
  l1: number
}
export interface Pad {
  s: number
  l: number
  /** Total distance at which this pad was last used (it re-arms half a lap later). */
  usedAt: number
}
export interface Cup {
  s: number
  l: number
  taken: boolean
  takenAt: number
}
export interface Bug {
  s: number
  l: number
  gone: boolean
  goneAt: number
}

export const FEATURE_NAMES = ['Login', 'Map', 'Chat', 'Sound', 'Camera', 'Scores', 'Save', 'Share']

export interface SimState {
  seconds: number
  /** Race time used so far, in seconds. */
  time: number
  finished: boolean
  /** Total pixels driven along the track. */
  dist: number
  /** Distance around the current lap (0 to track.length). */
  s: number
  /** Lateral offset from the centre line (positive = right). */
  lat: number
  speed: number
  laps: number
  /** Which of the 8 features are lit on this lap. */
  lit: boolean[]
  features: number
  coffee: number
  smashed: number
  charges: number
  shields: number
  boostT: number
  padT: number
  spinT: number
  offRoad: boolean
  onDebt: boolean
  score: number
  featureList: Feature[]
  debts: DebtPatch[]
  pads: Pad[]
  cups: Cup[]
  bugs: Bug[]
}

export interface SimResult {
  score: number
  stats: { laps: number; features: number; coffee: number; smashed: number; distance: number }
}

export interface Sim {
  state: SimState
  track: Track
  /** Advance the race. Returns the sounds that happened during this step. */
  step(dt: number, input: SimInput): SimEvent[]
  result(): SimResult
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function level(powerups: Record<string, number>, name: string): number {
  const v = Math.floor(Number(powerups[name]) || 0)
  return Math.max(0, Math.min(3, v))
}

export function createSim(opts: { seconds: number; powerups: Record<string, number>; seed?: number }): Sim {
  const L = track.length
  const seconds = Math.max(1, Number(opts.seconds) || 45)
  const rand = mulberry32(opts.seed ?? 20240917)
  const turbo = level(opts.powerups, 'turbo')
  const shield = level(opts.powerups, 'shield')
  const magnet = level(opts.powerups, 'magnet')
  const rocket = level(opts.powerups, 'rocket')
  const grip = level(opts.powerups, 'grip')

  // The lap is cut into 12 slots: odd slots hold tech debt, even slots hold bugs and pads.
  const SLOTS = 12
  const slot = L / SLOTS
  const featureList: Feature[] = []
  for (let i = 0; i < FEATURE_COUNT; i++) {
    featureList.push({ s: ((i + 0.6) / FEATURE_COUNT) * L, name: FEATURE_NAMES[i] })
  }
  const debts: DebtPatch[] = []
  const pads: Pad[] = []
  const cups: Cup[] = []
  const bugs: Bug[] = []
  const debtSide: number[] = []
  for (let i = 0; i < SLOTS; i++) {
    if (i % 2 === 1) {
      const side = rand() < 0.5 ? -1 : 1
      debtSide[i] = side
      const s0 = (i + 0.08 + rand() * 0.08) * slot
      const s1 = (i + 0.82 + rand() * 0.1) * slot
      debts.push(side < 0 ? { s0, s1, l0: -ROAD_HALF, l1: 5 } : { s0, s1, l0: -5, l1: ROAD_HALF })
      // A cup in the clear lane most of the time, sometimes sitting on the debt to tempt you.
      const tempt = rand() < 0.3
      const clear = -side * (18 + rand() * 8)
      cups.push({ s: (i + 0.35 + rand() * 0.3) * slot, l: tempt ? -clear : clear, taken: false, takenAt: 0 })
    } else {
      if (i > 0) {
        // Keep bugs off the feature checkpoints so both stay readable.
        let s = (i + 0.2 + rand() * 0.25) * slot
        for (const f of featureList) if (Math.abs(f.s - s) < 30) s = f.s + 34
        bugs.push({ s, l: (rand() * 2 - 1) * 24, gone: false, goneAt: 0 })
      }
      if (i % 4 === 0) {
        pads.push({ s: (i + 0.7 + rand() * 0.15) * slot, l: (rand() * 2 - 1) * 18, usedAt: -L })
      } else {
        cups.push({ s: (i + 0.65 + rand() * 0.2) * slot, l: (rand() * 2 - 1) * 26, taken: false, takenAt: 0 })
      }
    }
  }

  const state: SimState = {
    seconds,
    time: 0,
    finished: false,
    dist: 0,
    s: 0,
    lat: 0,
    speed: 0,
    laps: 0,
    lit: new Array<boolean>(FEATURE_COUNT).fill(false),
    features: 0,
    coffee: 0,
    smashed: 0,
    charges: 0,
    shields: shield,
    boostT: rocket * 2,
    padT: 0,
    spinT: 0,
    offRoad: false,
    onDebt: false,
    score: 0,
    featureList,
    debts,
    pads,
    cups,
    bugs,
  }

  const cap = Math.floor(seconds * MAX_PER_SECOND)
  const updateScore = (): void => {
    const raw =
      300 * state.laps +
      40 * state.features +
      20 * state.coffee +
      50 * state.smashed +
      (state.dist * DIST_SCALE) / 20
    // Never above the cap, and never lower than it was.
    state.score = Math.max(state.score, Math.min(cap, Math.floor(raw)))
  }

  /** How far ahead (+) or behind (-) a point on the lap is from the kart, the short way round. */
  const ahead = (s: number): number => {
    let d = (s - state.s) % L
    if (d > L / 2) d -= L
    if (d < -L / 2) d += L
    return d
  }

  const tick = (dt: number, input: SimInput, events: SimEvent[]): void => {
    state.time += dt
    const steer = state.spinT > 0 ? 0 : (input.steer ?? 0)

    // Boost: one charge per press, not while a boost is still burning.
    if (input.boost && state.charges > 0 && state.boostT <= 0.15 && state.spinT <= 0) {
      state.charges--
      state.boostT = BOOST_TIME
      events.push('boost')
    }

    // Speed.
    state.offRoad = Math.abs(state.lat) > ROAD_HALF
    state.onDebt = false
    for (const d of debts) {
      if (state.s >= d.s0 && state.s <= d.s1 && state.lat >= d.l0 && state.lat <= d.l1) state.onDebt = true
    }
    let target = BASE_SPEED * (1 + 0.08 * turbo)
    let mult = 1
    if (state.boostT > 0) mult *= BOOST_MULT
    if (state.padT > 0) mult *= PAD_MULT
    target *= Math.min(1.9, mult)
    let slow = 1
    if (state.onDebt) slow = Math.min(slow, 0.55 + 0.12 * grip)
    if (state.offRoad) slow = Math.min(slow, 0.5 + 0.12 * grip)
    target *= slow
    if (state.spinT > 0) target = BASE_SPEED * 0.12
    const rate = state.spinT > 0 ? 10 : target < state.speed ? 7 : 4
    state.speed += (target - state.speed) * Math.min(1, rate * dt)

    state.boostT = Math.max(0, state.boostT - dt)
    state.padT = Math.max(0, state.padT - dt)
    state.spinT = Math.max(0, state.spinT - dt)

    // Sideways: steering, a little drift to the outside of bends, and a gentle push back.
    let lat = state.lat + steer * STEER_SPEED * dt
    lat -= track.curvatureAt(state.s) * state.speed * DRIFT * dt
    if (Math.abs(lat) > ROAD_HALF) lat -= Math.sign(lat) * PUSH_BACK * dt
    state.lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat))

    // Forward.
    const before = state.dist
    state.dist += state.speed * dt
    const lapBefore = Math.floor(before / L)
    const lapNow = Math.floor(state.dist / L)
    state.s = state.dist - lapNow * L

    // Features light up as you drive over them on the road.
    for (let i = 0; i < FEATURE_COUNT; i++) {
      const f = featureList[i]
      for (let lap = lapBefore; lap <= lapNow; lap++) {
        const at = lap * L + f.s
        if (before < at && at <= state.dist && !state.lit[i] && Math.abs(state.lat) <= ROAD_HALF) {
          state.lit[i] = true
          state.features++
          events.push('pickup')
        }
      }
    }
    // Crossing the start line counts as a lap only with all 8 lit.
    if (lapNow > lapBefore && state.lit.every(Boolean)) {
      state.laps++
      state.lit.fill(false)
      events.push('lap')
    }

    // Event pads.
    for (const p of pads) {
      if (state.dist - p.usedAt < L / 2) continue
      if (Math.abs(ahead(p.s)) < 16 && Math.abs(p.l - state.lat) < 20) {
        p.usedAt = state.dist
        state.padT = PAD_TIME
        events.push('boost')
      }
    }

    // Coffee cups (the magnet pulls them toward the kart).
    const reach = magnet > 0 ? 40 + 30 * magnet : 0
    for (const c of cups) {
      if (c.taken) {
        if (state.dist - c.takenAt > L / 2) {
          c.taken = false
          c.l = (rand() * 2 - 1) * 26
        }
        continue
      }
      const d = ahead(c.s)
      if (reach > 0 && Math.abs(d) < reach) {
        const pull = (80 + 40 * magnet) * dt
        const gap = state.lat - c.l
        c.l += Math.abs(gap) <= pull ? gap : Math.sign(gap) * pull
      }
      if (Math.abs(d) < 15 && Math.abs(c.l - state.lat) < 19) {
        c.taken = true
        c.takenAt = state.dist
        state.coffee++
        state.charges = Math.min(MAX_CHARGES, state.charges + 1)
        events.push('pickup')
      }
    }

    // Bugs.
    for (const b of bugs) {
      if (b.gone) {
        if (state.dist - b.goneAt > L / 2) {
          b.gone = false
          b.l = (rand() * 2 - 1) * 24
        }
        continue
      }
      if (Math.abs(ahead(b.s)) < 14 && Math.abs(b.l - state.lat) < 20) {
        b.gone = true
        b.goneAt = state.dist
        if (state.boostT > 0) {
          state.smashed++
          events.push('pickup')
        } else if (state.shields > 0) {
          state.shields--
          events.push('shield')
        } else {
          state.spinT = SPIN_TIME
          state.padT = 0
          events.push('hit')
        }
      }
    }
    updateScore()
  }

  const step = (dt: number, input: SimInput): SimEvent[] => {
    const events: SimEvent[] = []
    if (state.finished || !(dt > 0)) return events
    let left = Math.min(dt, seconds - state.time)
    while (left > 1e-9) {
      const h = Math.min(left, 1 / 120)
      tick(h, input, events)
      left -= h
    }
    if (state.time >= seconds - 1e-6) {
      state.time = seconds
      state.finished = true
      updateScore()
      events.push('end')
    }
    return events
  }

  const result = (): SimResult => ({
    score: state.score,
    stats: {
      laps: state.laps,
      features: state.features,
      coffee: state.coffee,
      smashed: state.smashed,
      distance: Math.round(state.dist * DIST_SCALE),
    },
  })

  return { state, track, step, result }
}
