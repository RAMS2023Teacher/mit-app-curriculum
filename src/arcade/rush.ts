/**
 * Bug Dash: a three-lane dash along the code highway.
 * This file is only canvas, input and drawing; every rule lives in rush.sim.ts.
 */
import type { ArcadeGame, GameOptions, GameResult } from './types'
import { createSim, RUSH } from './rush.sim'
import type { RushEntity, RushInput } from './rush.sim'

const W = 960
const H = 540
const NAVY = '#1b2350'
const GOLD = '#ffc928'
const GREEN = '#33c95a'
const RED = '#e2394b'
const SKY = '#8fd6ff'
const SKY_DEEP = '#4db4f5'
const WHITE = '#ffffff'

const HUD_H = 62
const ROAD_TOP = 168
const LANE_H = 102
const ROAD_BOTTOM = ROAD_TOP + LANE_H * 3
const PLAYER_X = 236
const COUNT_STEP = 0.8

const laneY = (lane: number) => ROAD_TOP + LANE_H * (lane + 0.5)

interface Button {
  id: 'up' | 'down' | 'dash'
  x: number
  y: number
  r: number
}

const BUTTONS: Button[] = [
  { id: 'up', x: 66, y: 290, r: 46 },
  { id: 'down', x: 66, y: 404, r: 46 },
  { id: 'dash', x: 884, y: 384, r: 58 },
]

interface Popup {
  x: number
  y: number
  text: string
  color: string
  age: number
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  color: string
}

interface Scenery {
  x: number
  y: number
  kind: 'block' | 'token'
  w: number
  color: string
  text: string
  layer: number
}

const SCENERY_SPAN = 1920

/** Fixed, hand-placed scenery so the background looks the same every race. */
function makeScenery(): Scenery[] {
  const colors = ['#7c6cf0', GREEN, GOLD, '#ff8a3d', '#2fb8c9', RED]
  const tokens = ['{ }', '< >', '( )', '[ ]', '= =', '/ /', '; ;', '+ +']
  const list: Scenery[] = []
  for (let i = 0; i < 8; i++) {
    list.push({
      x: i * 240 + (i % 3) * 30,
      y: 78 + ((i * 37) % 28),
      kind: 'token',
      w: 0,
      color: i % 2 ? '#bfe8ff' : '#dff3ff',
      text: tokens[i % tokens.length],
      layer: 0.15,
    })
  }
  for (let i = 0; i < 9; i++) {
    list.push({
      x: i * 213 + 40,
      y: ROAD_TOP - 14 - (i % 3) * 30,
      kind: 'block',
      w: 96 + ((i * 53) % 60),
      color: colors[i % colors.length],
      text: '',
      layer: 0.4,
    })
  }
  return list
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5
    const rad = i % 2 === 0 ? r : r * 0.48
    const px = x + Math.cos(a) * rad
    const py = y + Math.sin(a) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.lineJoin = 'round'
  starPath(ctx, x, y, r, rot)
  ctx.fillStyle = GOLD
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = NAVY
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.beginPath()
  ctx.arc(x - r * 0.22, y - r * 0.2, r * 0.16, 0, Math.PI * 2)
  ctx.fill()
}

function drawBug(ctx: CanvasRenderingContext2D, x: number, y: number, wiggle: number): void {
  ctx.fillStyle = 'rgba(15,22,60,0.28)'
  ctx.beginPath()
  ctx.ellipse(x, y + 30, 34, 9, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  for (let i = -1; i <= 1; i++) {
    const lx = x + 4 + i * 16
    const kick = Math.sin(wiggle + i * 2) * 4
    ctx.beginPath()
    ctx.moveTo(lx, y - 14)
    ctx.lineTo(lx + kick, y - 32)
    ctx.moveTo(lx, y + 14)
    ctx.lineTo(lx - kick, y + 32)
    ctx.stroke()
  }
  // Antennae point at the player (the bug faces left).
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(x - 28, y - 8)
  ctx.quadraticCurveTo(x - 40, y - 22, x - 46, y - 18)
  ctx.moveTo(x - 28, y + 8)
  ctx.quadraticCurveTo(x - 40, y + 22, x - 46, y + 18)
  ctx.stroke()
  // Head.
  ctx.fillStyle = '#3a2a5c'
  ctx.beginPath()
  ctx.arc(x - 22, y, 17, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 4
  ctx.stroke()
  // Shell.
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.ellipse(x + 6, y, 30, 24, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - 22, y)
  ctx.lineTo(x + 36, y)
  ctx.stroke()
  ctx.fillStyle = NAVY
  for (const [dx, dy, r] of [[-4, -11, 5], [14, -10, 4], [-4, 11, 5], [14, 10, 4], [24, 0, 3]]) {
    ctx.beginPath()
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath()
  ctx.ellipse(x + 2, y - 15, 12, 3.5, -0.15, 0, Math.PI * 2)
  ctx.fill()
  // Eyes.
  for (const dy of [-7, 7]) {
    ctx.fillStyle = WHITE
    ctx.beginPath()
    ctx.arc(x - 30, y + dy, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = NAVY
    ctx.beginPath()
    ctx.arc(x - 32, y + dy, 2.6, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawShieldIcon(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, on: boolean): void {
  ctx.beginPath()
  ctx.moveTo(x, y - s)
  ctx.lineTo(x + s * 0.85, y - s * 0.65)
  ctx.lineTo(x + s * 0.85, y + s * 0.05)
  ctx.quadraticCurveTo(x + s * 0.8, y + s * 0.75, x, y + s)
  ctx.quadraticCurveTo(x - s * 0.8, y + s * 0.75, x - s * 0.85, y + s * 0.05)
  ctx.lineTo(x - s * 0.85, y - s * 0.65)
  ctx.closePath()
  ctx.fillStyle = on ? SKY_DEEP : 'rgba(255,255,255,0.18)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = on ? WHITE : 'rgba(255,255,255,0.35)'
  ctx.lineJoin = 'round'
  ctx.stroke()
}

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  align: CanvasTextAlign = 'left',
  outline?: string,
): void {
  ctx.font = `bold ${size}px sans-serif`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  if (outline) {
    ctx.lineJoin = 'round'
    ctx.lineWidth = Math.max(4, size / 6)
    ctx.strokeStyle = outline
    ctx.strokeText(s, x, y)
  }
  ctx.fillStyle = fill
  ctx.fillText(s, x, y)
}

function play(canvas: HTMLCanvasElement, opts: GameOptions): { done: Promise<GameResult>; stop: () => void } {
  const seconds = opts.seconds > 0 ? opts.seconds : 45
  const less = !!opts.lessMotion
  const powerups = opts.powerups || {}
  const shieldMax = Math.max(0, Math.min(3, Math.floor(powerups.shield || 0)))
  const sim = createSim({ seconds, powerups, seed: (Math.random() * 0xffffffff) >>> 0 })
  const state = sim.state
  const sfx = (name: Parameters<GameOptions['sfx']>[0]) => {
    try {
      opts.sfx(name)
    } catch {
      /* a broken sound must never stop the race */
    }
  }

  const dpr = Math.max(1, Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1))
  canvas.width = Math.round(W * dpr)
  canvas.height = Math.round(H * dpr)
  const ctx = canvas.getContext('2d')
  const oldTouchAction = canvas.style.touchAction
  canvas.style.touchAction = 'none'

  const scenery = makeScenery()
  const popups: Popup[] = []
  const sparks: Spark[] = []
  const laneQueue: Array<-1 | 1> = []
  const pressed: Record<string, number> = { up: 0, down: 0, dash: 0 }
  let wantDash = false
  let phase: 'count' | 'race' | 'over' = 'count'
  let countLeft = COUNT_STEP * 3
  let goLeft = 0
  let playerY = laneY(state.lane)
  let shake = 0
  let flash = 0
  let shieldPop = 0
  let clock = 0
  let raf = 0
  let last = -1
  let finished = false
  let resolveDone: (r: GameResult) => void = () => {}
  const done = new Promise<GameResult>((resolve) => {
    resolveDone = resolve
  })

  function press(id: Button['id']): void {
    pressed[id] = 0.15
    if (phase === 'over') return
    if (id === 'dash') wantDash = true
    else if (laneQueue.length < 4) laneQueue.push(id === 'up' ? -1 : 1)
  }

  function onKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key
    let id: Button['id'] | null = null
    if (k === 'ArrowUp' || k === 'w' || k === 'W') id = 'up'
    else if (k === 'ArrowDown' || k === 's' || k === 'S') id = 'down'
    else if (k === ' ' || k === 'Spacebar' || e.code === 'Space') id = 'dash'
    if (!id) return
    e.preventDefault()
    if (e.repeat) return
    press(id)
  }

  function onPointer(e: PointerEvent): void {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = ((e.clientX - rect.left) / rect.width) * W
    const y = ((e.clientY - rect.top) / rect.height) * H
    for (const b of BUTTONS) {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 12) {
        e.preventDefault()
        press(b.id)
        return
      }
    }
  }

  function onVisibility(): void {
    // Forget the last frame time so the hidden stretch is never counted.
    last = -1
  }

  window.addEventListener('keydown', onKey)
  canvas.addEventListener('pointerdown', onPointer)
  document.addEventListener('visibilitychange', onVisibility)

  function cleanup(): void {
    cancelAnimationFrame(raf)
    raf = 0
    window.removeEventListener('keydown', onKey)
    canvas.removeEventListener('pointerdown', onPointer)
    document.removeEventListener('visibilitychange', onVisibility)
    canvas.style.touchAction = oldTouchAction
  }

  function finish(playEnd: boolean): void {
    if (finished) return
    finished = true
    phase = 'over'
    cleanup()
    if (playEnd) sfx('end')
    draw()
    resolveDone(sim.result())
  }

  function burst(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + clock
      const sp = 120 + ((i * 53) % 90)
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, color })
    }
  }

  function advance(dt: number): void {
    clock += dt
    for (const k of Object.keys(pressed)) pressed[k] = Math.max(0, pressed[k] - dt)
    if (phase === 'count') {
      countLeft -= dt
      // Lane changes are allowed while waiting, so the player can line up.
      while (laneQueue.length) sim.state.lane = Math.max(0, Math.min(2, sim.state.lane + (laneQueue.shift() as number)))
      wantDash = false
      if (countLeft <= 0) {
        phase = 'race'
        goLeft = 0.7
      }
    } else if (phase === 'race') {
      goLeft = Math.max(0, goLeft - dt)
      const input: RushInput = { lane: laneQueue.shift(), dash: wantDash }
      wantDash = false
      const events = sim.step(dt, input)
      while (laneQueue.length) events.push(...sim.step(0, { lane: laneQueue.shift() }))
      const py = laneY(state.lane)
      for (const ev of events) {
        if (ev.type === 'pickup') {
          sfx('pickup')
          popups.push({ x: PLAYER_X + 30, y: py - 34, text: '+25', color: GOLD, age: 0 })
          burst(PLAYER_X + 20, py, GOLD, 5)
        } else if (ev.type === 'smash') {
          sfx('pickup')
          popups.push({ x: PLAYER_X + 50, y: py - 44, text: 'SMASH! +50', color: GREEN, age: 0 })
          burst(PLAYER_X + 40, py, RED, 10)
        } else if (ev.type === 'hit') {
          sfx('hit')
          popups.push({ x: PLAYER_X + 40, y: py - 44, text: 'BUG! Slowed', color: RED, age: 0 })
          shake = 0.35
          flash = 0.3
        } else if (ev.type === 'shield') {
          sfx('shield')
          popups.push({ x: PLAYER_X + 40, y: py - 44, text: 'Shield!', color: SKY, age: 0 })
          shieldPop = 0.4
        } else if (ev.type === 'boost') {
          sfx('boost')
        }
      }
    }
    const target = laneY(state.lane)
    playerY += (target - playerY) * Math.min(1, dt * 18)
    shake = Math.max(0, shake - dt)
    flash = Math.max(0, flash - dt)
    shieldPop = Math.max(0, shieldPop - dt)
    for (const p of popups) p.age += dt
    for (const s of sparks) {
      s.age += dt
      s.x += s.vx * dt
      s.y += s.vy * dt
    }
    while (popups.length && popups[0].age > 0.9) popups.shift()
    while (sparks.length && sparks[0].age > 0.45) sparks.shift()
    if (popups.length > 12) popups.splice(0, popups.length - 12)
  }

  function drawBackground(c: CanvasRenderingContext2D): void {
    const sky = c.createLinearGradient(0, HUD_H, 0, ROAD_TOP)
    sky.addColorStop(0, SKY_DEEP)
    sky.addColorStop(1, SKY)
    c.fillStyle = sky
    c.fillRect(0, 0, W, ROAD_TOP)
    const scroll = less ? 0 : state.distance
    for (const s of scenery) {
      const x = ((((s.x - scroll * s.layer) % SCENERY_SPAN) + SCENERY_SPAN) % SCENERY_SPAN) - 240
      if (x > W + 20) continue
      if (s.kind === 'token') {
        text(c, s.text, x, s.y, 44, s.color, 'left')
      } else {
        const h = ROAD_TOP - s.y + 12
        roundRect(c, x, s.y, s.w, h, 12)
        c.fillStyle = s.color
        c.fill()
        c.lineWidth = 4
        c.strokeStyle = NAVY
        c.stroke()
        // A puzzle-block bump and two "lines of code".
        c.fillStyle = s.color
        roundRect(c, x + 16, s.y - 9, 30, 14, 5)
        c.fill()
        c.stroke()
        c.fillRect(x + 18, s.y + 2, 26, 6)
        c.fillStyle = 'rgba(255,255,255,0.8)'
        roundRect(c, x + 14, s.y + 16, s.w * 0.55, 8, 4)
        c.fill()
        if (h > 50) {
          roundRect(c, x + 14, s.y + 32, s.w * 0.35, 8, 4)
          c.fill()
        }
      }
    }
  }

  function drawRoad(c: CanvasRenderingContext2D): void {
    c.fillStyle = '#2f3f9a'
    c.fillRect(0, ROAD_TOP, W, ROAD_BOTTOM - ROAD_TOP)
    c.fillStyle = 'rgba(255,255,255,0.05)'
    c.fillRect(0, ROAD_TOP + LANE_H, W, LANE_H)
    // Scrolling dashes between lanes.
    const dash = 120
    const off = state.distance % dash
    c.fillStyle = 'rgba(255,255,255,0.85)'
    for (let l = 1; l < 3; l++) {
      const y = ROAD_TOP + LANE_H * l
      for (let x = -off; x < W; x += dash) {
        roundRect(c, x, y - 4, 62, 8, 4)
        c.fill()
      }
    }
    // Chunky kerbs.
    for (const y of [ROAD_TOP - 8, ROAD_BOTTOM - 4]) {
      c.fillStyle = NAVY
      c.fillRect(0, y, W, 14)
      c.fillStyle = GOLD
      const k = 80
      for (let x = -(state.distance % k); x < W; x += k) c.fillRect(x, y + 3, k / 2, 8)
    }
    // Ground strip under the road.
    c.fillStyle = GREEN
    c.fillRect(0, ROAD_BOTTOM + 10, W, H - ROAD_BOTTOM - 10)
    c.fillStyle = 'rgba(27,35,80,0.14)'
    c.fillRect(0, ROAD_BOTTOM + 10, W, 6)
  }

  function drawEntity(c: CanvasRenderingContext2D, e: RushEntity): void {
    const x = PLAYER_X + (e.x - state.distance)
    if (x < -80 || x > W + 80) return
    const y = laneY(e.laneF)
    if (e.kind === 'star') {
      const bob = less ? 0 : Math.sin(clock * 5 + e.id) * 4
      const rot = less ? 0 : Math.sin(clock * 3 + e.id) * 0.25
      drawStar(c, x, y + bob, 20, rot)
    } else {
      drawBug(c, x, y, less ? 0.6 : clock * 9 + e.id)
    }
  }

  function drawPlayer(c: CanvasRenderingContext2D): void {
    const dashing = state.dashLeft > 0 || state.rocketLeft > 0
    const slowed = state.slowLeft > 0 && !dashing
    const running = phase === 'race'
    const bob = less || !running ? 0 : Math.sin(clock * (slowed ? 7 : 14)) * 3
    const x = PLAYER_X
    const y = playerY + bob
    c.fillStyle = 'rgba(15,22,60,0.3)'
    c.beginPath()
    c.ellipse(x, playerY + 32, 30, 8, 0, 0, Math.PI * 2)
    c.fill()
    if (dashing && running) {
      // Speed streaks and a little flame behind the buddy.
      c.lineCap = 'round'
      for (let i = 0; i < 4; i++) {
        const len = 50 + ((i * 37) % 40) + (less ? 0 : Math.sin(clock * 30 + i) * 10)
        c.strokeStyle = i % 2 ? GOLD : WHITE
        c.lineWidth = 6
        c.beginPath()
        c.moveTo(x - 40, y - 24 + i * 15)
        c.lineTo(x - 40 - len, y - 24 + i * 15)
        c.stroke()
      }
      c.fillStyle = state.rocketLeft > 0 ? '#ff8a3d' : GOLD
      c.strokeStyle = NAVY
      c.lineWidth = 4
      c.lineJoin = 'round'
      c.beginPath()
      c.moveTo(x - 30, y - 14)
      c.lineTo(x - 62, y)
      c.lineTo(x - 30, y + 14)
      c.closePath()
      c.fill()
      c.stroke()
    }
    try {
      c.drawImage(opts.buddy, x - 32, y - 36, 64, 64)
    } catch {
      roundRect(c, x - 28, y - 32, 56, 56, 14)
      c.fillStyle = GOLD
      c.fill()
      c.lineWidth = 4
      c.strokeStyle = NAVY
      c.stroke()
    }
    if (state.shields > 0 || shieldPop > 0) {
      const grow = shieldPop > 0 ? 1 + (0.4 - shieldPop) * 1.2 : 1
      c.globalAlpha = state.shields > 0 ? 1 : shieldPop / 0.4
      c.beginPath()
      c.arc(x, y - 4, 44 * grow, 0, Math.PI * 2)
      c.fillStyle = 'rgba(143,214,255,0.22)'
      c.fill()
      c.lineWidth = 4
      c.strokeStyle = WHITE
      c.stroke()
      c.globalAlpha = 1
    }
    if (slowed) {
      // Dizzy little marks while the buddy shakes off a bug.
      for (let i = 0; i < 3; i++) {
        const a = (less ? 0 : clock * 6) + (i * Math.PI * 2) / 3
        drawStar(c, x + Math.cos(a) * 26, y - 46 + Math.sin(a) * 7, 7, a)
      }
    }
  }

  function drawButtons(c: CanvasRenderingContext2D): void {
    for (const b of BUTTONS) {
      const down = pressed[b.id] > 0
      const ready = state.dashCooldown <= 0 && state.dashLeft <= 0
      c.beginPath()
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2)
      c.fillStyle = b.id === 'dash' ? (ready ? 'rgba(255,201,40,0.92)' : 'rgba(255,255,255,0.4)') : 'rgba(255,255,255,0.72)'
      if (down) c.fillStyle = WHITE
      c.fill()
      c.lineWidth = 5
      c.strokeStyle = NAVY
      c.stroke()
      if (b.id === 'dash') {
        if (!ready) {
          const frac = 1 - state.dashCooldown / RUSH.dashCooldown
          c.beginPath()
          c.arc(b.x, b.y, b.r - 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac)
          c.lineWidth = 8
          c.strokeStyle = GOLD
          c.lineCap = 'butt'
          c.stroke()
        }
        text(c, 'DASH', b.x, b.y - 4, 24, NAVY, 'center')
        text(c, 'Space', b.x, b.y + 20, 13, NAVY, 'center')
      } else {
        const dir = b.id === 'up' ? -1 : 1
        c.beginPath()
        c.moveTo(b.x, b.y + dir * 22)
        c.lineTo(b.x - 22, b.y - dir * 12)
        c.lineTo(b.x + 22, b.y - dir * 12)
        c.closePath()
        c.fillStyle = NAVY
        c.fill()
      }
    }
  }

  function drawHud(c: CanvasRenderingContext2D): void {
    c.fillStyle = NAVY
    c.fillRect(0, 0, W, HUD_H)
    c.fillStyle = GOLD
    c.fillRect(0, HUD_H - 4, W, 4)
    const mid = (HUD_H - 4) / 2
    // Time left.
    const leftS = Math.max(0, seconds - state.time)
    const shown = Math.ceil(leftS - 1e-6)
    c.beginPath()
    c.arc(34, mid, 17, 0, Math.PI * 2)
    c.fillStyle = WHITE
    c.fill()
    c.strokeStyle = leftS <= 5 && phase === 'race' ? RED : SKY_DEEP
    c.lineWidth = 4
    c.stroke()
    c.strokeStyle = NAVY
    c.lineWidth = 3
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(34, mid)
    c.lineTo(34, mid - 10)
    c.moveTo(34, mid)
    c.lineTo(41, mid + 3)
    c.stroke()
    text(c, `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}`, 60, mid + 1, 30, leftS <= 5 && phase === 'race' ? '#ff8f9b' : WHITE)
    // Score.
    text(c, 'SCORE', 196, mid + 2, 15, SKY, 'left')
    text(c, String(state.score), 256, mid + 1, 32, GOLD, 'left')
    // Stars.
    drawStar(c, 420, mid, 15, 0)
    text(c, `× ${state.stars}`, 444, mid + 1, 26, WHITE, 'left')
    // Bugs smashed.
    c.save()
    c.translate(556, mid)
    c.scale(0.42, 0.42)
    drawBug(c, 0, 0, 0.6)
    c.restore()
    text(c, `× ${state.smashed}`, 582, mid + 1, 26, WHITE, 'left')
    // Shields.
    for (let i = 0; i < shieldMax; i++) drawShieldIcon(c, 690 + i * 30, mid, 13, i < state.shields)
    // Dash meter.
    const ready = state.dashCooldown <= 0 && state.dashLeft <= 0
    const frac = ready ? 1 : 1 - state.dashCooldown / RUSH.dashCooldown
    text(c, 'DASH', 794, mid + 2, 15, SKY, 'left')
    roundRect(c, 842, mid - 10, 102, 20, 10)
    c.fillStyle = 'rgba(255,255,255,0.18)'
    c.fill()
    if (frac > 0.04) {
      roundRect(c, 842, mid - 10, 102 * frac, 20, 10)
      c.fillStyle = ready ? GREEN : GOLD
      c.fill()
    }
    roundRect(c, 842, mid - 10, 102, 20, 10)
    c.lineWidth = 3
    c.strokeStyle = WHITE
    c.stroke()
    // Delivery progress along the bottom.
    const p = Math.min(1, state.time / seconds)
    const bx = 250
    const bw = 460
    const by = ROAD_BOTTOM + 28
    roundRect(c, bx, by, bw, 18, 9)
    c.fillStyle = WHITE
    c.fill()
    if (p > 0.03) {
      roundRect(c, bx, by, bw * p, 18, 9)
      c.fillStyle = SKY_DEEP
      c.fill()
    }
    roundRect(c, bx, by, bw, 18, 9)
    c.lineWidth = 4
    c.strokeStyle = NAVY
    c.stroke()
    text(c, `UPDATE ${Math.floor(p * 100)}%`, bx - 14, by + 10, 16, NAVY, 'right')
    text(c, 'DELIVERED', bx + bw + 14, by + 10, 16, NAVY, 'left')
  }

  function drawOverlay(c: CanvasRenderingContext2D): void {
    const cx = W / 2
    const cy = (ROAD_TOP + ROAD_BOTTOM) / 2
    if (phase === 'count') {
      const n = Math.max(1, Math.ceil(countLeft / COUNT_STEP))
      const within = 1 - (countLeft / COUNT_STEP - (n - 1))
      const size = less ? 150 : 150 + (1 - Math.min(1, within * 3)) * 50
      text(c, String(n), cx, cy, size, GOLD, 'center', NAVY)
      text(c, 'Get ready to deliver the update!', cx, cy + 112, 26, WHITE, 'center', NAVY)
    } else if (phase === 'race' && goLeft > 0) {
      text(c, 'GO!', cx, cy, 130, GREEN, 'center', NAVY)
    } else if (phase === 'over') {
      c.fillStyle = 'rgba(27,35,80,0.55)'
      c.fillRect(0, HUD_H, W, H - HUD_H)
      const timeUp = state.over
      text(c, timeUp ? 'UPDATE DELIVERED!' : 'RACE STOPPED', cx, cy - 26, 62, GOLD, 'center', NAVY)
      text(c, `Score ${state.score}`, cx, cy + 44, 40, WHITE, 'center', NAVY)
    }
  }

  function draw(): void {
    if (!ctx) return
    const c = ctx
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.globalAlpha = 1
    c.clearRect(0, 0, W, H)
    c.save()
    if (!less && shake > 0) {
      const m = shake * 22
      c.translate(Math.sin(clock * 90) * m, Math.cos(clock * 70) * m * 0.6)
    }
    drawBackground(c)
    drawRoad(c)
    for (const e of state.entities) if (e.kind === 'star') drawEntity(c, e)
    for (const e of state.entities) if (e.kind === 'bug') drawEntity(c, e)
    drawPlayer(c)
    for (const s of sparks) {
      c.globalAlpha = Math.max(0, 1 - s.age / 0.45)
      c.fillStyle = s.color
      c.beginPath()
      c.arc(s.x, s.y, 5, 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 1
    for (const p of popups) {
      c.globalAlpha = Math.max(0, 1 - p.age / 0.9)
      text(c, p.text, p.x, p.y - (less ? 0 : p.age * 50), 24, p.color, 'left', NAVY)
    }
    c.globalAlpha = 1
    c.restore()
    if (!less && flash > 0) {
      c.fillStyle = `rgba(226,57,75,${(flash / 0.3) * 0.3})`
      c.fillRect(0, HUD_H, W, H - HUD_H)
    }
    if (state.slowLeft > 0 && phase === 'race') {
      // A steady red frame says "slowed" without any flashing.
      c.lineWidth = 10
      c.strokeStyle = RED
      c.strokeRect(5, HUD_H + 5, W - 10, H - HUD_H - 10)
    }
    drawButtons(c)
    drawHud(c)
    drawOverlay(c)
  }

  function frame(ts: number): void {
    if (finished) return
    raf = requestAnimationFrame(frame)
    if (document.hidden) {
      last = -1
      return
    }
    const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, (ts - last) / 1000))
    last = ts
    advance(dt)
    if (state.over) {
      finish(true)
      return
    }
    draw()
  }

  draw()
  raf = requestAnimationFrame(frame)

  return {
    done,
    stop: () => finish(false),
  }
}

export const rush: ArcadeGame = {
  id: 'rush',
  name: 'Bug Dash',
  icon: '🐞',
  how: 'Race down the code highway to deliver your app update: grab stars, dodge the bugs, or dash to smash them!',
  controls: ['↑ ↓ or W S change lane', 'Space dash'],
  play,
}

/** Score cap per second of race, for the server-side check (score ≤ seconds × this). */
export const rushMaxPerSecond = RUSH.maxPerSecond
