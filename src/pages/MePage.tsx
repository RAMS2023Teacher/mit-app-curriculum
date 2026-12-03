import { useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { backend } from '../data'
import { useAuth } from '../data/hooks'
import { usePlayer } from '../game/hooks'
import { BADGES, GAMES, PARTS, SLOTS, SLOT_LABEL, rarityOf, type Rarity, type Slot } from '../game/catalog'
import { MANIFEST } from '../game/manifest'
import { hasBadge, howToGet, levelOf, spendable, unlocked } from '../game/rules.js'
import type { PartDef, Player } from '../game/types'
import { Buddy } from '../components/Buddy'
import { NameCard } from '../components/NameCard'
import { ask } from '../components/confirm'
import { Loading, timeAgo, useAction } from '../components/ui'
import { coinBurst, sfx, showGain } from '../lib/fx'

export function LevelBar({ player }: { player: Player }) {
  const lv = levelOf(player.xp, MANIFEST)
  const pct = lv.next ? Math.min(100, ((player.xp - lv.min) / (lv.next - lv.min)) * 100) : 100
  return (
    <div>
      <div className="spread small" style={{ marginBottom: 4, fontWeight: 900 }}>
        <span>
          Level {lv.n} · {lv.title}
        </span>
        {lv.next ? <span className="muted">{lv.next - player.xp} XP to level {lv.n + 1}</span> : <span className="muted">Top level!</span>}
      </div>
      <div className="xpbar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to the next level">
        <div style={{ width: `${pct}%` }} />
        <span>{player.xp} XP earned</span>
      </div>
    </div>
  )
}

const SLOT_TAB: Record<Slot, [string, string]> = {
  body: ['📱', 'Body'],
  color: ['🎨', 'Color'],
  eyes: ['👀', 'Eyes'],
  mouth: ['👄', 'Mouth'],
  top: ['🎩', 'Top'],
  extra: ['✨', 'Extra'],
  bg: ['🖼️', 'Back'],
  card: ['🏷️', 'Title'],
}
const FILTERS = [
  ['all', 'All'],
  ['owned', 'Owned'],
  ['buy', 'Can buy'],
  ['locked', 'Locked'],
] as const
type Filter = (typeof FILTERS)[number][0]
const STARS: Record<Rarity, string> = { common: '', rare: '★', epic: '★★', legendary: '★★★' }
const keyOf = (p: PartDef) => `${p.slot}:${p.id}`

/** Price or lock reason as a short icon line. */
function ruleLine(p: PartDef): string {
  const r = p.rule
  if (r.type === 'cost') return `🛒 ${r.n}`
  if (r.type === 'level') return `🔒 Level ${r.n}`
  if (r.type === 'badge') return `🏅 ${BADGES.find((b) => b.id === r.id)?.name ?? 'Badge'}`
  if (r.type === 'game') return `🎮 Score ${r.n.toLocaleString('en-US')} in ${GAMES[r.game]?.name ?? 'the arcade'}`
  return ''
}

/** A small picture of one part: the buddy wearing it, or the title card. */
function PartPic({ part, avatar, name, size }: { part: PartDef; avatar: Record<string, string>; name: string; size: number }) {
  if (part.slot === 'card') return <NameCard avatar={{ card: part.id }} name={name} size="sm" />
  return <Buddy avatar={{ ...avatar, [part.slot]: part.id }} size={size} />
}

export function MePage() {
  const { classId } = useParams()
  const { user } = useAuth()
  const player = usePlayer(classId)
  const [tab, setTab] = useState<'look' | 'badges' | 'log'>('look')
  const [slot, setSlot] = useState<Slot>('body')
  const [filter, setFilter] = useState<Filter>('all')
  const [trying, setTrying] = useState<string | null>(null)
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set())
  const seenDone = useRef(false)
  const { busy, error, run, setError } = useAction()

  // "New!" dots: parts that became available since this student last opened the shop (remembered on this device only).
  const ready = !!player && player.uid !== 'none'
  useEffect(() => {
    if (!ready || !player || !classId || seenDone.current) return
    seenDone.current = true
    const have = spendable(player)
    const now = PARTS.filter((p) => unlocked(player, keyOf(p), MANIFEST) || (p.rule.type === 'cost' && p.rule.n <= have)).map(keyOf)
    const store = `appventure-shop-seen:${classId}:${player.uid}`
    try {
      const seen: unknown = JSON.parse(localStorage.getItem(store) ?? 'null')
      const old = Array.isArray(seen) ? (seen as string[]) : null
      if (old) setFresh(new Set(now.filter((k) => !old.includes(k))))
      localStorage.setItem(store, JSON.stringify([...new Set([...(old ?? []), ...now])]))
    } catch {
      // No storage: no dots.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, classId])

  if (!backend.game) return <Navigate to={`/class/${classId}`} replace />
  if (!player) return <Loading />
  const game = backend.game
  const name = user?.name ?? ''
  const avatar: Record<string, string> = { ...MANIFEST.slotDefaults, ...player.avatar }
  const toSpend = spendable(player)
  const isOpen = (p: PartDef) => unlocked(player, keyOf(p), MANIFEST)
  const priceOf = (p: PartDef) => (p.rule.type === 'cost' ? p.rule.n : 0)
  const canBuy = (p: PartDef) => !isOpen(p) && priceOf(p) > 0 && toSpend >= priceOf(p)
  const inFilter = (p: PartDef, f: Filter) => f === 'all' || (f === 'owned' ? isOpen(p) : f === 'buy' ? canBuy(p) : !isOpen(p) && !canBuy(p))

  const tryPart = trying ? MANIFEST.parts[trying] : undefined
  const shown = tryPart && !isOpen(tryPart) ? { ...avatar, [tryPart.slot]: tryPart.id } : avatar
  const tryOn = tryPart && !isOpen(tryPart) ? tryPart : undefined
  const goalPart = player.goal?.startsWith('part:') ? MANIFEST.parts[player.goal.slice(5)] : undefined
  const goal = goalPart && !isOpen(goalPart) && priceOf(goalPart) > 0 ? goalPart : undefined

  const unfresh = (key: string) => {
    if (!fresh.has(key)) return
    const next = new Set(fresh)
    next.delete(key)
    setFresh(next)
  }

  const pick = (p: PartDef) => {
    const key = keyOf(p)
    setError('')
    unfresh(key)
    sfx.tick()
    if (!isOpen(p)) return setTrying(trying === key ? null : key)
    setTrying(null)
    if (avatar[p.slot] === p.id) return
    void run(async () => showGain(await game.saveAvatar(classId!, { ...avatar, [p.slot]: p.id })))
  }

  const buyPart = (p: PartDef) => {
    const price = priceOf(p)
    const item = `part:${keyOf(p)}`
    void ask(`Buy "${p.name}" for ${price} XP? You'll have ${toSpend - price} XP left to spend.`, `Buy for ${price} XP`).then((ok) => {
      if (!ok) return
      void run(async () => {
        await game.buy(classId!, item)
        coinBurst()
        setTrying(null)
        if (player.goal === item) await game.setGoal(classId!, '').catch(() => undefined)
        showGain(await game.saveAvatar(classId!, { ...avatar, [p.slot]: p.id }))
      })
    })
  }

  const saveUpFor = (p: PartDef | null) => {
    sfx.tick()
    void run(() => game.setGoal(classId!, p ? `part:${keyOf(p)}` : ''))
  }

  const slotParts = PARTS.filter((p) => p.slot === slot)
  const list = slotParts.filter((p) => inFilter(p, filter))

  return (
    <div className="page">
      <div className="me-layout">
        <div className="card center me-card">
          <div className={`shop-big ${tryOn ? 'trying' : ''}`}>
            {tryOn && <span className="shop-trying-tag">👀 Trying on</span>}
            <div className="bob" style={{ display: 'inline-block' }}>
              <Buddy avatar={shown} size={190} title={`${name}'s App Buddy`} />
            </div>
          </div>
          <h2 className="shop-name">
            <NameCard avatar={shown} name={name} size="md" />
          </h2>
          <div className="spend-chip" title="Total XP earned minus XP spent">
            ⚡ {toSpend} XP to spend
          </div>
          <div style={{ textAlign: 'left', marginTop: 12 }}>
            <LevelBar player={player} />
          </div>
          {goal && (
            <div className="shop-goal" role="group" aria-label="Saving up">
              <button className="ghost shop-goal-x" aria-label="Clear goal" title="Clear goal" disabled={busy} onClick={() => saveUpFor(null)}>
                ✕
              </button>
              <div className="shop-goal-top">
                <PartPic part={goal} avatar={avatar} name={name} size={52} />
                <div>
                  <span className="small muted">⭐ Saving up for</span>
                  <strong>{goal.name}</strong>
                </div>
              </div>
              <div className="xpbar" role="progressbar" aria-valuenow={Math.min(toSpend, priceOf(goal))} aria-valuemin={0} aria-valuemax={priceOf(goal)} aria-label="XP saved for your goal">
                <div style={{ width: `${Math.min(100, (toSpend / priceOf(goal)) * 100)}%` }} />
                <span>
                  {Math.min(toSpend, priceOf(goal))} / {priceOf(goal)} XP
                </span>
              </div>
              <div className="shop-goal-foot">
                {toSpend >= priceOf(goal) ? (
                  <button className="go" disabled={busy} onClick={() => buyPart(goal)}>
                    🛒 Buy for {priceOf(goal)} XP
                  </button>
                ) : (
                  <span className="small">{priceOf(goal) - toSpend} XP to go</span>
                )}
              </div>
            </div>
          )}
          <p className="small muted" style={{ margin: '10px 0 0' }}>
            Spending XP never lowers your level.
          </p>
        </div>

        <div>
          <div className="tabs">
            <button className={tab === 'look' ? 'active' : ''} onClick={() => setTab('look')}>
              🎨 Buddy &amp; shop
            </button>
            <button className={tab === 'badges' ? 'active' : ''} onClick={() => setTab('badges')}>
              🏅 Badges ({BADGES.filter((b) => hasBadge(player, b.id)).length}/{BADGES.length})
            </button>
            <button className={tab === 'log' ? 'active' : ''} onClick={() => setTab('log')}>
              ⚡ My XP
            </button>
          </div>
          {error && (
            <div className="alert warn" role="status">
              {error}
            </div>
          )}

          {tab === 'look' && (
            <div>
              <div className="shop-slots" role="group" aria-label="Part type">
                {SLOTS.map((s) => (
                  <button key={s} aria-pressed={slot === s} title={SLOT_LABEL[s]} onClick={() => setSlot(s)}>
                    <span className="ico" aria-hidden="true">
                      {SLOT_TAB[s][0]}
                    </span>
                    {SLOT_TAB[s][1]}
                    {[...fresh].some((k) => k.startsWith(s + ':')) && <span className="shop-dot">New!</span>}
                  </button>
                ))}
              </div>
              <div className="card shop-panel">
                <div className="shop-filters" role="group" aria-label="Show">
                  {FILTERS.map(([f, label]) => (
                    <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                      {label} <span className="n">{slotParts.filter((p) => inFilter(p, f)).length}</span>
                    </button>
                  ))}
                </div>
                <div className={`shop-grid ${slot === 'card' ? 'cards' : ''}`}>
                  {list.map((p) => {
                    const key = keyOf(p)
                    const open = isOpen(p)
                    const on = avatar[p.slot] === p.id
                    const buyable = canBuy(p)
                    const rarity = rarityOf(p.rule)
                    return (
                      <button
                        key={p.id}
                        data-part={key}
                        className={`part shop-tile r-${rarity} ${on ? 'on' : ''} ${trying === key ? 'trying' : ''} ${open || priceOf(p) ? '' : 'locked'}`}
                        aria-pressed={on || trying === key}
                        disabled={busy}
                        onClick={() => pick(p)}
                        title={open ? p.name : `${p.name}: ${howToGet(key, MANIFEST)}`}
                      >
                        {fresh.has(key) && <span className="shop-dot">New!</span>}
                        <span className="shop-pic">
                          <PartPic part={p} avatar={avatar} name={name} size={64} />
                          {STARS[rarity] && (
                            <span className="shop-stars" title={rarity}>
                              {STARS[rarity]}
                            </span>
                          )}
                        </span>
                        {slot !== 'card' && <span className="part-name">{p.name}</span>}
                        <span className={`part-rule ${buyable ? 'can' : ''}`}>{open ? (on ? '✔ Wearing' : 'Owned') : ruleLine(p)}</span>
                      </button>
                    )
                  })}
                </div>
                {list.length === 0 && (
                  <div className="shop-empty">
                    <div className="muted">Nothing here.</div>
                    <button className="small" style={{ marginTop: 8 }} onClick={() => setFilter('all')}>
                      Show all
                    </button>
                  </div>
                )}
              </div>

              {tryOn && (
                <div className="shop-bar" role="region" aria-label="Trying on">
                  <div className="shop-bar-what">
                    <PartPic part={tryOn} avatar={avatar} name={name} size={52} />
                    <div>
                      <span className="k">👀 Trying on</span>
                      <strong>{tryOn.name}</strong>
                      <span className="small muted">{priceOf(tryOn) ? `🛒 ${priceOf(tryOn)} XP` : ruleLine(tryOn)}</span>
                    </div>
                  </div>
                  <div className="shop-bar-acts">
                    {canBuy(tryOn) ? (
                      <button className="go" disabled={busy} onClick={() => buyPart(tryOn)}>
                        🛒 Buy for {priceOf(tryOn)} XP
                      </button>
                    ) : priceOf(tryOn) > 0 ? (
                      goal === tryOn ? (
                        <span className="chip warn">⭐ Saving up · {priceOf(tryOn) - toSpend} XP to go</span>
                      ) : (
                        <button className="gold" disabled={busy} onClick={() => saveUpFor(tryOn)}>
                          ⭐ Save up for it
                        </button>
                      )
                    ) : null}
                    <button disabled={busy} onClick={() => setTrying(null)}>
                      Stop trying on
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'badges' && (
            <div className="card">
              <div className="badge-grid">
                {BADGES.map((b) => {
                  const got = hasBadge(player, b.id)
                  return (
                    <div key={b.id} className={`badge-tile ${got ? 'got' : ''}`}>
                      <div className="badge-icon">{got ? b.icon : '🔒'}</div>
                      <div className="badge-name">{b.name}</div>
                      <div className="small muted">{b.desc}</div>
                    </div>
                  )
                })}
              </div>
              <p className="small muted" style={{ marginBottom: 0 }}>
                Every badge is worth +{MANIFEST.xp.badge} XP.
              </p>
            </div>
          )}

          {tab === 'log' && (
            <div className="card">
              <h3>How to earn XP</h3>
              <div className="row small" style={{ gap: 6, marginBottom: 14 }}>
                {[
                  ['Start a mission', MANIFEST.xp.start],
                  ['Each build step', MANIFEST.xp.step],
                  ['Pass the quiz', MANIFEST.xp.quiz],
                  ['Perfect quiz', MANIFEST.xp.perfect],
                  ['Perfect first try', MANIFEST.xp.first],
                  ['Build approved', MANIFEST.xp.ship],
                  ['Bonus quest', MANIFEST.xp.bonus],
                  ['Lesson complete', MANIFEST.xp.done],
                  ['Each badge', MANIFEST.xp.badge],
                ].map(([label, xp]) => (
                  <span key={label} className="chip">
                    {label} <strong className="xp-num">+{xp}</strong>
                  </span>
                ))}
              </div>
              <h3>Recent XP</h3>
              {player.log.length === 0 && <p className="muted">Nothing yet. Start a mission to earn your first XP!</p>}
              {player.log.map((l) => (
                <div key={l.key} className="spread" style={{ padding: '6px 0', borderBottom: '2px solid var(--line)' }}>
                  <span>
                    {l.label} <span className="small muted">· {timeAgo(l.at)}</span>
                  </span>
                  <span className="xp-num">+{l.xp}</span>
                </div>
              ))}
              {player.shopLog.length > 0 && (
                <>
                  <h3 style={{ marginTop: 16 }}>Bought</h3>
                  {player.shopLog.map((l) => (
                    <div key={l.item + l.at} className="spread small" style={{ padding: '4px 0' }}>
                      <span>
                        🛒 {l.label} <span className="muted">· {timeAgo(l.at)}</span>
                      </span>
                      <span className="muted">−{l.price}</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
