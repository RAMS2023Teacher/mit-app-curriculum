import { useEffect, useState } from 'react'
import { backend } from '../data'
import type { ClassRoom } from '../types'
import { useAction } from './ui'

/** m:ss */
export const clock = (secs: number) => {
  const s = Math.max(0, Math.ceil(secs))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Seconds until the arcade closes (0 when closed). Ticks every second while open. */
export function useArcadeLeft(cls: ClassRoom | null | undefined): number {
  const until = cls?.arcadeUntil ?? 0
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    setNow(Date.now())
    if (until <= Date.now()) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [until])
  return Math.max(0, Math.round((until - now) / 1000))
}

/** Teacher buttons: open or close the arcade for the class, or give everyone play time. */
export function ArcadeControls({ classId, cls, compact }: { classId: string; cls: ClassRoom; compact?: boolean }) {
  const left = useArcadeLeft(cls)
  const open = left > 0
  const act = useAction()
  const [gave, setGave] = useState(false)
  const api = backend.game
  if (!api) return null

  const send = (action: 'open' | 'close' | 'gift', minutes?: number) =>
    act.run(async () => {
      await api.arcadeClass(classId, action, minutes)
      if (action === 'gift') {
        setGave(true)
        setTimeout(() => setGave(false), 2500)
      }
    })

  const buttons = (
    <>
      <button type="button" className={open ? '' : 'go'} disabled={act.busy} onClick={() => send('open', 10)}>
        {compact ? '10 min' : 'Open 10 min'}
      </button>
      <button type="button" className={open ? '' : 'go'} disabled={act.busy} onClick={() => send('open', 30)}>
        {compact ? '30 min' : 'Open 30 min'}
      </button>
      {open && (
        <button type="button" className="danger" disabled={act.busy} onClick={() => send('close')}>
          Close
        </button>
      )}
      <button type="button" className="gold" disabled={act.busy} onClick={() => send('gift', 5)} aria-label="Give everyone 5 minutes of play time">
        {gave ? '✅ Sent!' : compact ? '🎁 +5 min all' : '🎁 Give everyone 5 min'}
      </button>
    </>
  )
  const status = (
    <span className={'arc-state' + (open ? ' on' : '')} role="status">
      <span className="arc-dot" aria-hidden="true" />
      {open ? (
        <>
          Open <b className="arc-count">{clock(left)}</b>
        </>
      ) : (
        'Closed'
      )}
    </span>
  )

  if (compact)
    return (
      <div className="arc-controls compact">
        <span className="arc-controls-name">🎮 Arcade</span>
        {status}
        {buttons}
        {act.error && <span className="error small">{act.error}</span>}
      </div>
    )

  return (
    <div className="card arc-controls">
      <div className="spread">
        <h2 style={{ margin: 0 }}>🎮 Arcade for the class</h2>
        {status}
      </div>
      <div className="row arc-controls-row">{buttons}</div>
      <div className="small muted">Students play only while the arcade is open. Each race uses play time from their bank.</div>
      {act.error && <div className="error small">{act.error}</div>}
    </div>
  )
}
