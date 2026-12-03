import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useClassData } from '../data/hooks'
import { Tree, TreeLegend } from '../components/Tree'
import { Loading, XpBar } from '../components/ui'
import { BRANCHES, TREE } from '../curriculum/tree'
import { getLesson } from '../curriculum'
import { Logo } from '../components/Logo'
import { Skyline } from '../components/Skyline'
import { HqTower } from '../components/HqTower'
import { usePref } from '../lib/prefs'

export function TreePage() {
  const { classId } = useParams()
  const data = useClassData(classId)
  const nav = useNavigate()
  const [map, setMap] = usePref('tree-map', false)
  const [picked, setPicked] = useState<string | null>(null)
  if (data.loading) return <Loading />
  if (!data.cls) return <div className="page">Class not found.</div>
  const mine = data.myCompany
  const p = mine ? data.progress.get(mine.id) : undefined
  const forkId = p?.position.startsWith('fork:') ? p.position.slice(5) : null
  return (
    <div className="page wide">
      <div className="spread" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ marginBottom: 0 }}>{map ? 'Lesson map' : 'Startup Street'}</h1>
          <div className="muted small">{data.cls.name}</div>
        </div>
        {mine && p && (
          <div className="card flat row" style={{ padding: '10px 16px', minWidth: 320 }}>
            <Logo logo={mine.logo} size={44} />
            <div style={{ flex: 1 }}>
              <strong>{mine.name}</strong>
              <XpBar progress={p} />
            </div>
          </div>
        )}
      </div>
      {forkId && (
        <div className="alert warn">
          <strong>🔀 {BRANCHES[forkId].label}!</strong> {BRANCHES[forkId].description}{' '}
          <span className="row" style={{ marginTop: 8 }}>
            {TREE.filter((n) => n.branchId === forkId).map((n) => {
              const l = getLesson(n.lessonId)!
              return (
                <Link key={n.lessonId} className="btn small" to={`/class/${classId}/lesson/${n.lessonId}`}>
                  {l.icon} {l.title}
                </Link>
              )
            })}
          </span>
        </div>
      )}
      <div className="tabs" style={{ marginBottom: 12 }}>
        <button className={!map ? 'active' : ''} onClick={() => setMap(false)}>
          🏙️ Skyline
        </button>
        <button className={map ? 'active' : ''} onClick={() => setMap(true)}>
          🗺️ Lesson map
        </button>
      </div>
      {!map && (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <Skyline companies={data.companies ?? []} progress={data.progress} highlightId={picked ?? mine?.id} onSelect={setPicked} />
          </div>
          {(() => {
            const show = (data.companies ?? []).find((c) => c.id === (picked ?? mine?.id))
            const sp = show ? data.progress.get(show.id) : undefined
            return show && sp ? (
              <div className="card hq-home">
                <h3 style={{ margin: 0 }}>
                  <span translate="no">{show.name}</span> HQ
                </h3>
                <div className="hq-home-pic">
                  <HqTower company={show} progress={sp} showLine />
                </div>
              </div>
            ) : (
              <p className="muted">Tap a building to see inside.</p>
            )
          })()}
        </>
      )}
      {map && <TreeLegend />}
      {map && <Tree
        companies={data.companies ?? []}
        progress={data.progress}
        viewerCompanyId={mine?.id}
        showCounts={data.isTeacher}
        onSelect={(id) => nav(`/class/${classId}/lesson/${id}`)}
        settings={data.cls.settings}
      />}
    </div>
  )
}
