import { Link } from 'react-router-dom'
import { backend } from '../data'
import { useClassData, useWatch } from '../data/hooks'
import type { ClassRoom } from '../types'
import { Loading } from '../components/ui'
import { ReviewQueue } from './ReviewQueue'

/** 📥 Every class's waiting builds on one page. */
export function ReviewAll() {
  const classes = useWatch<ClassRoom[]>((cb) => backend.watchMyClasses(cb), [])
  if (!classes) return <Loading />
  return (
    <div className="page wide">
      <div className="spread">
        <h1>📥 Review all classes</h1>
        <Link to="/teacher" className="btn">
          ← My classes
        </Link>
      </div>
      {classes.map((c) => (
        <OneClass key={c.id} cls={c} />
      ))}
      {!classes.length && <p className="muted">You have no classes yet.</p>}
    </div>
  )
}

function OneClass({ cls }: { cls: ClassRoom }) {
  const data = useClassData(cls.id)
  if (!data.loading && !data.isTeacher) return null
  return (
    <section style={{ marginBottom: 32 }}>
      <h2>
        <Link to={`/class/${cls.id}`}>{cls.name}</Link>
      </h2>
      {data.loading ? <p className="muted">Loading…</p> : <ReviewQueue classId={cls.id} submissions={data.submissions ?? []} companies={data.companies ?? []} settings={data.cls?.settings} />}
    </section>
  )
}
