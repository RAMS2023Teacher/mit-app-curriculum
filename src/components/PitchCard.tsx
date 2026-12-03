import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { Company, Pitch } from '../types'
import { backend } from '../data'
import { getMarket } from '../game/markets'
import { Logo } from './Logo'
import { MarketChip } from './MarketPicker'
import { useAction } from './ui'

/** Same limits as the server. */
export const PITCH_LIMITS: Record<keyof Pitch, number> = { product: 40, oneLiner: 140, problem: 200, ask: 200, link: 300 }

export const PITCH_TAGS: Record<string, { icon: string; label: string }> = {
  funded: { icon: '💰', label: 'Funded' },
  top: { icon: '🏆', label: 'Top funded' },
  shark: { icon: '🦈', label: "Shark's pick" },
}

export const money = (n: number) => '$' + Math.round(n || 0).toLocaleString('en-US')

export const hasPitch = (c: Company) => !!(c.pitch && (c.pitch.product || c.pitch.oneLiner).trim())

const safeLink = (s?: string) => (s && /^https?:\/\/\S+$/i.test(s.trim()) ? s.trim() : '')

export function TagStamps({ tags }: { tags?: string[] }) {
  const list = (tags ?? []).filter((t) => PITCH_TAGS[t])
  if (!list.length) return null
  return (
    <span className="pt-stamps">
      {list.map((t) => (
        <span key={t} className={'pt-stamp ' + t}>
          {PITCH_TAGS[t].icon} {PITCH_TAGS[t].label}
        </span>
      ))}
    </span>
  )
}

/**
 * Trading-card view of a company's pitch.
 * `market`: a market id to show instead of the company's own, or false to hide the chips.
 */
export function PitchCard({
  company,
  market,
  raised,
  tags,
  compact,
}: {
  company: Company
  market?: string | boolean
  raised?: number
  tags?: string[]
  compact?: boolean
}) {
  const p = company.pitch
  const ids = market === false ? [] : typeof market === 'string' ? [market] : (company.markets ?? (company.market ? [company.market] : []))
  const main = getMarket(ids[0])
  const link = safeLink(p?.link)
  const ready = hasPitch(company)
  const style = { '--mk': main?.color ?? 'var(--brand)' } as CSSProperties
  return (
    <div className={'pt-card' + (compact ? ' compact' : '')} style={style}>
      <div className="pt-card-top">
        <Logo logo={company.logo} size={compact ? 40 : 56} title={company.name} />
        <div className="pt-card-id">
          <div className="pt-card-co" translate="no">
            {company.name}
          </div>
          <div className="pt-card-chips">
            {ids.filter(Boolean).map((id) => (
              <MarketChip key={id} id={id} small />
            ))}
          </div>
        </div>
        {raised !== undefined && <div className="pt-card-raised">{money(raised)}</div>}
      </div>
      {ready ? (
        <div className="pt-card-body">
          {p!.product && (
            <div className="pt-card-product" translate="no">
              {p!.product}
            </div>
          )}
          {p!.oneLiner && <div className="pt-card-line">{p!.oneLiner}</div>}
          {!compact && p!.problem && (
            <div className="pt-card-part">
              <b>😖 Problem</b>
              <span>{p!.problem}</span>
            </div>
          )}
          {!compact && p!.ask && (
            <div className="pt-card-part">
              <b>🚀 With funding</b>
              <span>{p!.ask}</span>
            </div>
          )}
          {!compact && link && (
            <a className="btn small" href={link} target="_blank" rel="noopener noreferrer">
              🔗 See it
            </a>
          )}
        </div>
      ) : (
        <div className="pt-card-body pt-card-empty">📝 No pitch yet</div>
      )}
      <TagStamps tags={tags} />
    </div>
  )
}

const FIELDS: { key: keyof Pitch; label: string; hint: string; long?: boolean }[] = [
  { key: 'product', label: '📱 App name', hint: 'Coin Chase' },
  { key: 'oneLiner', label: '⚡ One line', hint: 'People who ___ need ___', long: true },
  { key: 'problem', label: '😖 The problem', hint: 'Right now ___ is hard because ___', long: true },
  { key: 'ask', label: '🚀 With funding', hint: 'With funding we will ___', long: true },
  { key: 'link', label: '🔗 Link (if you have one)', hint: 'https://' },
]

const EMPTY: Pitch = { product: '', oneLiner: '', problem: '', ask: '', link: '' }

/** Form for a company's pitch card. */
export function PitchEditor({ classId, company, onSaved }: { classId: string; company: Company; onSaved?: () => void }) {
  const [p, setP] = useState<Pitch>({ ...EMPTY, ...(company.pitch ?? {}) })
  const act = useAction()
  const badLink = !!p.link.trim() && !safeLink(p.link)
  const save = () =>
    act.run(async () => {
      const clean = { ...p }
      for (const f of FIELDS) clean[f.key] = clean[f.key].trim().slice(0, PITCH_LIMITS[f.key])
      await backend.updateCompany(classId, company.id, { pitch: clean })
      onSaved?.()
    })
  return (
    <form
      className="pt-editor"
      onSubmit={(e) => {
        e.preventDefault()
        if (!badLink) void save()
      }}
    >
      {FIELDS.map((f) => {
        const max = PITCH_LIMITS[f.key]
        const left = max - p[f.key].length
        const id = 'pt-f-' + f.key
        return (
          <div className="pt-field" key={f.key}>
            <div className="spread">
              <label htmlFor={id}>{f.label}</label>
              <span className={'pt-count' + (left <= 10 ? ' low' : '')} aria-label={`${left} letters left`}>
                {p[f.key].length}/{max}
              </span>
            </div>
            {f.long ? (
              <textarea id={id} rows={2} maxLength={max} placeholder={f.hint} value={p[f.key]} onChange={(e) => setP({ ...p, [f.key]: e.target.value })} />
            ) : (
              <input
                id={id}
                type={f.key === 'link' ? 'url' : 'text'}
                maxLength={max}
                placeholder={f.hint}
                value={p[f.key]}
                onChange={(e) => setP({ ...p, [f.key]: e.target.value })}
              />
            )}
          </div>
        )
      })}
      {badLink && <div className="error small">A link starts with https://</div>}
      {act.error && <div className="error">{act.error}</div>}
      <div className="row">
        <button type="submit" className="go" disabled={act.busy || badLink}>
          💾 Save pitch
        </button>
        {onSaved && (
          <button type="button" className="ghost" onClick={onSaved}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
