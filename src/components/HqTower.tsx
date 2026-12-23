import { useId } from 'react'
import type { ReactElement } from 'react'
import type { Company } from '../types'
import type { CompanyProgress } from '../lib/progress'
import type { Floor } from '../lib/hq'
import { floorsFor, hqSummary } from '../lib/hq'
import { getMarket } from '../game/markets'
import { LogoGlyph } from './Logo'
import '../styles/hq.css'

const INK = '#1b2350'
const GOLD = '#ffc928'
const GOLD_EDGE = '#c27c00'
const LIT = '#fff3a6'
const GLASS = '#cfeaff'

interface Geo {
  full: boolean
  W: number
  H: number
  ground: number
  floorH: number
  garage: { w: number; h: number }
  widths: [number, number, number]
  pent: { w: number; h: number }
  roof: { w: number; h: number }
  flagH: number
  top: number
  line: number
}

const FULL: Omit<Geo, 'H'> = {
  full: true,
  W: 360,
  ground: 34,
  floorH: 40,
  garage: { w: 256, h: 64 },
  widths: [204, 188, 172],
  pent: { w: 156, h: 50 },
  roof: { w: 132, h: 30 },
  flagH: 44,
  top: 50,
  line: 3,
}
const SMALL: Omit<Geo, 'H'> = {
  full: false,
  W: 120,
  ground: 8,
  floorH: 15,
  garage: { w: 98, h: 24 },
  widths: [78, 72, 66],
  pent: { w: 60, h: 19 },
  roof: { w: 50, h: 11 },
  flagH: 18,
  top: 8,
  line: 2,
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Where each level sits, bottom to top. The building gets narrower as it rises. */
function layout(base: Omit<Geo, 'H'>, kinds: Floor['kind'][]): { geo: Geo; boxes: Box[] } {
  const sizes = kinds.map((kind, i) => {
    if (kind === 'garage') return base.garage
    if (kind === 'penthouse') return base.pent
    if (kind === 'roof') return base.roof
    return { w: base.widths[i <= 5 ? 0 : i <= 8 ? 1 : 2], h: base.floorH }
  })
  const H = base.top + base.flagH + sizes.reduce((s, b) => s + b.h, 0) + base.ground
  let y = H - base.ground
  const boxes = sizes.map((s) => {
    y -= s.h
    return { x: (base.W - s.w) / 2, y, w: s.w, h: s.h }
  })
  return { geo: { ...base, H }, boxes }
}


// ---------------------------------------------------------------- floors

function Windows({ box, from, count, index, g }: { box: Box; from: number; count: number; index: number; g: Geo }) {
  const ww = g.full ? 14 : 6
  const wh = g.full ? 20 : 7
  const step = g.full ? 20 : 9
  const out: ReactElement[] = []
  for (let i = 0; i < count; i++) {
    const x = from - i * step - ww
    const y = box.y + (box.h - wh) / 2
    const lit = (i + index) % 4 !== 3
    out.push(
      <g key={i}>
        <rect x={x} y={y} width={ww} height={wh} rx={g.full ? 2 : 1} fill={lit ? LIT : GLASS} stroke={INK} strokeWidth={g.full ? 2 : 1} />
        {g.full && <path d={`M${x} ${y + wh / 2}H${x + ww}`} stroke={INK} strokeWidth="1.5" opacity="0.55" />}
      </g>,
    )
  }
  return <>{out}</>
}

function IconBadge({ box, icon }: { box: Box; icon: string }) {
  const cy = box.y + box.h / 2
  const r = Math.min(13, box.h / 2 - 3)
  return (
    <>
      <circle cx={box.x + 20} cy={cy} r={r} fill="#fff" stroke={INK} strokeWidth="2" />
      <text x={box.x + 20} y={cy + 0.5} fontSize={r * 1.15} textAnchor="middle" dominantBaseline="central">
        {icon}
      </text>
    </>
  )
}

function BuiltFloor({ floor, box, index, g }: { floor: Floor; box: Box; index: number; g: Geo }) {
  const { x, y, w, h } = box
  if (!g.full) {
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} rx="1.5" fill={floor.color} stroke={INK} strokeWidth={g.line} />
        <text x={x + 9} y={y + h / 2 + 0.5} fontSize="8.5" textAnchor="middle" dominantBaseline="central">
          {floor.icon}
        </text>
        <Windows box={box} from={x + w - 5} count={Math.floor((w - 24) / 9)} index={index} g={g} />
      </g>
    )
  }
  const nameW = floor.label.length * 7.3
  const count = Math.max(1, Math.min(4, Math.floor((w - 40 - nameW - 12) / 20)))
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="3" fill={floor.color} stroke={INK} strokeWidth={g.line} />
      <rect x={x + 2} y={y + 2} width={w - 4} height="4" fill="#fff" opacity="0.25" />
      <rect x={x + 2} y={y + h - 8} width={w - 4} height="6" fill="#000" opacity="0.15" />
      <Windows box={box} from={x + w - 10} count={count} index={index} g={g} />
      <IconBadge box={box} icon={floor.icon} />
      <text className="hq-room" x={x + 39} y={y + h / 2 + 1} dominantBaseline="central">
        {floor.label}
      </text>
    </g>
  )
}

function Crane({ box, g }: { box: Box; g: Geo }) {
  const s = g.full ? 1 : 0.42
  const mx = box.x + box.w - (g.full ? 17 : 6)
  const top = box.y - 46 * s
  const jibL = mx - 72 * s
  const hookX = mx - 54 * s
  const two = (d: string, wide: number, thin: number) => (
    <>
      <path d={d} stroke={INK} strokeWidth={wide} strokeLinecap="round" fill="none" />
      <path d={d} stroke={GOLD} strokeWidth={thin} strokeLinecap="round" fill="none" />
    </>
  )
  return (
    <g>
      {two(`M${mx} ${box.y + 2}V${top}`, g.full ? 8 : 4, g.full ? 4 : 2)}
      {two(`M${jibL} ${top}H${mx + 18 * s}`, g.full ? 8 : 4, g.full ? 4 : 2)}
      <path d={`M${mx} ${top - 14 * s}L${jibL + 10 * s} ${top}M${mx} ${top - 14 * s}L${mx + 16 * s} ${top}M${mx} ${top - 14 * s}V${top}`} stroke={INK} strokeWidth={g.full ? 2 : 1} fill="none" />
      <rect x={mx + 8 * s} y={top - 1} width={14 * s} height={12 * s} rx="1" fill="#5b678f" stroke={INK} strokeWidth={g.full ? 2 : 1} />
      <path d={`M${hookX} ${top}V${box.y - 18 * s}`} stroke={INK} strokeWidth={g.full ? 2 : 1} />
      <rect className="hq-load" x={hookX - 9 * s} y={box.y - 18 * s} width={18 * s} height={9 * s} rx="1" fill="#ff8a1f" stroke={INK} strokeWidth={g.full ? 2 : 1} />
    </g>
  )
}

function BuildingFloor({ box, g }: { box: Box; g: Geo }) {
  const { x, y, w, h } = box
  if (!g.full) {
    return <rect x={x} y={y} width={w} height={h} rx="1.5" fill={GOLD} fillOpacity="0.55" stroke={INK} strokeWidth="1.5" strokeDasharray="4 3" />
  }
  const zone = w >= 170 ? 26 : 14
  const brace = (zx: number) => (
    <g stroke={GOLD_EDGE} strokeWidth="2.5" fill="none" strokeLinecap="round">
      <path d={`M${zx} ${y - 8}V${y + h}M${zx + zone} ${y - 8}V${y + h}`} />
      <path d={`M${zx} ${y + 5}L${zx + zone} ${y + h - 5}M${zx + zone} ${y + 5}L${zx} ${y + h - 5}M${zx - 3} ${y + 3}H${zx + zone + 3}`} />
    </g>
  )
  const room = w - 2 * zone - 22
  const textW = Math.min(room, 118)
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="3" fill="#fff" fillOpacity="0.82" stroke={INK} strokeWidth="2.5" strokeDasharray="8 5" />
      {brace(x + 5)}
      {brace(x + w - 5 - zone)}
      <text className="hq-wip" x={x + w / 2} y={y + h / 2 + 1} textAnchor="middle" dominantBaseline="central" textLength={textW} lengthAdjust="spacingAndGlyphs">
        Under construction
      </text>
    </g>
  )
}

function PlannedFloor({ floor, box, g, night }: { floor: Floor; box: Box; g: Geo; night: boolean }) {
  const { x, y, w, h } = box
  const stroke = night ? '#dfe6ff' : INK
  return (
    <g opacity={night ? 0.6 : 0.42}>
      <rect x={x} y={y} width={w} height={h} rx={g.full ? 3 : 1.5} fill="#fff" fillOpacity="0.3" stroke={stroke} strokeWidth={g.full ? 1.8 : 1} strokeDasharray={g.full ? '3 5' : '2 3'} />
      {g.full && (
        <text x={x + w / 2} y={y + h / 2 + 1} fontSize="15" textAnchor="middle" dominantBaseline="central" opacity="0.75">
          {floor.icon}
        </text>
      )}
    </g>
  )
}

function Garage({ company, box, g }: { company: Company; box: Box; g: Geo }) {
  const { x, y, w, h } = box
  const market = getMarket((company as { market?: string }).market)
  const base = y + h
  if (!g.full) {
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} rx="1.5" fill="#aab3d4" stroke={INK} strokeWidth={g.line} />
        <rect x={x - 2} y={y - 3} width={w + 4} height="4" rx="1" fill="#5b678f" stroke={INK} strokeWidth="1.5" />
        <rect x={x + 6} y={base - 16} width="34" height="16" fill="#eef2fd" stroke={INK} strokeWidth="1.5" />
        <path d={`M${x + 6} ${base - 12}h34M${x + 6} ${base - 8}h34M${x + 6} ${base - 4}h34`} stroke={INK} strokeWidth="0.8" opacity="0.5" />
        <LogoGlyph logo={company.logo} size={17} x={x + 46} y={y + 4.5} />
        {market ? (
          <>
            <rect x={x + 68} y={y + 4} width="24" height="5" fill={market.color} stroke={INK} strokeWidth="1" />
            <text x={x + 80} y={y + 16} fontSize="9" textAnchor="middle" dominantBaseline="central">
              {market.icon}
            </text>
          </>
        ) : (
          <rect x={x + 71} y={y + 7} width="18" height="11" rx="1" fill={LIT} stroke={INK} strokeWidth="1.2" />
        )}
      </g>
    )
  }
  const doorX = x + 12
  const doorW = 74
  const doorH = 44
  const slats: string[] = []
  for (let sy = base - doorH + 7; sy < base - 2; sy += 7) slats.push(`M${doorX} ${sy}h${doorW}`)
  const shopX = x + 152
  const shopW = w - 152 - 10
  const stripes = 8
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="3" fill="#aab3d4" stroke={INK} strokeWidth={g.line} />
      {/* bricks */}
      <path d={`M${x + 2} ${y + 16}h${w - 4}M${x + 2} ${y + 32}h${w - 4}M${x + 2} ${y + 48}h${w - 4}`} stroke="#8d97bd" strokeWidth="2" />
      <rect x={x - 5} y={y - 7} width={w + 10} height="9" rx="2" fill="#5b678f" stroke={INK} strokeWidth={g.line} />
      {/* roll-up door */}
      <rect x={doorX - 4} y={base - doorH - 5} width={doorW + 8} height="7" rx="2" fill="#5b678f" stroke={INK} strokeWidth="2" />
      <rect x={doorX} y={base - doorH} width={doorW} height={doorH} fill="#eef2fd" stroke={INK} strokeWidth={g.line} />
      <path d={slats.join('')} stroke={INK} strokeWidth="1.5" opacity="0.45" />
      <rect x={doorX + doorW / 2 - 7} y={base - 9} width="14" height="4" rx="2" fill={INK} />
      {/* company sign */}
      <rect x={x + 96} y={y + 9} width="46" height="46" rx="6" fill="#fff" stroke={INK} strokeWidth={g.line} />
      <LogoGlyph logo={company.logo} size={36} x={x + 101} y={y + 14} />
      {/* shop front: the target market, or a plain window */}
      <rect x={shopX} y={y + 28} width={shopW} height="26" rx="2" fill={market ? '#fff' : LIT} stroke={INK} strokeWidth="2.5" />
      {market ? (
        <>
          <g>
            {Array.from({ length: stripes }, (_, i) => (
              <rect key={i} x={shopX - 4 + (i * (shopW + 8)) / stripes} y={y + 12} width={(shopW + 8) / stripes} height="14" fill={i % 2 ? '#fff' : market.color} />
            ))}
            <path
              d={`M${shopX - 4} ${y + 12}h${shopW + 8}v14${Array.from({ length: stripes }, () => `a${(shopW + 8) / stripes / 2} 3.5 0 0 1 ${-(shopW + 8) / stripes} 0`).join('')}z`}
              fill="none"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>
          <text className="hq-market" x={shopX + shopW / 2} y={y + 42} textAnchor="middle" dominantBaseline="central" {...(market.name.length > 11 ? { textLength: shopW - 8, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>
            {market.icon} {market.name}
          </text>
        </>
      ) : (
        <path d={`M${shopX + shopW / 2} ${y + 28}v26`} stroke={INK} strokeWidth="2" />
      )}
    </g>
  )
}

function Penthouse({ floor, box, g, gid }: { floor: Floor; box: Box; g: Geo; gid: string }) {
  const { x, y, w, h } = box
  if (!g.full) {
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} rx="1.5" fill={`url(#${gid}-glass)`} stroke={INK} strokeWidth={g.line} />
        <rect x={x - 2} y={y - 1} width={w + 4} height="4" rx="1" fill={GOLD} stroke={INK} strokeWidth="1.2" />
        <path d={`M${x + 22} ${y + 3}v${h - 3}M${x + 34} ${y + 3}v${h - 3}M${x + 46} ${y + 3}v${h - 3}`} stroke={INK} strokeWidth="1" opacity="0.6" />
        <text x={x + 10} y={y + h / 2 + 2} fontSize="9" textAnchor="middle" dominantBaseline="central">
          {floor.icon}
        </text>
      </g>
    )
  }
  const panes: string[] = []
  for (let px = x + 88; px < x + w - 8; px += 20) panes.push(`M${px} ${y + 7}V${y + h - 6}`)
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="3" fill={`url(#${gid}-glass)`} stroke={INK} strokeWidth={g.line} />
      <path d={panes.join('')} stroke={INK} strokeWidth="2" opacity="0.55" />
      <path d={`M${x + w - 58} ${y + h - 8}l22 -30M${x + w - 46} ${y + h - 8}l22 -30`} stroke="#fff" strokeWidth="4" opacity="0.7" strokeLinecap="round" />
      <rect x={x - 5} y={y - 3} width={w + 10} height="9" rx="3" fill={GOLD} stroke={INK} strokeWidth="2.5" />
      <rect x={x - 2} y={y + h - 6} width={w + 4} height="6" rx="2" fill={GOLD} stroke={INK} strokeWidth="2" />
      <circle cx={x - 2} cy={y - 6} r="5" fill={GOLD} stroke={INK} strokeWidth="2" />
      <circle cx={x + w + 2} cy={y - 6} r="5" fill={GOLD} stroke={INK} strokeWidth="2" />
      <IconBadge box={{ x, y: y + 3, w, h: h - 6 }} icon={floor.icon} />
      <text className="hq-room hq-room-gold" x={x + 39} y={y + h / 2 + 1} dominantBaseline="central">
        {floor.label}
      </text>
    </g>
  )
}

function Roof({ company, box, g }: { company: Company; box: Box; g: Geo }) {
  const { x, y, w, h } = box
  const cx = x + w / 2
  const s = g.full ? 1 : 0.4
  const poleTop = y - g.flagH + 3
  const fw = 34 * s
  const fh = 22 * s
  const logo = company.logo
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={g.full ? 3 : 1.5} fill="#5b678f" stroke={INK} strokeWidth={g.line} />
      {g.full ? (
        <>
          <ellipse cx={x + 34} cy={y + h / 2} rx="24" ry="10" fill="#3f4a7c" stroke={GOLD} strokeWidth="2.5" />
          <text className="hq-heli" x={x + 34} y={y + h / 2 + 1} textAnchor="middle" dominantBaseline="central">
            H
          </text>
          <text className="hq-room" x={x + w - 8} y={y + h / 2 + 1} textAnchor="end" dominantBaseline="central" fontSize="11.5">
            Helipad
          </text>
        </>
      ) : (
        <ellipse cx={x + 11} cy={y + h / 2} rx="7" ry="3" fill="#3f4a7c" stroke={GOLD} strokeWidth="1.2" />
      )}
      <path d={`M${cx} ${y}V${poleTop}`} stroke={INK} strokeWidth={g.full ? 3.5 : 1.8} strokeLinecap="round" />
      <circle cx={cx} cy={poleTop} r={g.full ? 3.5 : 1.8} fill={GOLD} stroke={INK} strokeWidth={g.full ? 2 : 1} />
      <g className="hq-flag" style={{ transformOrigin: `${cx}px ${poleTop + 4 * s}px` }}>
        <path
          d={`M${cx} ${poleTop + 4 * s}q${fw / 4} ${-4 * s} ${fw / 2} 0t${fw / 2} 0v${fh}q${-fw / 4} ${-4 * s} ${-fw / 2} 0t${-fw / 2} 0z`}
          fill={logo.bg}
          stroke={INK}
          strokeWidth={g.full ? 2.5 : 1.3}
          strokeLinejoin="round"
        />
        <path d={`M${cx + 1.5 * s} ${poleTop + 4 * s + fh / 2}q${fw / 4} ${-4 * s} ${fw / 2 - 1.5 * s} 0t${fw / 2 - 1.5 * s} 0`} fill="none" stroke={logo.ring} strokeWidth={5 * s} />
        {g.full && <circle cx={cx + fw / 2} cy={poleTop + 4 + fh / 2} r="4" fill={logo.fg} stroke={INK} strokeWidth="1.5" />}
      </g>
    </g>
  )
}

// ---------------------------------------------------------------- scenery (full size)

const STARS: [number, number, number][] = [
  [22, 60, 2], [70, 96, 1.4], [44, 150, 1.6], [318, 70, 2], [286, 128, 1.4], [338, 176, 1.6], [16, 224, 1.4],
  [64, 262, 1.8], [330, 250, 1.4], [300, 320, 1.8], [30, 340, 1.5], [346, 380, 1.4], [58, 420, 1.6], [312, 440, 1.5],
]

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} fill="#fff" opacity="0.9">
      <ellipse cx="0" cy="0" rx="22" ry="11" />
      <ellipse cx="-14" cy="5" rx="16" ry="9" />
      <ellipse cx="16" cy="5" rx="18" ry="9" />
    </g>
  )
}

function Neighbour({ x, w, h, base, lit, seed }: { x: number; w: number; h: number; base: number; lit: boolean; seed: number }) {
  const wins: ReactElement[] = []
  let n = 0
  for (let wy = base - h + 12; wy < base - 16; wy += 20) {
    for (let wx = x + 9; wx < x + w - 12; wx += 17) {
      n++
      const on = lit && (n * 7 + seed) % 5 !== 0
      wins.push(<rect key={n} x={wx} y={wy} width="8" height="10" rx="1" fill={on ? '#ffe27a' : lit ? '#1b2350' : '#8fb0de'} />)
    }
  }
  return (
    <g>
      <rect x={x} y={base - h} width={w} height={h + 2} rx="3" fill={lit ? '#39448a' : '#a9c6ee'} stroke={lit ? '#1b2350' : '#86a7d8'} strokeWidth="2" />
      {wins}
    </g>
  )
}

function Lamp({ x, base, night, flip }: { x: number; base: number; night: boolean; flip?: boolean }) {
  const d = flip ? -1 : 1
  return (
    <g>
      {night && <circle cx={x + 12 * d} cy={base - 62} r="20" fill={GOLD} opacity="0.28" />}
      <path d={`M${x} ${base}V${base - 60}q0 -8 ${10 * d} -8`} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx={x + 12 * d} cy={base - 63} r="6.5" fill={night ? '#fff3a6' : GOLD} stroke={INK} strokeWidth="2.5" />
      <rect x={x - 5} y={base - 6} width="10" height="6" rx="2" fill={INK} />
    </g>
  )
}

function Tree({ x, base }: { x: number; base: number }) {
  return (
    <g>
      <rect x={x - 3} y={base - 20} width="6" height="20" fill="#9a5b2e" stroke={INK} strokeWidth="2" />
      <circle cx={x} cy={base - 32} r="15" fill="#33c95a" stroke={INK} strokeWidth="2.5" />
      <circle cx={x - 5} cy={base - 37} r="4" fill="#7be08f" />
    </g>
  )
}

function Car({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g>
      <path d={`M${x} ${y + 15}v-6q0 -3 4 -3h6l5 -6h20l7 6h8q4 0 4 3v6z`} fill={color} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={`M${x + 14} ${y + 6}l3.5 -4h7v4zM${x + 27} ${y + 2}h7l5 4h-12z`} fill={GLASS} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={x + 13} cy={y + 16} r="5" fill={INK} />
      <circle cx={x + 13} cy={y + 16} r="2" fill="#cfd6ee" />
      <circle cx={x + 41} cy={y + 16} r="5" fill={INK} />
      <circle cx={x + 41} cy={y + 16} r="2" fill="#cfd6ee" />
      <circle cx={x + 52} cy={y + 10} r="1.8" fill={LIT} />
    </g>
  )
}

function Firework({ x, y, r, color, delay }: { x: number; y: number; r: number; color: string; delay: number }) {
  const rays: string[] = []
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12
    const r0 = r * 0.35
    const r1 = i % 2 ? r * 0.75 : r
    rays.push(`M${(x + r0 * Math.cos(a)).toFixed(1)} ${(y + r0 * Math.sin(a)).toFixed(1)}L${(x + r1 * Math.cos(a)).toFixed(1)} ${(y + r1 * Math.sin(a)).toFixed(1)}`)
  }
  return (
    <g className="hq-firework" style={{ animationDelay: `${delay}s`, transformOrigin: `${x}px ${y}px` }}>
      <path d={rays.join('')} stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx={x} cy={y} r="3" fill="#fff" />
    </g>
  )
}

function Scenery({ g, percent, night, gid, company }: { g: Geo; percent: number; night: boolean; gid: string; company: Company }) {
  const base = g.H - g.ground
  return (
    <g>
      <rect x="0" y="0" width={g.W} height={g.H} fill={`url(#${gid}-${night ? 'night' : 'day'})`} />
      {night ? (
        <>
          {STARS.map(([sx, sy, r], i) => (
            <circle key={i} className={i % 3 === 0 ? 'hq-twinkle' : undefined} cx={sx} cy={sy} r={r} fill="#fff" opacity="0.9" />
          ))}
          <circle cx="48" cy="108" r="17" fill="#fff6c9" />
          <circle cx="55" cy="102" r="14" fill="#2b2f77" />
        </>
      ) : (
        <>
          <circle cx="46" cy="96" r="20" fill={GOLD} stroke="#fff" strokeWidth="5" strokeOpacity="0.6" />
          <Cloud x={306} y={150} s={0.9} />
          {percent >= 0.5 && <Cloud x={52} y={236} s={0.75} />}
        </>
      )}
      <Neighbour x={-8} w={60} h={176} base={base} lit={night} seed={1} />
      <Neighbour x={28} w={44} h={108} base={base} lit={night} seed={3} />
      <Neighbour x={306} w={62} h={214} base={base} lit={night} seed={2} />
      <Neighbour x={286} w={44} h={126} base={base} lit={night} seed={4} />
      {/* pavement and road */}
      <rect x="-2" y={base} width={g.W + 4} height="10" fill="#d5dcf0" stroke={INK} strokeWidth="2.5" />
      <rect x="-2" y={base + 10} width={g.W + 4} height={g.ground - 8} fill="#4a5380" />
      <path d={`M6 ${base + 22}H${g.W}`} stroke="#fff" strokeWidth="2.5" strokeDasharray="16 12" opacity="0.8" />
      <Lamp x={14} base={base} night={night} />
      {percent >= 0.25 && (
        <>
          <Tree x={36} base={base} />
          <Tree x={326} base={base} />
        </>
      )}
      {percent >= 0.5 && (
        <>
          <Lamp x={347} base={base} night={night} flip />
          <Car x={238} y={base + 9} color={company.logo.bg} />
        </>
      )}
    </g>
  )
}

function Extras({ garage, g, garden, antenna }: { garage: Box; g: Geo; garden: boolean; antenna: boolean }) {
  const s = g.full ? 1 : 0.4
  const top = garage.y - (g.full ? 7 : 3)
  const lx = garage.x + 12 * s
  const rx = garage.x + garage.w - 12 * s
  const sw = g.full ? 2 : 1
  return (
    <g>
      {garden && (
        <g>
          <circle cx={lx - 5 * s} cy={top - 9 * s} r={7 * s} fill="#33c95a" stroke={INK} strokeWidth={sw} />
          <circle cx={lx + 6 * s} cy={top - 10 * s} r={8 * s} fill="#27b04e" stroke={INK} strokeWidth={sw} />
          <circle cx={lx - 6 * s} cy={top - 11 * s} r={2.2 * s} fill="#ee5aa6" />
          <circle cx={lx + 7 * s} cy={top - 13 * s} r={2.2 * s} fill={GOLD} />
          <rect x={lx - 13 * s} y={top - 6 * s} width={26 * s} height={6 * s} rx={s} fill="#b0703c" stroke={INK} strokeWidth={sw} />
        </g>
      )}
      {antenna && (
        <g>
          <path d={`M${rx} ${top}V${top - 10 * s}`} stroke={INK} strokeWidth={sw * 1.5} />
          <path d={`M${rx - 11 * s} ${top - 20 * s}a${11 * s} ${11 * s} 0 0 0 ${20 * s} ${9 * s}z`} fill="#eef2fd" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
          <path d={`M${rx - 1 * s} ${top - 15 * s}l${7 * s} ${-9 * s}`} stroke={INK} strokeWidth={sw} />
          <circle cx={rx + 6 * s} cy={top - 24 * s} r={2.6 * s} fill="#e2394b" stroke={INK} strokeWidth={sw * 0.6} />
        </g>
      )}
    </g>
  )
}

// ---------------------------------------------------------------- the tower

export interface HqTowerProps {
  company: Company
  progress: CompanyProgress
  size?: 'full' | 'small'
  /** Show the "5 of 15 floors built · Next: …" line under the picture. */
  showLine?: boolean
}

export function HqTower({ company, progress, size = 'full', showLine = false }: HqTowerProps) {
  const gid = `hq${useId().replace(/:/g, '')}`
  const floors = floorsFor(company, progress)
  const { geo: g, boxes } = layout(size === 'full' ? FULL : SMALL, floors.map((f) => f.kind))
  const summary = hqSummary(company, progress)
  const done = summary.built === summary.total
  const night = g.full && summary.percent >= 0.75
  const building = floors.findIndex((f) => f.state === 'building')

  return (
    <div className={`hq-tower hq-${size}${done ? ' hq-done' : ''}`}>
      <svg className="hq-svg" viewBox={`0 0 ${g.W} ${g.H}`} width={g.W} height={g.H} role="img" aria-label={`${company.name} headquarters: ${summary.line}`}>
        <defs>
          <linearGradient id={`${gid}-day`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6cc0ff" />
            <stop offset="0.7" stopColor="#c9e8ff" />
            <stop offset="1" stopColor="#eef8ff" />
          </linearGradient>
          <linearGradient id={`${gid}-night`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1b2350" />
            <stop offset="0.65" stopColor="#3a3f9c" />
            <stop offset="1" stopColor="#8a5fc7" />
          </linearGradient>
          <linearGradient id={`${gid}-glass`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e4f8ff" />
            <stop offset="0.55" stopColor="#7fd8ff" />
            <stop offset="1" stopColor="#49b4ea" />
          </linearGradient>
        </defs>
        {g.full ? (
          <Scenery g={g} percent={summary.percent} night={night} gid={gid} company={company} />
        ) : (
          <>
            <rect x="0" y={g.H - g.ground} width={g.W} height={g.ground} fill="#4a5380" />
            <rect x="0" y={g.H - g.ground} width={g.W} height="2.5" fill="#d5dcf0" />
          </>
        )}
        {floors.map((floor, i) => {
          const box = boxes[i]
          if (floor.kind === 'garage') return <Garage key={i} company={company} box={box} g={g} />
          if (floor.state === 'planned') return <PlannedFloor key={i} floor={floor} box={box} g={g} night={night} />
          if (floor.state === 'building') return <BuildingFloor key={i} box={box} g={g} />
          if (floor.kind === 'penthouse') return <Penthouse key={i} floor={floor} box={box} g={g} gid={gid} />
          if (floor.kind === 'roof') return <Roof key={i} company={company} box={box} g={g} />
          return <BuiltFloor key={i} floor={floor} box={box} index={i} g={g} />
        })}
        <Extras garage={boxes[0]} g={g} garden={summary.extras.garden} antenna={summary.extras.antenna} />
        {building >= 0 && <Crane box={boxes[building]} g={g} />}
        {done && g.full && (
          <g>
            <Firework x={44} y={196} r={30} color="#ff8a1f" delay={0} />
            <Firework x={318} y={110} r={26} color="#ee5aa6" delay={0.7} />
            <Firework x={308} y={300} r={22} color="#7be08f" delay={1.3} />
            <Firework x={62} y={330} r={20} color="#7fd8ff" delay={1.9} />
            <path d="M52 8h256l-10 13l10 13h-256l10 -13z" fill={GOLD} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <text className="hq-banner" x={g.W / 2} y="22" textAnchor="middle" dominantBaseline="central">
              ★ HQ COMPLETE ★
            </text>
          </g>
        )}
        {done && !g.full && (
          <g fill={GOLD} stroke={INK} strokeWidth="0.8">
            <path d="M14 30l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2z" />
            <path d="M104 46l1.6 4l4 1.6l-4 1.6l-1.6 4l-1.6 -4l-4 -1.6l4 -1.6z" />
          </g>
        )}
      </svg>
      {showLine && <p className="hq-line">{summary.line}</p>}
    </div>
  )
}

export default HqTower
