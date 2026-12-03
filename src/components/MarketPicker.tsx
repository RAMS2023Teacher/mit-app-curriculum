import { useState } from 'react'
import type { CSSProperties } from 'react'
import { MARKETS, getMarket } from '../game/markets'
import { MARKET_BRIEFS } from '../game/marketIdeas'

const tint = (color: string) => ({ '--mk': color }) as CSSProperties

/** A small pill with a market's icon and name, in the market's color. */
export function MarketChip({ id, small }: { id?: string | null; small?: boolean }) {
  const m = getMarket(id)
  if (!m) return null
  return (
    <span className={'pt-mchip' + (small ? ' small' : '')} style={tint(m.color)} title={m.who}>
      <span aria-hidden="true">{m.icon}</span> {m.name}
    </span>
  )
}

/** Grid of the 8 target markets. Picking one opens its brief with a confirm button. */
export function MarketPicker({ value, taken, onPick, busy }: { value?: string; taken?: string; onPick: (id: string) => void; busy?: boolean }) {
  const [open, setOpen] = useState<string | null>(null)
  const m = getMarket(open)
  const brief = open ? MARKET_BRIEFS[open] : undefined
  return (
    <div className="pt-picker">
      <div className="pt-mgrid" role="group" aria-label="Pick a market">
        {MARKETS.map((k) => {
          const off = k.id === taken
          const on = k.id === (open ?? value)
          return (
            <button
              key={k.id}
              type="button"
              className={'pt-mcard' + (on ? ' on' : '') + (off ? ' off' : '')}
              style={tint(k.color)}
              disabled={off || busy}
              aria-pressed={k.id === open}
              onClick={() => setOpen(k.id === open ? null : k.id)}
            >
              <span className="pt-micon" aria-hidden="true">
                {k.icon}
              </span>
              <span className="pt-mname">{k.name}</span>
              <span className="pt-mwho">{off ? 'You already build for them' : k.who}</span>
              {k.id === value && !off && <span className="chip good">Yours now</span>}
            </button>
          )
        })}
      </div>
      {m && (
        <div className="pt-brief" style={tint(m.color)} aria-live="polite">
          <div className="pt-brief-head">
            <span className="pt-micon" aria-hidden="true">
              {m.icon}
            </span>
            <div>
              <h3>{m.name}</h3>
              <div className="small muted">{m.who}</div>
            </div>
          </div>
          {brief && (
            <>
              <div className="pt-brief-line">
                <b>👤 Customer</b>
                <span>{brief.customer}</span>
              </div>
              <div className="pt-brief-line">
                <b>😖 Problem</b>
                <span>{brief.problem}</span>
              </div>
              <div className="pt-brief-line">
                <b>❓ Ask them</b>
                <ul>
                  {brief.questions.slice(0, 3).map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
          {!brief && (
            <div className="pt-brief-line">
              <b>They need</b>
              <ul>
                {m.needs.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="row">
            <button type="button" className="go big" disabled={busy || m.id === value} onClick={() => onPick(m.id)}>
              {m.icon} Build for {m.name}
            </button>
            <button type="button" className="ghost" onClick={() => setOpen(null)}>
              Back
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
