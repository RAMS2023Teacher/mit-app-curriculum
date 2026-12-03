import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Company, FundingRound } from '../types'
import { backend } from '../data'
import { useAuth, useClassData, useWatch } from '../data/hooks'
import { Loading, celebrate, useAction } from '../components/ui'
import { ask } from '../components/confirm'
import { Logo } from '../components/Logo'
import { MarketChip, MarketPicker } from '../components/MarketPicker'
import { PITCH_TAGS, PitchCard, PitchEditor, hasPitch, money } from '../components/PitchCard'
import { FundingBars, roundRows } from '../components/FundingBoard'
import { getMarket } from '../game/markets'
import { lessMotion } from '../lib/display'

const MINIS = ['mini-quiz', 'mini-sound', 'mini-convert']
const snap = (n: number) => Math.max(0, Math.floor((Number(n) || 0) / 10) * 10)
const sum = (a: Record<string, number>) => Object.values(a).reduce((s, v) => s + (v > 0 ? v : 0), 0)
const same = (a: Record<string, number>, b: Record<string, number>) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const k of keys) if ((a[k] || 0) !== (b[k] || 0)) return false
  return true
}

export function PitchPage() {
  const { classId } = useParams()
  const data = useClassData(classId)
  const api = backend.pitch
  const rounds = useWatch<FundingRound[]>(api && classId ? (cb) => api.watchRounds(classId, cb) : null, [classId])
  if (data.loading || !classId || (api && rounds === undefined)) return <Loading />

  const companies = [...(data.companies ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  const newest = [...(rounds ?? [])].sort((a, b) => b.openedAt - a.openedAt)
  const open = newest.find((r) => r.status === 'open')
  const closed = newest.filter((r) => r.status === 'closed').sort((a, b) => b.closedAt - a.closedAt)
  const latest = open ? undefined : closed[0]
  const past = open ? closed : closed.slice(1)
  const mine = data.myCompany
  const mini = !!mine && MINIS.some((id) => data.progress.get(mine.id)?.lessons[id]?.status === 'complete')

  return (
    <div className="page pt-page">
      <div className="pt-title">
        <h1>🦈 Pitch Day</h1>
        <span className="chip">🎲 Play money. Pays company XP and badges, not grades.</span>
      </div>

      {!api && <div className="alert warn">Funding rounds are not turned on for this class yet.</div>}

      {open && api && (
        <section className="pt-section">
          <div className="pt-round-head">
            <h2>{open.name}</h2>
            <span className="pt-live">Investing is open</span>
            {open.goal > 0 && <span className="chip">🎯 Goal {money(open.goal)}</span>}
          </div>
          <InvestPanel classId={classId} round={open} companies={companies} ownId={data.isTeacher ? undefined : mine?.id} shark={data.isTeacher} />
          {data.isTeacher ? <SharkTable classId={classId} round={open} companies={companies} /> : !open.hide && <LiveBars round={open} companies={companies} mineId={mine?.id} />}
        </section>
      )}

      {latest && (
        <section className="pt-section">
          <Results round={latest} companies={companies} mineId={mine?.id} fresh />
        </section>
      )}

      {data.isTeacher && api && !open && <OpenRoundForm classId={classId} again={closed.length > 0} />}

      {!data.isTeacher && <OurCompany classId={classId} company={mine} mini={mini} />}

      {!open && (
        <section className="pt-section">
          {api && !latest && (
            <div className="pt-waiting">
              <span className="pt-waiting-icon" aria-hidden="true">
                ⏳
              </span>
              <div>
                <h2>Pitch Day has not started</h2>
                <div className="muted">{data.isTeacher ? 'Open a round when the pitches are ready.' : 'Get your pitch card ready!'}</div>
              </div>
            </div>
          )}
          <h2>🃏 All pitches</h2>
          <div className="pt-gallery">
            {companies.map((c) => (
              <PitchCard key={c.id} company={c} />
            ))}
          </div>
          {companies.length === 0 && <p className="muted">No companies yet.</p>}
        </section>
      )}

      {past.length > 0 && (
        <section className="pt-section">
          <h2>📜 Past rounds</h2>
          <div className="stack">
            {past.map((r) => (
              <details key={r.id} className="card flat pt-past">
                <summary>
                  <b>{r.name}</b> <span className="muted small">{new Date(r.closedAt).toLocaleDateString()}</span> <Winner round={r} companies={companies} />
                </summary>
                <FundingBars rows={roundRows(r, companies)} goal={r.goal} mineId={mine?.id} />
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Winner({ round, companies }: { round: FundingRound; companies: Company[] }) {
  const top = companies.find((c) => round.results?.[c.id]?.tags.includes('top'))
  if (!top) return null
  return (
    <span className="chip">
      🏆 <span translate="no">{top.name}</span>
    </span>
  )
}

/* ------------------------------------------------------------ our company */

function OurCompany({ classId, company, mini }: { classId: string; company: Company | null; mini: boolean }) {
  const [pick, setPick] = useState<0 | 1 | null>(null)
  const [edit, setEdit] = useState(false)
  const act = useAction()
  if (!company)
    return (
      <section className="pt-section">
        <h2>🏢 Our company</h2>
        <div className="alert">
          Join a company first. <Link to={`/class/${classId}`}>Go to class home</Link>
        </div>
      </section>
    )
  const markets = company.markets ?? (company.market ? [company.market] : [])
  const [main, second] = markets
  const choose = (slot: 0 | 1) => (id: string) =>
    act.run(async () => {
      await backend.setMarket(classId, company.id, id, slot)
      setPick(null)
    })
  return (
    <section className="pt-section">
      <h2>🏢 Our company</h2>
      {act.error && <div className="alert bad">{act.error}</div>}
      <div className="pt-own">
        <div className="pt-own-left">
          <div className="card flat">
            <div className="spread">
              <h3>🎯 Our market</h3>
              {main && (
                <button type="button" className="small" onClick={() => setPick(pick === 0 ? null : 0)}>
                  {pick === 0 ? 'Close' : 'Change'}
                </button>
              )}
            </div>
            {main ? (
              <div className="pt-own-market">
                <MarketChip id={main} />
                <span className="muted small">{getMarket(main)?.who}</span>
              </div>
            ) : (
              <div className="muted">Who do you build for? Pick one.</div>
            )}
            {(!main || pick === 0) && <MarketPicker value={main} taken={second} onPick={choose(0)} busy={act.busy} />}
          </div>

          <div className={'card flat pt-diversify' + (!main || !mini ? ' locked' : '')}>
            <div className="spread">
              <h3>🌱 Diversify</h3>
              {main && mini && (
                <button type="button" className={second ? 'small' : 'small gold'} onClick={() => setPick(pick === 1 ? null : 1)}>
                  {pick === 1 ? 'Close' : second ? 'Change' : '➕ Add a second market'}
                </button>
              )}
            </div>
            {!main ? (
              <div className="pt-lock">🔒 Pick your main market first.</div>
            ) : !mini ? (
              <div className="pt-lock">🔒 Finish your first product (a mini lesson) to open this.</div>
            ) : second ? (
              <div className="pt-own-market">
                <MarketChip id={second} />
                <span className="muted small">{getMarket(second)?.who}</span>
              </div>
            ) : (
              <div className="muted">Build for a second group of customers.</div>
            )}
            {main && mini && pick === 1 && <MarketPicker value={second} taken={main} onPick={choose(1)} busy={act.busy} />}
          </div>
        </div>

        <div className="pt-own-right">
          <div className="spread">
            <h3>🃏 Our pitch card</h3>
            {!edit && (
              <button type="button" className={hasPitch(company) ? 'small' : 'small gold'} onClick={() => setEdit(true)}>
                ✏️ {hasPitch(company) ? 'Edit' : 'Write our pitch'}
              </button>
            )}
          </div>
          {edit ? (
            <div className="card flat">
              <PitchEditor classId={classId} company={company} onSaved={() => setEdit(false)} />
            </div>
          ) : (
            <PitchCard company={company} />
          )}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------ investing */

function AmountInput({ value, max, label, onCommit }: { value: number; max: number; label: string; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null) onCommit(Number(draft.replace(/[^\d.]/g, '')) || 0)
    setDraft(null)
  }
  return (
    <span className="pt-amount">
      <span aria-hidden="true">$</span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={draft ?? String(value)}
        data-max={max}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value.slice(0, 7))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commit()
          }
        }}
      />
    </span>
  )
}

function InvestPanel({ classId, round, companies, ownId, shark }: { classId: string; round: FundingRound; companies: Company[]; ownId?: string; shark: boolean }) {
  const budget = shark ? round.sharkBudget : round.budget
  const [alloc, setAlloc] = useState<Record<string, number>>({})
  const [saved, setSaved] = useState<Record<string, number> | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [note, setNote] = useState('')
  const act = useAction()

  useEffect(() => {
    let live = true
    setLoaded(false)
    backend.pitch
      ?.mine(classId)
      .then((m) => {
        if (!live) return
        const a = m[round.id] ?? {}
        setAlloc(a)
        setSaved(Object.keys(a).length ? a : null)
      })
      .catch(() => undefined)
      .finally(() => live && setLoaded(true))
    return () => {
      live = false
    }
  }, [classId, round.id])

  const used = sum(alloc)
  const left = budget - used
  const dirty = !same(alloc, saved ?? {})
  const set = (id: string, v: number) => {
    const cur = alloc[id] || 0
    const top = cur + snap(left)
    const next = Math.min(snap(v), top)
    setNote(snap(v) > top ? `You only have ${money(budget)}.` : '')
    setAlloc({ ...alloc, [id]: next })
  }
  const lock = () =>
    act.run(async () => {
      const res = await backend.pitch!.invest(classId, round.id, alloc)
      setAlloc(res.alloc)
      setSaved(res.alloc)
      setNote('')
    })

  const others = companies.filter((c) => c.id !== ownId)
  const own = companies.find((c) => c.id === ownId)
  if (!loaded) return <div className="muted">Loading…</div>

  return (
    <div className={'pt-invest' + (shark ? ' shark' : '')}>
      <div className="pt-wallet" aria-live="polite">
        <div className="pt-wallet-icon" aria-hidden="true">
          {shark ? '🦈' : '💵'}
        </div>
        <div className="pt-wallet-main">
          <div className="pt-wallet-left">
            <span className="pt-wallet-num">{money(left)}</span> left
          </div>
          <div className="pt-wallet-sub">
            {shark ? 'Shark budget' : 'Your play money'}: {money(budget)} · Invested {money(used)}
          </div>
          <div className="pt-wallet-track" aria-hidden="true">
            <div style={{ width: `${budget > 0 ? (used / budget) * 100 : 0}%` }} />
          </div>
        </div>
      </div>

      {!shark && round.hide && <div className="pt-secret">Totals are secret until the round closes 🤫</div>}

      <div className="pt-rows">
        {others.map((c) => {
          const amt = alloc[c.id] || 0
          const full = snap(left) < 10
          return (
            <div key={c.id} className={'pt-row' + (amt > 0 ? ' on' : '')} data-company={c.id}>
              <PitchCard company={c} compact />
              <div className="pt-step">
                <div className="pt-step-main">
                  <button type="button" className="pt-step-btn" aria-label={`Take $50 from ${c.name}`} disabled={amt <= 0} onClick={() => set(c.id, amt - 50)}>
                    −$50
                  </button>
                  <AmountInput value={amt} max={amt + snap(left)} label={`Dollars for ${c.name}`} onCommit={(n) => set(c.id, n)} />
                  <button type="button" className="pt-step-btn go" aria-label={`Add $50 to ${c.name}`} disabled={full} onClick={() => set(c.id, amt + 50)}>
                    +$50
                  </button>
                </div>
                <div className="pt-quick">
                  {[100, 250].map((q) => (
                    <button key={q} type="button" className="small" disabled={amt + snap(left) < q} onClick={() => set(c.id, q)} aria-label={`Set ${c.name} to $${q}`}>
                      ${q}
                    </button>
                  ))}
                  <button type="button" className="small gold" disabled={full} onClick={() => set(c.id, amt + snap(left))} aria-label={`Put all the money left in ${c.name}`}>
                    All in
                  </button>
                  {amt > 0 && (
                    <button type="button" className="small ghost" onClick={() => set(c.id, 0)} aria-label={`Clear ${c.name}`}>
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
        {own && (
          <div className="pt-row own" data-company={own.id}>
            <PitchCard company={own} compact />
            <div className="pt-own-note">🚫 You can't invest in your own company</div>
          </div>
        )}
        {others.length === 0 && <p className="muted">No other companies yet.</p>}
      </div>

      <div className="pt-lockbar">
        <div className="pt-lockbar-nums">
          <b>Total {money(used)}</b>
          <span className="muted">{money(left)} left</span>
        </div>
        <div className="pt-lockbar-msg" role="status">
          {act.error ? (
            <span className="error">{act.error}</span>
          ) : note ? (
            <span className="error">{note}</span>
          ) : !dirty && saved ? (
            <span className="pt-saved">Saved ✓ You can change this until the round closes</span>
          ) : dirty && saved ? (
            <span className="muted">Not saved yet</span>
          ) : null}
        </div>
        <button type="button" className="go big" disabled={act.busy || !dirty} onClick={lock}>
          🔒 Lock in my investments
        </button>
      </div>
    </div>
  )
}

function LiveBars({ round, companies, mineId }: { round: FundingRound; companies: Company[]; mineId?: string }) {
  return (
    <div className="card flat pt-livebars">
      <h3>📊 Live totals</h3>
      <FundingBars rows={roundRows(round, companies)} goal={round.goal} mineId={mineId} />
    </div>
  )
}

/* ------------------------------------------------------------ teacher */

function SharkTable({ classId, round, companies }: { classId: string; round: FundingRound; companies: Company[] }) {
  const act = useAction()
  const rows = roundRows(round, companies)
  const total = rows.reduce((s, r) => s + r.raised, 0)
  const close = async () => {
    if (!(await ask('Close the round and show the results to everyone? Investing stops now.', 'Close and reveal'))) return
    await act.run(() => backend.pitch!.close(classId, round.id))
  }
  return (
    <div className="card flat pt-shark-table">
      <div className="spread">
        <h3>📊 Live totals {round.hide && <span className="chip">🤫 Only you see this</span>}</h3>
        <span className="chip brand">Total {money(total)}</span>
      </div>
      <div className="table-wrap">
        <table className="pt-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Raised</th>
              <th>Backers</th>
              <th>🦈 You</th>
              <th>Pitch</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.company.id} data-company={r.company.id}>
                <td>
                  <span className="pt-table-co">
                    <Logo logo={r.company.logo} size={28} title={r.company.name} />
                    <span translate="no">{r.company.name}</span>
                  </span>
                </td>
                <td>
                  <b>{money(r.raised)}</b> {round.goal > 0 && r.raised >= round.goal && <span title="Reached the goal">💰</span>}
                </td>
                <td>{r.backers ?? 0}</td>
                <td>{r.shark ? money(r.shark) : '·'}</td>
                <td>{hasPitch(r.company) ? '✅' : '📝'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {act.error && <div className="error">{act.error}</div>}
      <div className="pt-close">
        <button type="button" className="danger big" disabled={act.busy} onClick={close}>
          🏁 Close the round and reveal
        </button>
      </div>
    </div>
  )
}

function OpenRoundForm({ classId, again }: { classId: string; again: boolean }) {
  const [name, setName] = useState('Pitch Day')
  const [budget, setBudget] = useState('1000')
  const [sharkBudget, setSharkBudget] = useState('5000')
  const [goal, setGoal] = useState('2000')
  const [hide, setHide] = useState(true)
  const act = useAction()
  const num = (s: string) => snap(Number(s))
  const bad = num(budget) < 10
  const open = () =>
    act.run(() => backend.pitch!.open(classId, { name: name.trim() || 'Pitch Day', budget: num(budget), sharkBudget: num(sharkBudget), goal: num(goal), hide }))
  const money$ = (label: string, value: string, setValue: (s: string) => void, hint: string) => (
    <label className="field pt-form-num">
      <span>{label}</span>
      <span className="pt-amount wide">
        <span aria-hidden="true">$</span>
        <input type="number" min={0} step={10} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} onBlur={() => setValue(String(num(value)))} />
      </span>
      <small className="muted">{hint}</small>
    </label>
  )
  return (
    <section className="pt-section">
      <form
        className="card pt-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!bad) void open()
        }}
      >
        <h2>🦈 {again ? 'Open another funding round' : 'Open a funding round'}</h2>
        <p className="muted small">Play money only. Funding pays company XP and badges. It never changes grades.</p>
        <label className="field">
          <span>Round name</span>
          <input type="text" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="pt-form-grid">
          {money$('💵 Each student gets', budget, setBudget, 'To invest in other companies')}
          {money$('🦈 Shark budget (you)', sharkBudget, setSharkBudget, 'Your own money to invest')}
          {money$('🎯 Funding goal', goal, setGoal, 'Reach it: +100 XP')}
        </div>
        <label className="pt-toggle">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />
          <span>🤫 Keep totals secret until the end</span>
        </label>
        <div className="pt-prizes small">
          <span className="pt-stamp funded">💰 Funded +100 XP</span>
          <span className="pt-stamp top">🏆 Top funded +150 XP</span>
          <span className="pt-stamp shark">🦈 Shark's pick +50 XP</span>
        </div>
        {act.error && <div className="error">{act.error}</div>}
        <button type="submit" className="go big" disabled={act.busy || bad}>
          🚀 Open the round
        </button>
      </form>
    </section>
  )
}

/* ------------------------------------------------------------ results */

function Results({ round, companies, mineId, fresh }: { round: FundingRound; companies: Company[]; mineId?: string; fresh?: boolean }) {
  const { user } = useAuth()
  const rows = useMemo(() => roundRows(round, companies), [round, companies])
  const mine = rows.find((r) => r.company.id === mineId)
  const won = !!mine?.tags?.length
  const done = useRef(false)
  useEffect(() => {
    if (!fresh || !won || done.current) return
    done.current = true
    const key = `appventure-pitch-seen-${round.id}-${user?.uid ?? ''}`
    try {
      if (localStorage.getItem(key)) return
      localStorage.setItem(key, '1')
    } catch {
      /* private mode: still celebrate once per visit */
    }
    if (!lessMotion()) celebrate()
  }, [fresh, won, round.id, user?.uid])
  const total = rows.reduce((s, r) => s + r.raised, 0)
  return (
    <div className="card pt-results">
      <div className="pt-round-head">
        <h2>🏁 {round.name}: results</h2>
        {round.goal > 0 && <span className="chip">🎯 Goal {money(round.goal)}</span>}
        <span className="chip">Total {money(total)}</span>
      </div>
      {mine && (
        <div className={'pt-mine' + (won ? ' won' : '')}>
          <Logo logo={mine.company.logo} size={44} title={mine.company.name} />
          <div>
            <div className="pt-mine-big">
              Your company raised {money(mine.raised)}
              {!!mine.xp && <span className="pt-bar-xp"> ⭐ +{mine.xp} XP</span>}
            </div>
            <div className="small">
              {won ? mine.tags!.filter((t) => PITCH_TAGS[t]).map((t) => `${PITCH_TAGS[t].icon} ${PITCH_TAGS[t].label}`).join(' · ') : 'Keep building. Next round is a new chance.'}
            </div>
          </div>
        </div>
      )}
      <FundingBars rows={rows} goal={round.goal} mineId={mineId} />
    </div>
  )
}
