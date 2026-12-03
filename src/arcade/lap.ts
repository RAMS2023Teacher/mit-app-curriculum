/** Launch Lap: canvas, input and drawing. Every rule lives in lap.sim.ts. */

import type { ArcadeGame, GameOptions, GameResult } from './types'
import { createSim, track, FEATURE_COUNT, HEIGHT, MAX_CHARGES, ROAD_HALF, WIDTH } from './lap.sim'
import type { SimEvent, SimInput, SimState } from './lap.sim'

const NAVY = '#1b2350'
const GOLD = '#ffc928'
const GREEN = '#33c95a'
const RED = '#e2394b'
const ROAD = '#f6f1e3'
const GROUND = '#bfe8c8'
const FONT = 'sans-serif'

interface Button {
  id: 'left' | 'right' | 'boost'
  x: number
  y: number
  r: number
}
const BUTTONS: Button[] = [
  { id: 'left', x: 48, y: 492, r: 38 },
  { id: 'right', x: 134, y: 492, r: 38 },
  { id: 'boost', x: 908, y: 488, r: 42 },
]

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function loopPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath()
  for (let d = 0; d < track.length; d += 4) {
    const p = track.pointAt(d)
    if (d === 0) ctx.moveTo(p.x, p.y)
    else ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
}

/** A strip of road between two distances and two lateral offsets. */
function stripPath(ctx: CanvasRenderingContext2D, s0: number, s1: number, l0: number, l1: number): void {
  ctx.beginPath()
  const steps = Math.max(1, Math.ceil((s1 - s0) / 6))
  for (let i = 0; i <= steps; i++) {
    const p = track.posAt(s0 + ((s1 - s0) * i) / steps, l0)
    if (i === 0) ctx.moveTo(p.x, p.y)
    else ctx.lineTo(p.x, p.y)
  }
  for (let i = steps; i >= 0; i--) {
    const p = track.posAt(s0 + ((s1 - s0) * i) / steps, l1)
    ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
}

/** Everything that never changes during a race, drawn once. */
function drawBackdrop(ctx: CanvasRenderingContext2D, st: SimState): void {
  ctx.fillStyle = GROUND
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  // Soft dots on the grass.
  ctx.fillStyle = '#aadfb6'
  for (let i = 0; i < 70; i++) {
    const x = (i * 197.3) % WIDTH
    const y = (i * 113.7 + (i % 5) * 31) % HEIGHT
    ctx.beginPath()
    ctx.arc(x, y, 5 + (i % 4) * 2, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  loopPath(ctx)
  ctx.strokeStyle = '#8fd3a2'
  ctx.lineWidth = ROAD_HALF * 2 + 40
  ctx.stroke()
  ctx.strokeStyle = NAVY
  ctx.lineWidth = ROAD_HALF * 2 + 10
  ctx.stroke()
  ctx.strokeStyle = ROAD
  ctx.lineWidth = ROAD_HALF * 2
  ctx.stroke()
  // Dashed centre line, like the dotted line on a roadmap.
  ctx.setLineDash([14, 16])
  ctx.lineCap = 'butt'
  ctx.strokeStyle = '#d9d2bd'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.setLineDash([])

  // Tech debt: dark sticky patches.
  for (const d of st.debts) {
    stripPath(ctx, d.s0, d.s1, d.l0, d.l1)
    ctx.fillStyle = '#4a4268'
    ctx.fill()
    ctx.strokeStyle = NAVY
    ctx.lineWidth = 3
    ctx.stroke()
    const mid = (d.l0 + d.l1) / 2
    ctx.fillStyle = '#322c4c'
    let k = 0
    for (let s = d.s0 + 14; s < d.s1 - 8; s += 22) {
      const p = track.posAt(s, mid + (k % 2 === 0 ? -8 : 8))
      ctx.beginPath()
      ctx.arc(p.x, p.y, 5 + (k % 3), 0, Math.PI * 2)
      ctx.fill()
      k++
    }
    const c = track.posAt((d.s0 + d.s1) / 2, mid)
    ctx.fillStyle = '#cfc8ea'
    ctx.font = `bold 10px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('TECH DEBT', c.x, c.y)
  }

  // Checkered start line.
  const CELLS = 8
  const cell = (ROAD_HALF * 2) / CELLS
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < CELLS; i++) {
      const s0 = -cell + row * cell
      stripPath(ctx, s0, s0 + cell, -ROAD_HALF + i * cell, -ROAD_HALF + (i + 1) * cell)
      ctx.fillStyle = (i + row) % 2 === 0 ? NAVY : '#ffffff'
      ctx.fill()
    }
  }
}

function drawButton(ctx: CanvasRenderingContext2D, b: Button, down: boolean, ready: boolean): void {
  ctx.save()
  ctx.globalAlpha = down ? 0.95 : 0.8
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
  ctx.fillStyle = b.id === 'boost' ? (ready ? GOLD : '#e8e3d2') : '#ffffff'
  if (down) ctx.fillStyle = b.id === 'boost' ? '#ffdf73' : '#dfe6ff'
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = NAVY
  ctx.stroke()
  ctx.fillStyle = NAVY
  if (b.id === 'boost') {
    ctx.font = `bold 15px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('BOOST', b.x, b.y)
  } else {
    const dir = b.id === 'left' ? -1 : 1
    ctx.beginPath()
    ctx.moveTo(b.x + dir * 16, b.y)
    ctx.lineTo(b.x - dir * 10, b.y - 16)
    ctx.lineTo(b.x - dir * 10, b.y + 16)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawCup(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, full: boolean): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.lineWidth = 2.5
  ctx.strokeStyle = NAVY
  ctx.beginPath()
  ctx.arc(8, 0, 5, -Math.PI / 2, Math.PI / 2)
  ctx.stroke()
  roundRect(ctx, -8, -9, 16, 18, 4)
  ctx.fillStyle = full ? '#ffffff' : '#d5d9e6'
  ctx.fill()
  ctx.stroke()
  if (full) {
    ctx.fillStyle = '#8a5a34'
    ctx.fillRect(-5.5, -6.5, 11, 5)
  }
  ctx.restore()
}

function drawShield(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath()
  ctx.moveTo(x, y - 9 * s)
  ctx.lineTo(x + 8 * s, y - 6 * s)
  ctx.lineTo(x + 7 * s, y + 3 * s)
  ctx.lineTo(x, y + 10 * s)
  ctx.lineTo(x - 7 * s, y + 3 * s)
  ctx.lineTo(x - 8 * s, y - 6 * s)
  ctx.closePath()
  ctx.fillStyle = '#5db7ff'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = NAVY
  ctx.stroke()
}

function play(canvas: HTMLCanvasElement, opts: GameOptions): { done: Promise<GameResult>; stop: () => void } {
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const maybeCtx = canvas.getContext('2d')
  const seconds = opts.seconds > 0 ? opts.seconds : 45
  const sim = createSim({
    seconds,
    powerups: opts.powerups ?? {},
    seed: Math.floor(Math.random() * 0x7fffffff),
  })
  const st = sim.state
  const calm = !!opts.lessMotion

  let resolveDone: (r: GameResult) => void = () => {}
  const done = new Promise<GameResult>((resolve) => {
    resolveDone = resolve
  })
  if (!maybeCtx) {
    resolveDone(sim.result())
    return { done, stop: () => {} }
  }
  const ctx: CanvasRenderingContext2D = maybeCtx

  const backdrop = document.createElement('canvas')
  backdrop.width = WIDTH
  backdrop.height = HEIGHT
  const bctx = backdrop.getContext('2d')
  if (bctx) drawBackdrop(bctx, st)

  const sfx = (name: SimEvent): void => {
    try {
      opts.sfx(name)
    } catch {
      /* a sound must never break the race */
    }
  }

  // ---------- input ----------
  const keys = { left: false, right: false }
  const pointers = new Map<number, Button['id']>()
  let boostQueued = false
  let boostHeld = false

  const buttonAt = (e: PointerEvent): Button['id'] | null => {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return null
    const x = ((e.clientX - r.left) / r.width) * WIDTH
    const y = ((e.clientY - r.top) / r.height) * HEIGHT
    for (const b of BUTTONS) {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 12) return b.id
    }
    return null
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const k = e.key
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = true
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = true
    else if (k === ' ' || k === 'Spacebar') {
      if (!e.repeat) boostQueued = true
    } else return
    e.preventDefault()
  }
  const onKeyUp = (e: KeyboardEvent): void => {
    const k = e.key
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false
  }
  const onBlur = (): void => {
    keys.left = false
    keys.right = false
    pointers.clear()
  }
  const onPointerDown = (e: PointerEvent): void => {
    const id = buttonAt(e)
    if (!id) return
    e.preventDefault()
    pointers.set(e.pointerId, id)
    if (id === 'boost') boostQueued = true
  }
  const onPointerMove = (e: PointerEvent): void => {
    if (!pointers.has(e.pointerId)) return
    const id = buttonAt(e)
    // Sliding a thumb between the two arrows swaps direction; sliding off lets go.
    if (id && id !== 'boost' && pointers.get(e.pointerId) !== 'boost') pointers.set(e.pointerId, id)
    else if (!id) pointers.delete(e.pointerId)
  }
  const onPointerUp = (e: PointerEvent): void => {
    pointers.delete(e.pointerId)
  }
  const onContext = (e: Event): void => e.preventDefault()

  const oldTouchAction = canvas.style.touchAction
  canvas.style.touchAction = 'none'
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('contextmenu', onContext)

  const held = (id: Button['id']): boolean => {
    for (const v of pointers.values()) if (v === id) return true
    return false
  }

  // ---------- loop ----------
  let raf = 0
  let last = 0
  let ended = false
  let countdown = 3
  let goT = 0
  let shake = 0
  let lapFlash = 0
  let clock = 0
  const sparks: Spark[] = []

  const onVisibility = (): void => {
    last = 0
  }
  document.addEventListener('visibilitychange', onVisibility)

  const cleanup = (): void => {
    cancelAnimationFrame(raf)
    raf = 0
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', onBlur)
    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    canvas.removeEventListener('contextmenu', onContext)
    document.removeEventListener('visibilitychange', onVisibility)
    canvas.style.touchAction = oldTouchAction
  }
  const finish = (): void => {
    if (ended) return
    ended = true
    cleanup()
    resolveDone(sim.result())
  }

  const burst = (x: number, y: number, color: string, n: number): void => {
    if (calm) n = Math.min(n, 4)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const v = 40 + Math.random() * 90
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, color })
    }
  }

  const drawKart = (): void => {
    const p = track.posAt(st.s, st.lat)
    const v = track.dirAt(st.s)
    let angle = Math.atan2(v.y, v.x)
    if (st.spinT > 0 && !calm) angle += (1 - st.spinT) * Math.PI * 4
    const boosting = st.boostT > 0 || st.padT > 0
    ctx.save()
    ctx.translate(p.x, p.y)
    // Shadow.
    ctx.fillStyle = 'rgba(27,35,80,0.22)'
    ctx.beginPath()
    ctx.ellipse(2, 5, 27, 20, angle, 0, Math.PI * 2)
    ctx.fill()
    ctx.rotate(angle)
    // Flame out the back while boosting.
    if (boosting) {
      const len = calm ? 22 : 18 + Math.random() * 12
      ctx.beginPath()
      ctx.moveTo(-24, -9)
      ctx.lineTo(-24 - len, 0)
      ctx.lineTo(-24, 9)
      ctx.closePath()
      ctx.fillStyle = st.boostT > 0 ? '#ff8a2a' : '#5db7ff'
      ctx.fill()
      ctx.lineWidth = 2.5
      ctx.strokeStyle = NAVY
      ctx.stroke()
    }
    // Wheels.
    ctx.fillStyle = NAVY
    for (const [wx, wy] of [
      [-17, -21],
      [-17, 15],
      [13, -21],
      [13, 15],
    ]) {
      roundRect(ctx, wx, wy, 13, 6, 2.5)
      ctx.fill()
    }
    // Body.
    roundRect(ctx, -25, -16, 52, 32, 11)
    ctx.fillStyle = RED
    ctx.fill()
    ctx.lineWidth = 3.5
    ctx.strokeStyle = NAVY
    ctx.stroke()
    roundRect(ctx, 16, -11, 8, 22, 4)
    ctx.fillStyle = GOLD
    ctx.fill()
    ctx.lineWidth = 2
    ctx.stroke()
    // The App Buddy rides on top, head toward the front.
    ctx.save()
    ctx.rotate(Math.PI / 2)
    try {
      ctx.drawImage(opts.buddy, -22, -22, 44, 44)
    } catch {
      ctx.fillStyle = GOLD
      ctx.beginPath()
      ctx.arc(0, 0, 14, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
    ctx.restore()

    // Shield bubble and spin-out marker are drawn unrotated.
    if (st.shields > 0) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 33, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(93,183,255,0.9)'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    if (st.spinT > 0) {
      ctx.font = `bold 16px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 4
      ctx.strokeStyle = '#ffffff'
      ctx.strokeText('BUG!', p.x, p.y - 38)
      ctx.fillStyle = RED
      ctx.fillText('BUG!', p.x, p.y - 38)
    } else if (st.offRoad || st.onDebt) {
      ctx.font = `bold 12px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 4
      ctx.strokeStyle = '#ffffff'
      ctx.strokeText('SLOW', p.x, p.y - 36)
      ctx.fillStyle = NAVY
      ctx.fillText('SLOW', p.x, p.y - 36)
    }
  }

  const drawParts = (): void => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // Feature checkpoints: a bar across the road with a flag on the outside.
    for (let i = 0; i < FEATURE_COUNT; i++) {
      const f = st.featureList[i]
      const on = st.lit[i]
      const a = track.posAt(f.s, -ROAD_HALF)
      const b = track.posAt(f.s, ROAD_HALF)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.strokeStyle = NAVY
      ctx.lineWidth = 9
      ctx.stroke()
      ctx.strokeStyle = on ? GREEN : '#c9cede'
      ctx.lineWidth = 4.5
      ctx.stroke()
      for (const q of [a, b]) {
        ctx.beginPath()
        ctx.arc(q.x, q.y, 7, 0, Math.PI * 2)
        ctx.fillStyle = on ? GREEN : '#ffffff'
        ctx.fill()
        ctx.lineWidth = 3
        ctx.strokeStyle = NAVY
        ctx.stroke()
      }
      const t = track.posAt(f.s, -(ROAD_HALF + 24))
      ctx.font = `bold 11px ${FONT}`
      const w = ctx.measureText(f.name).width + 12
      roundRect(ctx, t.x - w / 2, t.y - 9, w, 18, 7)
      ctx.fillStyle = on ? GREEN : '#ffffff'
      ctx.fill()
      ctx.lineWidth = 2.5
      ctx.strokeStyle = NAVY
      ctx.stroke()
      ctx.fillStyle = NAVY
      ctx.fillText(f.name, t.x, t.y + 0.5)
    }

    // Start label: the version goes up with every lap.
    const sp = track.posAt(0, -(ROAD_HALF + 26))
    ctx.font = `bold 14px ${FONT}`
    const label = `v${st.laps + 1}.0`
    const lw = ctx.measureText(label).width + 16
    roundRect(ctx, sp.x - lw / 2, sp.y - 11, lw, 22, 8)
    ctx.fillStyle = GOLD
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = NAVY
    ctx.stroke()
    ctx.fillStyle = NAVY
    ctx.fillText(label, sp.x, sp.y + 1)

    // Event pads: chevrons pointing along the road.
    for (const p of st.pads) {
      const armed = st.dist - p.usedAt >= track.length / 2
      const c = track.posAt(p.s, p.l)
      const v = track.dirAt(p.s)
      ctx.save()
      ctx.translate(c.x, c.y)
      ctx.rotate(Math.atan2(v.y, v.x))
      ctx.globalAlpha = armed ? 1 : 0.35
      roundRect(ctx, -16, -17, 32, 34, 7)
      ctx.fillStyle = '#5db7ff'
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = NAVY
      ctx.stroke()
      ctx.lineWidth = 4
      ctx.strokeStyle = '#ffffff'
      ctx.lineJoin = 'round'
      for (const ox of [-7, 3]) {
        ctx.beginPath()
        ctx.moveTo(ox, -9)
        ctx.lineTo(ox + 8, 0)
        ctx.lineTo(ox, 9)
        ctx.stroke()
      }
      ctx.restore()
    }

    for (const c of st.cups) {
      if (c.taken) continue
      const p = track.posAt(c.s, c.l)
      ctx.beginPath()
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2)
      ctx.fillStyle = GOLD
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = NAVY
      ctx.stroke()
      drawCup(ctx, p.x - 1.5, p.y, 0.78, true)
    }

    for (const b of st.bugs) {
      if (b.gone) continue
      const p = track.posAt(b.s, b.l)
      ctx.strokeStyle = NAVY
      ctx.lineWidth = 2.5
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.moveTo(p.x - 15, p.y + i * 7 - 2)
        ctx.lineTo(p.x + 15, p.y + i * 7 + 2)
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, 11, 13, 0, 0, Math.PI * 2)
      ctx.fillStyle = RED
      ctx.fill()
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(p.x, p.y - 12)
      ctx.lineTo(p.x, p.y + 13)
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      for (const ox of [-4.5, 4.5]) {
        ctx.beginPath()
        ctx.arc(p.x + ox, p.y - 5, 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = NAVY
      for (const ox of [-4.5, 4.5]) {
        ctx.beginPath()
        ctx.arc(p.x + ox, p.y - 5, 1.4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  const drawHud = (): void => {
    // The panel sits in the middle of the loop, so it never hides the road.
    const x = 292
    const y = 152
    const w = 376
    const h = 168
    roundRect(ctx, x, y, w, h, 18)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = NAVY
    ctx.stroke()

    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = NAVY
    ctx.textAlign = 'left'
    ctx.font = `bold 13px ${FONT}`
    ctx.fillText('TIME', x + 20, y + 28)
    ctx.fillText('SCORE', x + 138, y + 28)
    ctx.fillText('LAPS', x + 296, y + 28)
    const left = Math.max(0, st.seconds - st.time)
    ctx.font = `bold 38px ${FONT}`
    ctx.fillStyle = left <= 5 && !st.finished ? RED : NAVY
    ctx.fillText(String(Math.ceil(left - 1e-6)), x + 20, y + 66)
    ctx.fillStyle = NAVY
    ctx.fillText(String(st.score), x + 138, y + 66)
    ctx.fillText(String(st.laps), x + 296, y + 66)

    // Features lit this lap.
    ctx.font = `bold 13px ${FONT}`
    ctx.fillText('FEATURES', x + 20, y + 98)
    for (let i = 0; i < FEATURE_COUNT; i++) {
      ctx.beginPath()
      ctx.arc(x + 122 + i * 30, y + 93, 10, 0, Math.PI * 2)
      ctx.fillStyle = st.lit[i] ? GREEN : '#e3e6f0'
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = NAVY
      ctx.stroke()
    }

    ctx.fillStyle = NAVY
    ctx.fillText('BOOST', x + 20, y + 140)
    for (let i = 0; i < MAX_CHARGES; i++) drawCup(ctx, x + 96 + i * 34, y + 135, 1.1, i < st.charges)
    ctx.fillStyle = NAVY
    ctx.font = `bold 13px ${FONT}`
    ctx.fillText('SHIELD', x + 212, y + 140)
    if (st.shields > 0) {
      for (let i = 0; i < st.shields; i++) drawShield(ctx, x + 284 + i * 26, y + 135, 1.1)
    } else {
      ctx.fillStyle = '#9aa0b8'
      ctx.fillText('none', x + 274, y + 140)
    }
  }

  const drawBanner = (text: string, color: string): void => {
    ctx.font = `bold 96px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 16
    ctx.strokeStyle = NAVY
    ctx.strokeText(text, WIDTH / 2, 236)
    ctx.fillStyle = color
    ctx.fillText(text, WIDTH / 2, 236)
  }

  const draw = (): void => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.save()
    if (shake > 0 && !calm) ctx.translate((Math.random() - 0.5) * 8 * shake, (Math.random() - 0.5) * 8 * shake)
    ctx.drawImage(backdrop, 0, 0)
    drawParts()
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.fillStyle = s.color
      ctx.fillRect(s.x - 3, s.y - 3, 6, 6)
    }
    ctx.globalAlpha = 1
    drawKart()
    ctx.restore()

    drawHud()
    drawButton(ctx, BUTTONS[0], keys.left || held('left'), false)
    drawButton(ctx, BUTTONS[1], keys.right || held('right'), false)
    drawButton(ctx, BUTTONS[2], boostHeld || held('boost'), st.charges > 0)

    if (countdown > 0) drawBanner(String(Math.ceil(countdown)), GOLD)
    else if (st.finished) drawBanner('TIME!', GOLD)
    else if (goT > 0) drawBanner('GO!', GREEN)
    else if (lapFlash > 0) {
      ctx.font = `bold 30px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 8
      ctx.strokeStyle = NAVY
      const msg = `LAP ${st.laps}!  v${st.laps + 1}.0 SHIPPED  +300`
      ctx.strokeText(msg, WIDTH / 2, 352)
      ctx.fillStyle = GOLD
      ctx.fillText(msg, WIDTH / 2, 352)
    }
  }

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame)
    if (document.hidden) {
      last = 0
      return
    }
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0
    last = now
    clock += dt

    if (countdown > 0) {
      countdown -= dt
      if (countdown <= 0) goT = 0.7
      boostQueued = false
    } else if (!st.finished) {
      goT = Math.max(0, goT - dt)
      const left = keys.left || held('left')
      const right = keys.right || held('right')
      const input: SimInput = { steer: left === right ? 0 : left ? -1 : 1, boost: boostQueued }
      boostHeld = boostQueued
      boostQueued = false
      const before = { smashed: st.smashed, coffee: st.coffee }
      const events = sim.step(dt, input)
      const p = track.posAt(st.s, st.lat)
      for (const e of events) {
        sfx(e)
        if (e === 'hit') {
          shake = 1
          burst(p.x, p.y, RED, 10)
        } else if (e === 'shield') burst(p.x, p.y, '#5db7ff', 10)
        else if (e === 'lap') lapFlash = 1.6
      }
      if (st.smashed > before.smashed) burst(p.x, p.y, RED, 12)
      if (st.coffee > before.coffee) burst(p.x, p.y, GOLD, 6)
    }
    shake = Math.max(0, shake - dt * 3)
    lapFlash = Math.max(0, lapFlash - dt)
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.life -= dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      if (s.life <= 0) sparks.splice(i, 1)
    }
    draw()
    if (st.finished) finish()
  }

  draw()
  raf = requestAnimationFrame(frame)

  return { done, stop: finish }
}

export const lap: ArcadeGame = {
  id: 'lap',
  name: 'Launch Lap',
  icon: '🏎️',
  how: 'Race around the roadmap: light all 8 features and cross the start line to ship a lap, dodge tech debt and bugs, and grab coffee to boost.',
  controls: ['← → steer (or A D)', 'Space boost'],
  play,
}
