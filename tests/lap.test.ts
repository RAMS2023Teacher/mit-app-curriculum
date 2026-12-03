import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createSim,
  track,
  ROAD_HALF,
  MAX_LAT,
  WIDTH,
  HEIGHT,
  MAX_PER_SECOND,
  type Sim,
  type SimInput,
} from '../src/arcade/lap.sim.ts'

const DT = 1 / 60
const L = track.length

function ahead(sim: Sim, s: number): number {
  let d = (s - sim.state.s) % L
  if (d > L / 2) d -= L
  if (d < -L / 2) d += L
  return d
}

/** A sensible player: centre line, around tech debt and bugs, toward coffee, boost on straights. */
function bot(sim: Sim): SimInput {
  const st = sim.state
  let target = 0
  for (const c of st.cups) {
    const d = ahead(sim, c.s)
    if (!c.taken && d > 0 && d < 110) target = c.l
  }
  for (const d of st.debts) {
    const a0 = ahead(sim, d.s0)
    const a1 = ahead(sim, d.s1)
    if (a0 < 70 && a1 > -5) target = d.l0 < -ROAD_HALF + 1 ? 22 : -22
  }
  let bugNear = false
  for (const b of st.bugs) {
    const d = ahead(sim, b.s)
    if (!b.gone && d > -5 && d < 100) {
      bugNear = true
      if (st.boostT <= 0.3 && st.shields === 0 && Math.abs(b.l - target) < 26) {
        target = b.l > 0 ? b.l - 30 : b.l + 30
      }
    }
  }
  const gap = target - st.lat
  const steer: -1 | 0 | 1 = gap > 3 ? 1 : gap < -3 ? -1 : 0
  const straight = Math.abs(sim.track.curvatureAt(st.s + 40)) < 0.003
  const boost = st.charges > 0 && (straight || bugNear) && !st.onDebt
  return { steer, boost }
}

function run(sim: Sim, play: (sim: Sim) => SimInput, each?: (sim: Sim) => void): void {
  let guard = 0
  while (!sim.state.finished && guard++ < 100000) {
    sim.step(DT, play(sim))
    each?.(sim)
  }
}

test('track is a closed loop that fits the canvas, even at the widest offset', () => {
  assert.ok(L > 1600 && L < 2600, `lap length ${L}`)
  for (let d = 0; d < L; d += 2) {
    assert.ok(Math.abs(track.curvatureAt(d)) * MAX_LAT < 0.8, `bend too tight at ${d}`)
    for (const lat of [-MAX_LAT, MAX_LAT]) {
      const p = track.posAt(d, lat)
      assert.ok(p.x > 8 && p.x < WIDTH - 8 && p.y > 8 && p.y < HEIGHT - 8, `off canvas at ${d}`)
    }
  }
  const a = track.pointAt(0)
  const b = track.pointAt(L)
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.01)
})

test('race ends at exactly `seconds`', () => {
  for (const seconds of [45, 60, 7.5]) {
    const sim = createSim({ seconds, powerups: {} })
    let events: string[] = []
    let ends = 0
    let guard = 0
    while (!sim.state.finished && guard++ < 100000) {
      events = sim.step(0.0173, {})
      ends += events.filter((e) => e === 'end').length
    }
    assert.equal(sim.state.time, seconds)
    assert.equal(ends, 1)
    const before = sim.result()
    assert.deepEqual(sim.step(1, { steer: 1, boost: true }), [])
    assert.deepEqual(sim.result(), before)
  }
  // One huge step still stops on the dot.
  const sim = createSim({ seconds: 45, powerups: {} })
  sim.step(500, {})
  assert.equal(sim.state.time, 45)
  assert.ok(sim.state.finished)
})

test('good bot: at least 2 laps, between 30% and 100% of the cap', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const sim = createSim({ seconds: 45, powerups: {}, seed })
    run(sim, bot)
    const r = sim.result()
    console.log(`  bot seed ${seed}: score ${r.score} (${Math.round((r.score / 13500) * 100)}% of cap)`, r.stats)
    assert.ok(r.stats.laps >= 2, `laps ${r.stats.laps}`)
    assert.ok(r.score <= 45 * MAX_PER_SECOND)
    assert.ok(r.score >= 0.3 * 45 * MAX_PER_SECOND, `score ${r.score}`)
    assert.ok(r.score <= 0.8 * 45 * MAX_PER_SECOND, `score ${r.score} is too close to the cap`)
  }
})

test('a lap takes roughly 12 to 15 seconds', () => {
  const sim = createSim({ seconds: 45, powerups: {}, seed: 7 })
  let first = 0
  run(sim, bot, (s) => {
    if (!first && s.state.laps === 1) first = s.state.time
  })
  console.log(`  first lap: ${first.toFixed(1)} s`)
  assert.ok(first > 10 && first < 16, `first lap ${first}`)
})

test('maxed power-ups never beat the cap', () => {
  const powerups = { turbo: 3, shield: 3, magnet: 3, rocket: 3, grip: 3 }
  for (const seconds of [45, 60]) {
    const sim = createSim({ seconds, powerups, seed: 9 })
    run(sim, bot)
    const r = sim.result()
    console.log(`  maxed bot ${seconds}s: score ${r.score} of ${seconds * 300}`, r.stats)
    assert.ok(r.score <= seconds * MAX_PER_SECOND)
  }
  // Even an absurd power-up level is clamped.
  const sim = createSim({ seconds: 5, powerups: { turbo: 99, rocket: 99 } })
  run(sim, bot)
  assert.ok(sim.result().score <= 5 * MAX_PER_SECOND)
})

test('idle player finishes with a positive score and stays on the canvas', () => {
  const sim = createSim({ seconds: 45, powerups: {} })
  run(sim, () => ({}), (s) => {
    const p = s.track.posAt(s.state.s, s.state.lat)
    assert.ok(p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT)
    assert.ok(Math.abs(s.state.lat) <= MAX_LAT)
  })
  const r = sim.result()
  console.log(`  idle: score ${r.score}`, r.stats)
  assert.ok(sim.state.finished)
  assert.ok(r.score > 0)
})

test('score never decreases', () => {
  const wild = (seed: number) => {
    let n = seed
    return (): SimInput => {
      n = (n * 1103515245 + 12345) & 0x7fffffff
      const steer = ((n >> 8) % 3) - 1
      return { steer: steer as -1 | 0 | 1, boost: (n >> 4) % 5 === 0 }
    }
  }
  for (const play of [bot, () => ({}), wild(3), wild(11)]) {
    const sim = createSim({ seconds: 45, powerups: { shield: 1 }, seed: 4 })
    let last = 0
    run(sim, play, (s) => {
      assert.ok(s.state.score >= last, `score fell from ${last} to ${s.state.score}`)
      assert.ok(Number.isInteger(s.state.score))
      last = s.state.score
    })
  }
})

test('a lap only counts after all 8 features are lit', () => {
  // Hugging the grass on the left misses every feature: no laps however far you drive.
  const off = createSim({ seconds: 90, powerups: { grip: 3, turbo: 3 } })
  run(off, () => ({ steer: -1 }))
  assert.ok(off.state.dist > L * 2, 'drove past the start line at least twice')
  assert.equal(off.state.features, 0)
  assert.equal(off.state.laps, 0)

  // Miss one feature on purpose: the first crossing does not count, the second does.
  const sim = createSim({ seconds: 90, powerups: {}, seed: 2 })
  const skip = sim.state.featureList[3].s
  let crossings = 0
  let lapsAtFirstCrossing = -1
  let lapsAtSecondCrossing = -1
  let prev = 0
  run(
    sim,
    (s) => {
      const d = ahead(s, skip)
      const firstPass = s.state.dist < L
      if (firstPass && d < 130 && d > -10) return { steer: -1 }
      return bot(s)
    },
    (s) => {
      if (Math.floor(s.state.dist / L) > Math.floor(prev / L)) {
        crossings++
        if (crossings === 1) {
          lapsAtFirstCrossing = s.state.laps
          assert.equal(s.state.lit.filter(Boolean).length, 7)
        }
        if (crossings === 2) {
          lapsAtSecondCrossing = s.state.laps
          assert.ok(s.state.lit.every((v) => !v), 'features reset for the next lap')
        }
      }
      prev = s.state.dist
      assert.ok(s.state.laps * 8 <= s.state.features, 'every lap needs 8 features')
    },
  )
  assert.equal(lapsAtFirstCrossing, 0)
  assert.equal(lapsAtSecondCrossing, 1)
})

test('shield levels block that many hits', () => {
  for (const shield of [0, 1, 2, 3]) {
    const sim = createSim({ seconds: 90, powerups: { shield }, seed: 5 })
    // Aim straight at every bug, never boost.
    let shieldsUsed = 0
    let spins = 0
    const seq: string[] = []
    let guard = 0
    while (!sim.state.finished && guard++ < 100000) {
      let target = 0
      let best = Infinity
      for (const b of sim.state.bugs) {
        const d = ahead(sim, b.s)
        if (!b.gone && d > 0 && d < best) {
          best = d
          target = b.l
        }
      }
      const gap = target - sim.state.lat
      const events = sim.step(DT, { steer: gap > 2 ? 1 : gap < -2 ? -1 : 0 })
      for (const e of events) {
        if (e === 'shield') {
          shieldsUsed++
          seq.push(e)
          assert.equal(sim.state.spinT, 0, 'a shielded hit does not spin you')
        }
        if (e === 'hit') {
          spins++
          seq.push(e)
          assert.ok(sim.state.spinT > 0.9)
        }
      }
    }
    assert.equal(shieldsUsed, shield)
    assert.equal(sim.state.shields, 0)
    assert.ok(spins >= 1, 'after the shields run out, bugs spin you')
    assert.deepEqual(seq.slice(0, shield), new Array(shield).fill('shield'))
    assert.equal(sim.state.smashed, 0)
  }
})

test('boosting smashes bugs for points, and coffee gives at most 3 charges', () => {
  const sim = createSim({ seconds: 45, powerups: { rocket: 3 }, seed: 5 })
  assert.equal(sim.state.boostT, 6)
  const bug = sim.state.bugs[0]
  let guard = 0
  while (!bug.gone && guard++ < 5000) {
    const gap = bug.l - sim.state.lat
    sim.step(DT, { steer: gap > 2 ? 1 : gap < -2 ? -1 : 0 })
  }
  assert.equal(sim.state.smashed, 1)
  assert.equal(sim.state.spinT, 0)
  run(sim, (s) => ({ steer: bot(s).steer }), (s) => assert.ok(s.state.charges <= 3))
  assert.ok(sim.state.coffee > 3)
  assert.equal(sim.state.charges, 3)
})

test('same seed, same race', () => {
  const a = createSim({ seconds: 30, powerups: {}, seed: 42 })
  const b = createSim({ seconds: 30, powerups: {}, seed: 42 })
  run(a, bot)
  run(b, bot)
  assert.deepEqual(a.result(), b.result())
})
