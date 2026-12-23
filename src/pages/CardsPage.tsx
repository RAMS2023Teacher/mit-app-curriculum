import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useClassData } from '../data/hooks'
import { LESSONS_IN_ORDER, TRACK_INFO } from '../curriculum'
import { cardBlocks } from '../lib/materials'
import { Blocks } from '../components/Blocks'
import { Loading } from '../components/ui'

/** 🧩 Block cards: one card for each finished lesson, with blocks the student already built. */
export function CardsPage() {
  const { classId } = useParams()
  const data = useClassData(classId)
  const [find, setFind] = useState('')
  if (data.loading) return <Loading />
  const progress = data.myCompany ? data.progress.get(data.myCompany.id) : undefined
  const all = LESSONS_IN_ORDER.filter((l) => l.card)
  const mine = data.isTeacher ? all : all.filter((l) => progress?.lessons[l.id]?.status === 'complete')
  const word = find.trim().toLowerCase()
  const shown = word ? mine.filter((l) => [l.title, l.card!.title, l.card!.what, ...l.concepts, ...cardBlocks(l)].join(' ').toLowerCase().includes(word)) : mine
  return (
    <div className="page">
      <div className="spread no-print">
        <h1>🧩 Block cards</h1>
        <button onClick={() => window.print()}>🖨 Print</button>
      </div>
      <p className="muted no-print">
        {data.isTeacher ? 'Students unlock a card when they finish its lesson.' : `Blocks you already know. ${mine.length} of ${all.length} cards unlocked.`}
      </p>
      {mine.length > 0 && <input className="no-print" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a card: list, if, timer…" aria-label="Find a card" style={{ maxWidth: 360, marginBottom: 18 }} />}
      {mine.length === 0 && <div className="card center">Finish your first lesson to unlock a card.</div>}
      {mine.length > 0 && shown.length === 0 && <div className="card center muted">No card has that word.</div>}
      <div className="grid cols-2 block-cards">
        {shown.map((l) => (
          <article key={l.id} className="card" style={{ borderTop: `8px solid ${TRACK_INFO[l.track].color}` }}>
            <h3>
              {l.icon} {l.card!.title}
            </h3>
            <p style={{ margin: 0 }}>{l.card!.what}</p>
            <Blocks lines={cardBlocks(l, 14)} />
            <Link className="small no-print" to={`/class/${classId}/lesson/${l.id}`}>
              From {l.title} →
            </Link>
          </article>
        ))}
      </div>
    </div>
  )
}
