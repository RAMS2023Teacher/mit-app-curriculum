// Bug Dash rules. Run with: npx tsx --test tests/rush.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, RUSH } from '../src/arcade/rush.sim.ts'
import type { RushInput, RushSim } from '../src/arcade/rush.sim.ts'

const DT = 1 / 60

/** A player who dodges bugs, follows the stars and dashes through a bug when it can. */
function botInput(sim: RushSim): RushInput {
  const s = sim.state
  const value = (lane: number) => {
    let v = 0
    for (const e of s.entities) {
      const ahead = e.x - s.distance
      if (e.lane !== lane) continue
      if (e.kind === 'bug' && ahead > -50 && ahead < 230) v -= 1000
      if (e.kind === 'star' && ahead > -30 && ahead < 420) v += 25 - ahead / 40
    }
    return v - Math.abs(lane - s.lane) * 2
  }
  const blockedNow = (lane: number) =>
    s.entities.some((e) => e.kind === 'bug' && e.lane === lane && Math.abs(e.x - s.distance) < 70)
  const bugAhead = s.entities.some((e) => e.kind === 'bug' && e.lane === s.lane && e.x - s.distance > 0 && e.x - s.distance < 90)
  const input: RushInput = {}
  if (bugAhead && s.dashCooldown <= 0) {
    input.dash = true
    return input
  }
  let best = s.lane
  for (let l = 0; l < 3; l++) if (value(l) > value(best)) best = l
  if (best !== s.lane) {
    const dir = best > s.lane ? 1 : -1
    if (!blockedNow(s.lane + dir)) input.lane = dir
  }
  return input
}

function run(sim: RushSim, pick: (sim: RushSim) => RushInput, each?: (sim: RushSim) => void): void {
  let guard = 0
  while (!sim.state.over) {
    sim.step(DT, pick(sim))
    each?.(sim)
    if (++guard > 1e6) throw new Error('race never ended')
  }
}

test('the race ends at exactly `seconds`', () => {
  for (const seconds of [45, 60, 7.5]) {
    const sim = createSim({ seconds, powerups: {}, seed: 3 })
    let steps = 0
    while (!sim.state.over) {
      sim.step(0.017, {})
      steps++
    }
    assert.equal(sim.state.time, seconds)
    assert.ok(Math.abs(steps * 0.017 - seconds) < 0.02, 'ended on time')
    const before = sim.result()
    sim.step(1, { dash: true, lane: 1 })
    assert.deepEqual(sim.result(), before, 'nothing changes after the end')
  }
  const big = createSim({ seconds: 45, powerups: {}, seed: 3 })
  big.step(1000, {})
  assert.equal(big.state.time, 45)
  assert.equal(big.state.over, true)
})

test('a good bot scores between 30% of the cap and the cap', () => {
  const ratios: number[] = []
  for (let seed = 1; seed <= 20; seed++) {
    const sim = createSim({ seconds: 45, powerups: {}, seed })
    run(sim, botInput)
    const { score, stats } = sim.result()
    const cap = 45 * RUSH.maxPerSecond
    assert.ok(score <= cap, `seed ${seed}: ${score} is over the cap`)
    assert.ok(score >= cap * 0.3, `seed ${seed}: ${score} is under 30% of the cap`)
    assert.equal(score, Math.min(cap, Math.floor(stats.distance / 10 + 25 * stats.stars + 50 * stats.smashed)))
    ratios.push(score / cap)
  }
  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length
  console.log(`good bot: mean ${(mean * 100).toFixed(1)}% of cap, min ${(Math.min(...ratios) * 100).toFixed(1)}%, max ${(Math.max(...ratios) * 100).toFixed(1)}%`)
  assert.ok(mean > 0.5 && mean < 0.75, `a great run should land around 60 to 70% of the cap, got ${mean}`)
})

test('maxed power-ups and long races still respect the cap', () => {
  const powerups = { turbo: 3, shield: 3, magnet: 3, rocket: 3 }
  for (const seconds of [45, 60]) {
    for (let seed = 1; seed <= 8; seed++) {
      const sim = createSim({ seconds, powerups, seed })
      run(sim, botInput, (s) => assert.ok(s.state.score <= seconds * 250))
      assert.ok(sim.result().score <= seconds * 250)
      assert.ok(sim.result().score >= seconds * 250 * 0.3)
    }
  }
  // Even an absurd run is clamped.
  const sim = createSim({ seconds: 1, powerups: {}, seed: 1 })
  sim.state.stars = 9999
  sim.step(DT, {})
  assert.equal(sim.state.score, 250)
})

test('an idle player still finishes with a positive score', () => {
  const sim = createSim({ seconds: 45, powerups: {}, seed: 5 })
  run(sim, () => ({}))
  const { score, stats } = sim.result()
  assert.ok(score > 0)
  assert.ok(stats.distance > 0)
  assert.ok(sim.state.hits > 0, 'standing still in one lane does get hit')
})

test('the score never decreases and lanes stay within 0..2', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sim = createSim({ seconds: 45, powerups: { shield: 1 }, seed })
    let n = seed * 7919
    let last = 0
    run(
      sim,
      () => {
        n = (n * 1103515245 + 12345) & 0x7fffffff
        const r = n % 100
        return { lane: r < 30 ? -1 : r < 60 ? 1 : undefined, dash: r % 7 === 0 }
      },
      (s) => {
        assert.ok(s.state.score >= last, 'score went down')
        last = s.state.score
        assert.ok(Number.isInteger(s.state.lane) && s.state.lane >= 0 && s.state.lane <= 2, `lane ${s.state.lane}`)
      },
    )
  }
  const sim = createSim({ seconds: 5, powerups: {}, seed: 1 })
  for (let i = 0; i < 10; i++) sim.step(0, { lane: -1 })
  assert.equal(sim.state.lane, 0)
  for (let i = 0; i < 10; i++) sim.step(0, { lane: 1 })
  assert.equal(sim.state.lane, 2)
})

test('there is always a passable lane', () => {
  const sim = createSim({ seconds: 60, powerups: { turbo: 3 }, seed: 11 })
  const rows = new Map<number, Set<number>>()
  run(sim, () => ({}), (s) => {
    for (const e of s.state.entities) {
      if (e.kind !== 'bug') continue
      if (!rows.has(e.x)) rows.set(e.x, new Set())
      rows.get(e.x)!.add(e.lane)
    }
  })
  assert.ok(rows.size > 20)
  const xs = [...rows.keys()].sort((a, b) => a - b)
  for (const x of xs) assert.ok(rows.get(x)!.size <= 2, `row at ${x} blocks every lane`)
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 300, 'rows are far enough apart to switch lanes')
})

test('shield levels block that many hits', () => {
  for (let level = 0; level <= 3; level++) {
    const sim = createSim({ seconds: 45, powerups: { shield: level }, seed: 9 })
    assert.equal(sim.state.shields, level)
    while (!sim.state.over && sim.state.hits === 0) {
      const events = sim.step(DT, {})
      if (sim.state.hits === 0) assert.equal(sim.state.slowLeft, 0, 'a shielded hit must not slow the player')
      else assert.ok(events.some((e) => e.type === 'hit'))
    }
    assert.equal(sim.state.hits, 1, 'the idle player eventually gets hit')
    assert.equal(sim.state.blocked, level)
    assert.equal(sim.state.shields, 0)
    assert.ok(sim.state.slowLeft > 0.9)
  }
})

test('a bug hit while dashing counts as smashed', () => {
  const sim = createSim({ seconds: 45, powerups: {}, seed: 9 })
  let events: ReturnType<RushSim['step']> = []
  while (!sim.state.over && sim.state.smashed === 0) {
    const s = sim.state
    const close = s.entities.some((e) => e.kind === 'bug' && e.lane === s.lane && e.x - s.distance > 0 && e.x - s.distance < 100)
    events = sim.step(DT, { dash: close })
  }
  assert.equal(sim.state.smashed, 1)
  assert.equal(sim.state.hits, 0)
  assert.equal(sim.state.slowLeft, 0)
  assert.ok(events.some((e) => e.type === 'smash'))
  assert.ok(sim.state.dashCooldown > 0, 'the dash went on cooldown')
  assert.equal(sim.result().stats.smashed, 1)
  assert.ok(sim.result().score >= 50)
})

test('rocket gives a free boost at the start and turbo raises base speed', () => {
  const plain = createSim({ seconds: 45, powerups: {}, seed: 2 })
  const turbo = createSim({ seconds: 45, powerups: { turbo: 2 }, seed: 2 })
  const rocket = createSim({ seconds: 45, powerups: { rocket: 2 }, seed: 2 })
  assert.equal(rocket.state.rocketLeft, 4)
  for (const sim of [plain, turbo, rocket]) for (let i = 0; i < 60; i++) sim.step(DT, {})
  assert.ok(Math.abs(turbo.state.speed / plain.state.speed - 1.16) < 0.02)
  assert.ok(rocket.state.distance > plain.state.distance * 1.5)
  assert.equal(rocket.state.dashCooldown, 0, 'the rocket boost does not use up the dash')
})

test('a magnet pulls in stars from the next lane, and the same seed replays the same race', () => {
  const count = (magnet: number) => {
    const sim = createSim({ seconds: 45, powerups: { magnet, shield: 0 }, seed: 4 })
    run(sim, () => ({}))
    return sim.result()
  }
  assert.ok(count(1).stats.stars > count(0).stats.stars)
  assert.ok(count(3).stats.stars >= count(1).stats.stars)
  assert.deepEqual(count(2), count(2))
})
