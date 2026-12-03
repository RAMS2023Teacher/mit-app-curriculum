/**
 * Bug Dash: the rules, with no DOM. src/arcade/rush.ts draws this and feeds it input.
 * Everything here is deterministic for a given seed, so it can be tested in Node.
 */

export type RushEntityKind = 'star' | 'bug'

export interface RushEntity {
  id: number
  kind: RushEntityKind
  /** Lane the thing was placed in (0 top, 2 bottom). */
  lane: number
  /** Where it is drawn between lanes; differs from `lane` only while a magnet pulls a star. */
  laneF: number
  /** World position along the highway, same units as `state.distance`. */
  x: number
  pulled: boolean
}

export type RushEvent =
  | { type: 'pickup'; lane: number }
  | { type: 'smash'; lane: number }
  | { type: 'hit'; lane: number }
  | { type: 'shield'; lane: number }
  | { type: 'boost' }

export interface RushInput {
  /** -1 moves one lane up, 1 moves one lane down. */
  lane?: -1 | 1
  dash?: boolean
}

export interface RushState {
  seconds: number
  time: number
  over: boolean
  /** Lane the player is in: 0, 1 or 2. */
  lane: number
  distance: number
  speed: number
  stars: number
  smashed: number
  /** Bug hits that slowed the player. */
  hits: number
  /** Bug hits a shield soaked up. */
  blocked: number
  shields: number
  /** Seconds of the current dash left (0 when not dashing). */
  dashLeft: number
  /** Seconds until the next dash is allowed. */
  dashCooldown: number
  /** Seconds of slow-down left after a bug hit. */
  slowLeft: number
  /** Seconds of free rocket boost left. */
  rocketLeft: number
  score: number
  cap: number
  entities: RushEntity[]
}

export interface RushSim {
  state: RushState
  step(dt: number, input?: RushInput): RushEvent[]
  result(): { score: number; stats: { distance: number; stars: number; smashed: number } }
}

export const RUSH = {
  lanes: 3,
  maxPerSecond: 250,
  baseSpeed: 420,
  turboPerLevel: 0.08,
  /** Speed grows by this fraction between the start and the end of the race. */
  ramp: 0.35,
  dashTime: 0.6,
  dashCooldown: 2.4,
  dashBoost: 1.8,
  slowTime: 1,
  slowFactor: 0.45,
  rocketPerLevel: 2,
  rowGap: 360,
  starGap: 52,
  hitReach: 40,
  starReach: 46,
} as const

function clampLevel(n: unknown): number {
  const v = Math.floor(Number(n))
  return Number.isFinite(v) ? Math.max(0, Math.min(3, v)) : 0
}

/** Small seeded random generator (mulberry32). */
function makeRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createSim(opts: { seconds: number; powerups: Record<string, number>; seed?: number }): RushSim {
  const seconds = Math.max(1, Number(opts.seconds) || 45)
  const pu = opts.powerups || {}
  const turbo = clampLevel(pu.turbo)
  const magnet = clampLevel(pu.magnet)
  const rocket = clampLevel(pu.rocket)
  const random = makeRandom(opts.seed ?? 1)
  const base = RUSH.baseSpeed * (1 + RUSH.turboPerLevel * turbo)
  /** Roughly how far a clean run goes; used to ramp the spawning the same way for every race length. */
  const expectedLength = base * seconds * (1 + RUSH.ramp / 2)

  const state: RushState = {
    seconds,
    time: 0,
    over: false,
    lane: 1,
    distance: 0,
    speed: base,
    stars: 0,
    smashed: 0,
    hits: 0,
    blocked: 0,
    shields: clampLevel(pu.shield),
    dashLeft: 0,
    dashCooldown: 0,
    slowLeft: 0,
    rocketLeft: rocket * RUSH.rocketPerLevel,
    score: 0,
    cap: Math.floor(seconds * RUSH.maxPerSecond),
    entities: [],
  }

  let nextId = 1
  let nextRowX = 760
  let announcedRocket = false

  function add(kind: RushEntityKind, lane: number, x: number): void {
    state.entities.push({ id: nextId++, kind, lane, laneF: lane, x, pulled: false })
  }

  /** One row of bugs (never all three lanes) and a trail of stars leading up to a safe lane. */
  function spawnRow(): void {
    const p = Math.min(1, nextRowX / expectedLength)
    const bugLanes: number[] = []
    if (random() < 0.45 + 0.4 * p) {
      bugLanes.push(Math.floor(random() * 3))
      if (random() < 0.08 + 0.4 * p) {
        const other = (bugLanes[0] + 1 + Math.floor(random() * 2)) % 3
        bugLanes.push(other)
      }
    }
    const free = [0, 1, 2].filter((l) => !bugLanes.includes(l))
    if (random() < 0.88) {
      // Stars usually point at a lane that is clear in this row, so following them is safe.
      const lane = random() < 0.85 ? free[Math.floor(random() * free.length)] : Math.floor(random() * 3)
      const count = 4 + (random() < 0.5 ? 1 : 0)
      const start = nextRowX - RUSH.rowGap + 80
      for (let i = 0; i < count; i++) add('star', lane, start + i * RUSH.starGap)
    }
    for (const lane of bugLanes) add('bug', lane, nextRowX)
    nextRowX += RUSH.rowGap
  }

  function dashing(): boolean {
    return state.dashLeft > 0 || state.rocketLeft > 0
  }

  function updateScore(): void {
    const raw = Math.floor(state.distance / 10 + 25 * state.stars + 50 * state.smashed)
    state.score = Math.max(state.score, Math.min(state.cap, raw))
  }

  function collide(from: number, events: RushEvent[]): void {
    const keep: RushEntity[] = []
    const magnetX = magnet > 0 ? 130 + 70 * magnet : 0
    const magnetLanes = magnet >= 3 ? 2 : 1
    for (const e of state.entities) {
      if (e.x < state.distance - 420) continue
      if (e.kind === 'star') {
        const ahead = e.x - state.distance
        if (magnet > 0 && !e.pulled && ahead < magnetX && ahead > -RUSH.starReach && Math.abs(e.lane - state.lane) <= magnetLanes) {
          e.pulled = true
        }
        const near = e.x >= from - RUSH.starReach && e.x <= state.distance + RUSH.starReach
        if (near && Math.abs(e.laneF - state.lane) < 0.5) {
          state.stars++
          events.push({ type: 'pickup', lane: state.lane })
          continue
        }
      } else {
        const near = e.x >= from - RUSH.hitReach && e.x <= state.distance + RUSH.hitReach
        if (near && e.lane === state.lane) {
          if (dashing()) {
            state.smashed++
            events.push({ type: 'smash', lane: e.lane })
          } else if (state.shields > 0) {
            state.shields--
            state.blocked++
            events.push({ type: 'shield', lane: e.lane })
          } else {
            state.hits++
            state.slowLeft = RUSH.slowTime
            events.push({ type: 'hit', lane: e.lane })
          }
          continue
        }
      }
      keep.push(e)
    }
    state.entities = keep
  }

  function tick(dt: number, events: RushEvent[]): void {
    const ramp = 1 + RUSH.ramp * (state.time / seconds)
    const factor = dashing() ? RUSH.dashBoost : state.slowLeft > 0 ? RUSH.slowFactor : 1
    state.speed = base * ramp * factor
    const from = state.distance
    state.distance += state.speed * dt
    state.time += dt
    state.dashLeft = Math.max(0, state.dashLeft - dt)
    state.dashCooldown = Math.max(0, state.dashCooldown - dt)
    state.slowLeft = Math.max(0, state.slowLeft - dt)
    state.rocketLeft = Math.max(0, state.rocketLeft - dt)
    while (nextRowX < state.distance + 1500) spawnRow()
    for (const e of state.entities) {
      if (e.pulled) {
        const d = state.lane - e.laneF
        const move = 9 * dt
        e.laneF = Math.abs(d) <= move ? state.lane : e.laneF + Math.sign(d) * move
      }
    }
    collide(from, events)
  }

  function step(dt: number, input?: RushInput): RushEvent[] {
    const events: RushEvent[] = []
    if (state.over) return events
    if (!announcedRocket) {
      announcedRocket = true
      if (state.rocketLeft > 0) events.push({ type: 'boost' })
    }
    if (input) {
      if (input.lane === -1 || input.lane === 1) {
        state.lane = Math.max(0, Math.min(RUSH.lanes - 1, state.lane + input.lane))
      }
      if (input.dash && state.dashCooldown <= 0 && state.dashLeft <= 0) {
        state.dashLeft = RUSH.dashTime
        state.dashCooldown = RUSH.dashCooldown
        state.slowLeft = 0
        events.push({ type: 'boost' })
      }
    }
    let left = Math.max(0, Number.isFinite(dt) ? dt : 0)
    if (left === 0) collide(state.distance, events)
    while (left > 0 && !state.over) {
      const remaining = seconds - state.time
      let slice = Math.min(left, 1 / 60)
      if (slice >= remaining - 1e-9) {
        slice = remaining
        tick(slice, events)
        state.time = seconds
        state.over = true
      } else {
        tick(slice, events)
      }
      left -= slice
    }
    updateScore()
    return events
  }

  function result() {
    updateScore()
    return {
      score: state.score,
      stats: { distance: Math.floor(state.distance), stars: state.stars, smashed: state.smashed },
    }
  }

  while (nextRowX < 1500) spawnRow()

  return { state, step, result }
}
