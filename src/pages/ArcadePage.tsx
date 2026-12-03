import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { backend } from '../data'
import { useAuth, useClassData } from '../data/hooks'
import { usePlayer, usePlayers } from '../game/hooks'
import { GAMES, ARCADE, POWERUPS } from '../game/catalog'
import { MANIFEST } from '../game/manifest'
import { gameUnlocked, raceSeconds, spendable } from '../game/rules.js'
import type { ArcadeFinish, Player } from '../game/types'
import type { ArcadeGame, GameResult, Sfx } from '../arcade/types'
import { rush } from '../arcade/rush'
import { lap } from '../arcade/lap'
import { ArcadeControls, clock, useArcadeLeft } from '../components/ArcadeControls'
import { Buddy } from '../components/Buddy'
import { ask } from '../components/confirm'
import { Loading, celebrate } from '../components/ui'
import { buddyImage } from '../lib/buddyImage'
import { lessMotion } from '../lib/display'
import { coinBurst, sfx } from '../lib/fx'

const PLAYABLE: Record<string, ArcadeGame> = { rush, lap }
const GAME_IDS = Object.keys(GAMES).filter((id) => PLAYABLE[id])

const SOUNDS: Record<Sfx, () => void> = {
  pickup: sfx.tick,
  hit: sfx.buzz,
  boost: sfx.ready,
  lap: sfx.pass,
  shield: sfx.coin,
  end: sfx.badge,
}
const playSfx = (name: Sfx) => SOUNDS[name]?.()

const today = () => new Date().toISOString().slice(0, 10)
const num = (n: number) => n.toLocaleString('en-US')
const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** Why this student cannot start this game right now ('' = can play). Mirrors arcadeStart in rules.js. */
function whyNot(p: Player, gameId: string, open: boolean): string {
  if (!gameUnlocked(p, gameId, MANIFEST)) return `🔒 Level ${GAMES[gameId].unlockLevel}`
  if (!open) return 'Arcade is closed'
  const secs = raceSeconds(p, gameId, MANIFEST)
  if ((p.arcade?.bank ?? 0) < secs) return `Need ${clock(secs)} play time`
  return ''
}

interface Run {
  game: string
  runId: string
  seconds: number
}
type View = { t: 'pick' } | { t: 'race'; run: Run } | { t: 'saving'; run: Run } | { t: 'result'; run: Run; fin: ArcadeFinish; stats: GameResult['stats'] } | { t: 'oops'; run: Run; error: string }

export function ArcadePage() {
  const { classId = '' } = useParams()
  const { user } = useAuth()
  const data = useClassData(classId)
  const player = usePlayer(classId)
  const players = usePlayers(classId)
  const left = useArcadeLeft(data.cls)
  const open = left > 0
  const [view, setView] = useState<View>({ t: 'pick' })
  const [starting, setStarting] = useState('')
  const [error, setError] = useState('')
  const viewRef = useRef(view)
  viewRef.current = view

  useEffect(() => {
    if (classId && user?.role === 'student') backend.game?.arcadeSync(classId).catch(() => {})
  }, [classId, user?.role])

  if (!backend.game) return <div className="page center muted">The arcade is not here yet.</div>
  if (data.loading || !data.cls) return <Loading />
  const cls = data.cls
  const api = backend.game

  const board = <Boards players={players ?? []} names={new Map((data.members ?? []).map((m) => [m.uid, m.name]))} me={user?.uid ?? ''} />

  if (data.isTeacher)
    return (
      <div className="page arc-page">
        <h1>🎮 Arcade</h1>
        <div className="stack">
          <ArcadeControls classId={classId} cls={cls} />
          {board}
        </div>
      </div>
    )

  if (!player) return <Loading />
  const bank = player.arcade?.bank ?? 0

  const start = async (gameId: string) => {
    if (starting) return
    setStarting(gameId)
    setError('')
    try {
      const r = await api.arcadeStart(classId, gameId)
      setView({ t: 'race', run: { game: gameId, runId: r.runId, seconds: r.seconds } })
    } catch (e) {
      setError(message(e))
      setView({ t: 'pick' })
    } finally {
      setStarting('')
    }
  }

  const finish = async (run: Run, result: GameResult) => {
    setView({ t: 'saving', run })
    try {
      const fin = await api.arcadeFinish(classId, run.runId, result.score)
      setView({ t: 'result', run, fin, stats: result.stats })
      if (fin.newBest || fin.won.length) {
        sfx.levelUp()
        if (!lessMotion()) celebrate()
      }
    } catch (e) {
      setView({ t: 'oops', run, error: message(e) })
    }
  }

  const quit = async () => {
    if (!(await ask('Quit race? Your play time for this race is used.', 'Quit'))) return
    if (viewRef.current.t === 'race') setView({ t: 'pick' })
  }

  if (view.t === 'race' || view.t === 'saving') {
    const g = PLAYABLE[view.run.game]
    return (
      <div className="page wide arc-page arc-racing">
        <div className="spread arc-racebar">
          <h2 style={{ margin: 0 }}>
            {g.icon} {g.name}
          </h2>
          <div className="row arc-keys" aria-label="Keys">
            {g.controls.map((c) => (
              <span key={c} className="chip">
                {c}
              </span>
            ))}
          </div>
          <button type="button" className="danger" onClick={quit} disabled={view.t !== 'race'}>
            ✖ Quit
          </button>
        </div>
        <Race key={view.run.runId} game={g} run={view.run} player={player} onDone={(r) => finish(view.run, r)} />
        {view.t === 'saving' && (
          <div className="center muted" role="status">
            Saving your score…
          </div>
        )}
      </div>
    )
  }

  if (view.t === 'result' || view.t === 'oops') {
    const g = PLAYABLE[view.run.game]
    const no = whyNot(player, view.run.game, open)
    return (
      <div className="page narrow arc-page">
        <div className="card arc-result center">
          <div className="arc-result-game">
            {g.icon} {g.name}
          </div>
          {view.t === 'oops' ? (
            <div className="alert warn" role="alert">
              😕 {view.error}
            </div>
          ) : (
            <>
              {view.fin.newBest && <div className="arc-newbest">⭐ New best! ⭐</div>}
              <div className="arc-score" aria-label={`Score ${view.fin.score}`}>
                {num(view.fin.score)}
              </div>
              <div className="row arc-result-chips">
                <span className="chip brand">Today's best {num(view.fin.dayBest)}</span>
                <span className="chip">🏆 Best {num(view.fin.best)}</span>
                {Object.entries(view.stats ?? {})
                  .slice(0, 4)
                  .map(([k, v]) => (
                    <span key={k} className="chip arc-stat">
                      {k} {num(Math.round(v))}
                    </span>
                  ))}
              </div>
              {view.fin.won.length > 0 && (
                <div className="arc-won">
                  <div className="arc-won-title">🎁 You won</div>
                  <div className="row" style={{ justifyContent: 'center' }}>
                    {view.fin.won.map((k) => (
                      <span key={k} className="chip good">
                        {MANIFEST.parts[k]?.name ?? k}
                      </span>
                    ))}
                  </div>
                  <Link className="btn gold" to={`/class/${classId}/me`}>
                    Wear it
                  </Link>
                </div>
              )}
            </>
          )}
          {error && (
            <div className="alert warn" role="alert">
              {error}
            </div>
          )}
          <div className="row arc-result-btns">
            <button type="button" className="go arc-big" disabled={!!no || !!starting} onClick={() => start(view.run.game)}>
              ▶ Race again
            </button>
            <button type="button" className="arc-big" onClick={() => (setError(''), setView({ t: 'pick' }))}>
              Back
            </button>
          </div>
          {no && <div className="small muted">{no}</div>}
          <div className="small muted">⏱️ Play time left {clock(bank)}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="page arc-page">
      <div className="arc-head">
        <h1 style={{ margin: 0 }}>🎮 Arcade</h1>
        <div className="arc-bank" aria-label={`Play time ${clock(bank)}`}>
          <div className="arc-bank-top">
            <span className="arc-bank-icon" aria-hidden="true">
              ⏱️
            </span>
            <span className="arc-bank-time">{clock(bank)}</span>
            <span className="arc-bank-label">play time</span>
          </div>
          <div className="arc-bank-bar" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (bank / ARCADE.bankCap) * 100)}%` }} />
          </div>
        </div>
        <div className="arc-head-side">
          {open ? (
            <span className="arc-state on" role="status">
              <span className="arc-dot" aria-hidden="true" />
              Open for everyone · {Math.max(1, Math.ceil(left / 60))} min left
            </span>
          ) : (
            <span className="arc-state" role="status">
              <span className="arc-dot" aria-hidden="true" />
              Closed · Your teacher opens it
            </span>
          )}
          <span className="chip good">Finish a lesson: +{clock(ARCADE.bankPerLesson)}</span>
        </div>
      </div>

      {error && (
        <div className="alert warn" role="alert">
          😕 {error}
        </div>
      )}

      <div className="arc-games">
        {GAME_IDS.map((id) => {
          const g = PLAYABLE[id]
          const locked = !gameUnlocked(player, id, MANIFEST)
          const no = whyNot(player, id, open)
          const best = player.arcade?.games[id]?.best ?? 0
          return (
            <div key={id} className={`card arc-game arc-game-${id}` + (locked ? ' locked' : '')}>
              <div className="arc-game-art" aria-hidden="true">
                {g.icon}
              </div>
              <div className="arc-game-body">
                <h2>{GAMES[id].name}</h2>
                <p className="arc-game-how">{g.how}</p>
                <div className="row arc-game-facts">
                  <span className="chip">⏱️ {clock(raceSeconds(player, id, MANIFEST))} race</span>
                  <span className="chip brand">🏆 Best {num(best)}</span>
                </div>
                <div className="row arc-game-play">
                  <button type="button" className="go arc-big" disabled={!!no || !!starting} onClick={() => start(id)} aria-label={`Play ${GAMES[id].name}`}>
                    {locked ? '🔒 Locked' : starting === id ? 'Starting…' : '▶ Play'}
                  </button>
                  {no && <span className="arc-why">{no}</span>}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <PowerShop classId={classId} player={player} />
      {board}
    </div>
  )
}

/** The canvas. Starts the game when it appears and always stops it when it goes away. */
function Race({ game, run, player, onDone }: { game: ArcadeGame; run: Run; player: Player; onDone: (r: GameResult) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const start = useRef({ avatar: player.avatar, powerups: player.powerups })

  useEffect(() => {
    let gone = false
    let stop = () => {}
    // The top bar stays on screen: size the canvas to the room under it, and bring the race into view.
    const wrap = ref.current?.closest<HTMLElement>('.arc-racing') ?? null
    const fit = () => wrap?.style.setProperty('--arc-top', `${Math.round(document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0)}px`)
    fit()
    window.addEventListener('resize', fit)
    const test = backend.mode === 'demo' ? Number((window as unknown as { __ARCADE_TEST_SECONDS?: number }).__ARCADE_TEST_SECONDS) : 0
    void buddyImage(start.current.avatar, 128).then((buddy) => {
      const canvas = ref.current
      if (gone || !canvas) return
      canvas.focus({ preventScroll: true })
      fit()
      wrap?.scrollIntoView({ block: 'start' })
      const g = game.play(canvas, {
        buddy,
        seconds: test > 0 ? test : run.seconds,
        powerups: { ...start.current.powerups },
        lessMotion: lessMotion(),
        sfx: playSfx,
      })
      stop = g.stop
      void g.done.then((r) => {
        if (!gone) done.current(r)
      })
    })
    // Arrows and space drive the game: they must not scroll the page (or press a focused button).
    const keys = (e: KeyboardEvent) => {
      if (![' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
      if ((e.target as HTMLElement | null)?.closest?.('.ask-backdrop')) return
      e.preventDefault()
    }
    window.addEventListener('keydown', keys, { capture: true })
    return () => {
      gone = true
      window.removeEventListener('resize', fit)
      window.removeEventListener('keydown', keys, { capture: true })
      stop()
    }
  }, [game, run.runId, run.seconds])

  return (
    <div className="arc-stage">
      <canvas ref={ref} className="arc-canvas" width={960} height={540} tabIndex={0} aria-label={`${game.name} game`} />
    </div>
  )
}

function PowerShop({ classId, player }: { classId: string; player: Player }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const have = spendable(player)
  const buy = async (id: string) => {
    const pu = POWERUPS[id]
    const level = player.powerups[id] ?? 0
    const price = pu.prices[level]
    if (!(await ask(`Buy ${pu.name} level ${level + 1} for ${price} XP?`, 'Buy'))) return
    setBusy(id)
    setError('')
    try {
      await backend.game!.buy(classId, `powerup:${id}`)
      coinBurst()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy('')
    }
  }
  return (
    <section className="arc-section" aria-label="Power-ups">
      <div className="spread arc-section-head">
        <h2 style={{ margin: 0 }}>⚡ Power-ups</h2>
        <span className="chip warn arc-xp" id="arc-xp">
          🪙 {num(have)} XP to spend
        </span>
      </div>
      {error && (
        <div className="alert warn" role="alert">
          {error}
        </div>
      )}
      <div className="arc-powers">
        {Object.entries(POWERUPS).map(([id, pu]) => {
          const level = player.powerups[id] ?? 0
          const max = level >= pu.prices.length
          const price = pu.prices[level]
          return (
            <div key={id} className="card flat arc-power" data-power={id}>
              <div className="arc-power-icon" aria-hidden="true">
                {pu.icon}
              </div>
              <div className="arc-power-name">{pu.name}</div>
              <div className="small muted arc-power-desc">{pu.desc}</div>
              <div className="arc-pips" role="img" aria-label={`Level ${level} of ${pu.prices.length}`}>
                {pu.prices.map((_, i) => (
                  <i key={i} className={i < level ? 'on' : ''} />
                ))}
              </div>
              <button type="button" className="gold" disabled={max || have < price || !!busy} onClick={() => buy(id)} aria-label={max ? `${pu.name} is at top level` : `Buy ${pu.name} for ${price} XP`}>
                {max ? 'Max' : `🪙 ${price}`}
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Boards({ players, names, me }: { players: { uid: string; avatar: Record<string, string>; arcade?: Record<string, { best: number; day: string; dayBest: number }> }[]; names: Map<string, string>; me: string }) {
  const [tab, setTab] = useState<'today' | 'all'>('today')
  const day = today()
  const lists = useMemo(
    () =>
      GAME_IDS.map((id) => {
        const rows = players
          .filter((p) => names.has(p.uid))
          .map((p) => {
            const r = p.arcade?.[id]
            return { uid: p.uid, avatar: p.avatar, score: !r ? 0 : tab === 'all' ? r.best : r.day === day ? r.dayBest : 0 }
          })
          .filter((r) => r.score > 0)
          .sort((a, b) => b.score - a.score)
          .map((r, i) => ({ ...r, rank: i + 1 }))
        const top = rows.slice(0, 5)
        const mine = rows.find((r) => r.uid === me)
        if (mine && mine.rank > 5) top.push(mine)
        return { id, top }
      }),
    [players, names, me, tab, day],
  )
  const medals = ['🥇', '🥈', '🥉']
  return (
    <section className="arc-section" aria-label="Top scores">
      <div className="spread arc-section-head">
        <h2 style={{ margin: 0 }}>🏆 Top scores</h2>
        <div className="tabs arc-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'today'} className={tab === 'today' ? 'active' : ''} onClick={() => setTab('today')}>
            Today
          </button>
          <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>
            All time
          </button>
        </div>
      </div>
      <div className="arc-boards">
        {lists.map(({ id, top }) => (
          <div key={id} className="card flat arc-board" data-board={id}>
            <h3>
              {GAMES[id].icon} {GAMES[id].name}
            </h3>
            {top.length === 0 && <div className="muted small arc-board-empty">No scores yet{tab === 'today' ? ' today' : ''}</div>}
            <ol className="arc-rows">
              {top.map((r) => (
                <li key={r.uid} className={'arc-row' + (r.uid === me ? ' me' : '')}>
                  <span className="arc-rank">{medals[r.rank - 1] ?? r.rank}</span>
                  <Buddy avatar={r.avatar} size={34} />
                  <span className="arc-name" translate="no">
                    {names.get(r.uid)}
                  </span>
                  {r.uid === me && <span className="chip brand">You</span>}
                  <span className="arc-row-score">{num(r.score)}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  )
}
