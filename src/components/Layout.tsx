import { ask } from './confirm'
import { usePlayer } from '../game/hooks'
import { MANIFEST } from '../game/manifest'
import { levelOf, spendable } from '../game/rules.js'
import { setSound, soundOn } from '../lib/fx'
import { startNudges } from '../lib/nudge'
import { startTranslation } from '../lib/translate'
import { DisplayButton } from './DisplayPanel'
import { useClass } from '../data/hooks'
import { builderFor } from '../lib/builder'
import { useEffect, useState } from 'react'
import { BugButton } from './BugReport'
import { PreviewBar } from './PreviewBar'
import { ReviewNews } from './ReviewNews'
import { CheckGate } from './CheckGate'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { backend, demo, previewNow } from '../data'
import { useAuth } from '../data/hooks'
import type { UserProfile } from '../types'

export { APP_INVENTOR_URL } from '../lib/builder'

export function Layout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const loc = useLocation()
  const classId = loc.pathname.match(/^\/class\/([^/]+)/)?.[1]
  // Idle hints are for students only (teachers would only see them in a student view).
  const isStudent = user?.role === 'student' || (!!user && !user.role)
  useEffect(() => {
    if (!isStudent) return
    return startNudges({
      report: (idle) => {
        const cid = window.location.hash.match(/^#\/class\/([^/]+)/)?.[1]
        if (cid && backend.help) void backend.help.idle(cid, idle)
      },
    })
  }, [isStudent])
  useEffect(() => startTranslation(), [])
  // The projector Class Screen uses the whole display: no menu, no demo bar.
  if (/^\/class\/[^/]+\/screen$/.test(loc.pathname)) return <main>{children}</main>
  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">⚡</span> AppVenture
        </NavLink>
        <nav className="nav">
          {user?.role === 'teacher' && <NavLink to="/teacher" end>My classes</NavLink>}
          {user?.role === 'student' && <NavLink to="/student" end>Home</NavLink>}
          {classId && (
            <>
              <NavLink to={`/class/${classId}`} end>
                {user?.role === 'teacher' ? 'Class' : 'Dashboard'}
              </NavLink>
              <NavLink to={`/class/${classId}/tree`}>HQ</NavLink>
              <NavLink to={`/class/${classId}/leaderboard`}>Leaderboard</NavLink>
              {user?.role === 'student' && <NavLink to={`/class/${classId}/company`}>Company</NavLink>}
              {backend.pitch && <NavLink to={`/class/${classId}/pitch`}>Pitch Day</NavLink>}
              {user?.role === 'student' && backend.game && <NavLink to={`/class/${classId}/me`}>Me</NavLink>}
              {user?.role === 'student' && backend.game && <NavLink to={`/class/${classId}/arcade`}>Arcade</NavLink>}
            </>
          )}
          <NavLink to="/lessons">Lessons</NavLink>
          {user?.role === 'teacher' && <NavLink to="/unit">Unit plan</NavLink>}
          {classId && user?.role === 'student' && <NavLink to={`/class/${classId}/cards`}>Block cards</NavLink>}
          {user?.role === 'teacher' && <NavLink to="/standards">Standards</NavLink>}
          <NavLink to="/phone">Phone setup</NavLink>
        </nav>
        {user?.role === 'student' && classId && backend.game && <XpChip classId={classId} />}
        {user?.role === 'student' && classId && backend.game && <ArcadeNote classId={classId} />}
        <DisplayButton />
        <SoundToggle />
        {user && <BugButton />}
        <BuilderLink classId={classId} />
        {user && (
          <div className="userchip">
            <span className="name">{user.name}</span>
            {backend.mode !== 'appsscript' && !previewNow() && (
              <button className="small ghost" onClick={() => backend.signOut()}>
                Sign out
              </button>
            )}
          </div>
        )}
      </header>
      <main>{classId && isStudent ? <CheckGate classId={classId}>{children}</CheckGate> : children}</main>
      {classId && user?.role === 'student' && !/\/(check|arcade)/.test(loc.pathname) && <ReviewNews classId={classId} />}
      {previewNow() ? <PreviewBar /> : demo && <DemoBar />}
    </>
  )
}

function DemoBar() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [users, setUsers] = useState<UserProfile[]>([])
  useEffect(() => setUsers(demo!.listUsers()), [user])
  return (
    <div className="demo-bar">
      <strong>Demo mode</strong>
      <span className="muted small" style={{ color: 'inherit', opacity: 0.7 }}>
        be:
      </span>
      <select
        value={user?.uid ?? ''}
        onChange={(e) => {
          demo!.switchUser(e.target.value || null)
          nav('/')
        }}
        aria-label="Switch demo user"
      >
        <option value="">(signed out)</option>
        {users
          .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'teacher' ? -1 : 1))
          .map((u) => (
            <option key={u.uid} value={u.uid}>
              {u.role === 'teacher' ? '👩‍🏫 ' : '🧑‍🎓 '}
              {u.name}
            </option>
          ))}
      </select>
      <button
        className="small"
        onClick={async () => {
          if (await ask('Reset all demo data back to the sample class?', 'Reset demo')) {
            demo!.reset()
            nav('/')
          }
        }}
      >
        Reset
      </button>
    </div>
  )
}

/** "⚡ 165 · Lv 3" in the top bar: XP to spend and level. Stars fly here when XP is earned. */
function XpChip({ classId }: { classId: string }) {
  const player = usePlayer(classId)
  if (!player) return null
  return (
    <NavLink to={`/class/${classId}/me`} id="xp-chip" className="xp-chip" title="XP to spend. Open your buddy and the shop." aria-label={`${spendable(player)} XP to spend, level ${levelOf(player.xp, MANIFEST).n}`}>
      ⚡ {spendable(player)} <small>Lv {levelOf(player.xp, MANIFEST).n}</small>
    </NavLink>
  )
}

/** The top-bar button to the class's app builder (App Inventor, or the teacher's AppQuest site). */
function BuilderLink({ classId }: { classId?: string }) {
  const cls = useClass(classId)
  const b = builderFor(cls?.settings)
  return (
    <a className="btn small" href={b.openUrl} target="_blank" rel="noreferrer">
      Open {b.name} ↗
    </a>
  )
}

/** "🎮 Arcade open" appears in the top bar while the teacher has the arcade open. */
function ArcadeNote({ classId }: { classId: string }) {
  const cls = useClass(classId)
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])
  if (!cls?.arcadeUntil || cls.arcadeUntil < Date.now()) return null
  return (
    <NavLink to={`/class/${classId}/arcade`} className="arcade-note" title="Your teacher opened the arcade">
      🎮 Arcade open
    </NavLink>
  )
}

function SoundToggle() {
  const [on, setOn] = useState(soundOn())
  useEffect(() => {
    const f = () => setOn(soundOn())
    window.addEventListener('appventure-sound', f)
    return () => window.removeEventListener('appventure-sound', f)
  }, [])
  return (
    <button className="small ghost sound-toggle" aria-pressed={on} aria-label={on ? 'Sound is on. Turn sound off' : 'Sound is off. Turn sound on'} title={on ? 'Sound on' : 'Sound off'} onClick={() => setSound(!on)}>
      {on ? '🔊' : '🔇'}
    </button>
  )
}
