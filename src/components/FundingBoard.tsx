import type { Company, FundingRound } from '../types'
import { backend } from '../data'
import { useWatch } from '../data/hooks'
import { Logo } from './Logo'
import { TagStamps, hasPitch, money } from './PitchCard'

export interface BarRow {
  company: Company
  raised: number
  backers?: number
  shark?: number
  xp?: number
  tags?: string[]
}

/** Rows for a round, most raised first. Closed rounds use the saved results. */
export function roundRows(round: FundingRound, companies: Company[]): BarRow[] {
  return companies
    .map((company) => {
      const r = round.results?.[company.id]
      return {
        company,
        raised: r?.raised ?? round.totals[company.id] ?? 0,
        backers: r?.backers ?? round.backers[company.id] ?? 0,
        shark: r?.shark ?? round.shark[company.id] ?? 0,
        xp: r?.xp,
        tags: r?.tags,
      }
    })
    .sort((a, b) => b.raised - a.raised || a.company.name.localeCompare(b.company.name))
}

/** Ranked money bars with a goal line. */
export function FundingBars({ rows, goal, mineId, big }: { rows: BarRow[]; goal: number; mineId?: string; big?: boolean }) {
  const max = Math.max(goal, ...rows.map((r) => r.raised), 10)
  const goalAt = goal > 0 ? (goal / max) * 100 : null
  return (
    <ol className={'pt-bars' + (big ? ' big' : '')}>
      {rows.map((r, i) => (
        <li key={r.company.id} className={'pt-bar-row' + (r.company.id === mineId ? ' mine' : '')}>
          <div className="pt-bar-rank" aria-hidden="true">
            {r.raised > 0 ? i + 1 : '·'}
          </div>
          <Logo logo={r.company.logo} size={big ? 52 : 40} title={r.company.name} />
          <div className="pt-bar-main">
            <div className="pt-bar-head">
              <span className="pt-bar-name" translate="no">
                {r.company.name}
              </span>
              <TagStamps tags={r.tags} />
              <span className="pt-bar-money">{money(r.raised)}</span>
            </div>
            <div className="pt-bar-track">
              <div className={'pt-bar-fill' + (goal > 0 && r.raised >= goal ? ' hit' : '')} style={{ width: `${(r.raised / max) * 100}%` }} />
              {goalAt !== null && <div className="pt-bar-goal" style={{ left: `${goalAt}%` }} />}
            </div>
            <div className="pt-bar-sub">
              <span>
                👥 {r.backers ?? 0} {r.backers === 1 ? 'backer' : 'backers'}
              </span>
              {!!r.shark && <span>🦈 {money(r.shark)}</span>}
              {!!r.xp && <span className="pt-bar-xp">⭐ +{r.xp} XP</span>}
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Pitch Day panel for the projector Class Screen. Shows nothing when there are no rounds. */
export function FundingBoard({ classId, companies, big }: { classId: string; companies: Company[]; big?: boolean }) {
  const api = backend.pitch
  const rounds = useWatch<FundingRound[]>(api ? (cb) => api.watchRounds(classId, cb) : null, [classId])
  if (!rounds?.length) return null
  const sorted = [...rounds].sort((a, b) => b.openedAt - a.openedAt)
  const open = sorted.find((r) => r.status === 'open')
  const round = open ?? [...sorted].sort((a, b) => b.closedAt - a.closedAt)[0]
  const ready = companies.filter(hasPitch).length
  return (
    <section className={'pt-board' + (big ? ' big' : '')} aria-label="Pitch Day">
      <div className="pt-board-head">
        <div className="pt-board-title">
          <span aria-hidden="true">🦈</span> {round.name}
        </div>
        {open ? <span className="pt-live">Investing is open</span> : <span className="chip">Results</span>}
        {round.goal > 0 && <span className="pt-board-goal">🎯 Goal {money(round.goal)}</span>}
      </div>
      {open && round.hide ? (
        <div className="pt-board-secret">
          <div className="pt-board-big" aria-hidden="true">
            🤫
          </div>
          <div>
            <div className="pt-board-count">
              {ready} of {companies.length} pitch cards ready
            </div>
            <div className="muted">Totals are secret until the round closes</div>
          </div>
        </div>
      ) : (
        <FundingBars rows={roundRows(round, companies)} goal={round.goal} big={big} />
      )}
    </section>
  )
}
