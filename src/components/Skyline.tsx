import type { Company } from '../types'
import type { CompanyProgress } from '../lib/progress'
import { hqSummary } from '../lib/hq'
import { HqTower } from './HqTower'
import '../styles/hq.css'

export interface SkylineProps {
  companies: Company[]
  progress: Map<string, CompanyProgress>
  highlightId?: string
  onSelect?: (companyId: string) => void
}

/** Every company's headquarters side by side on one street. Scrolls sideways inside itself. */
export function Skyline({ companies, progress, highlightId, onSelect }: SkylineProps) {
  const lots = companies.flatMap((company) => {
    const p = progress.get(company.id)
    return p ? [{ company, p, summary: hqSummary(company, p) }] : []
  })
  if (lots.length === 0) return <p className="hq-skyline-empty">No headquarters yet. The street is waiting for its first company!</p>
  return (
    <div className="hq-skyline">
      <div className="hq-skyline-scroll" tabIndex={0} role="group" aria-label="Class skyline: every company's headquarters">
        <ul className="hq-skyline-row">
          {lots.map(({ company, p, summary }) => {
            const me = company.id === highlightId
            const inner = (
              <>
                {me && <span className="hq-lot-tag">Your HQ</span>}
                <HqTower company={company} progress={p} size="small" />
                <span className="hq-lot-label">
                  <span className="hq-lot-name">{company.name}</span>
                  <span className="hq-lot-floors">
                    {summary.built} {summary.built === 1 ? 'floor' : 'floors'}
                    {summary.built === summary.total ? ' ★' : ''}
                  </span>
                </span>
              </>
            )
            return (
              <li key={company.id} className={`hq-lot${me ? ' hq-lot-me' : ''}`}>
                {onSelect ? (
                  <button type="button" className="hq-lot-body hq-lot-btn" onClick={() => onSelect(company.id)} aria-current={me ? 'true' : undefined}>
                    {inner}
                  </button>
                ) : (
                  <div className="hq-lot-body">{inner}</div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export default Skyline
