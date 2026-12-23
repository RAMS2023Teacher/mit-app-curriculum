import { useNavigate } from 'react-router-dom'
import { PREVIEW_STUDENTS, previewAs, previewNow, setPreview } from '../data'

/** 👀 The bar at the bottom while a teacher is in Student view. */
export function PreviewBar() {
  const p = previewNow()
  const nav = useNavigate()
  if (!p) return null
  return (
    <div className="demo-bar preview-bar" role="status">
      <strong>👀 Student view</strong>
      <select
        value={p.uid}
        aria-label="Which pretend student to be"
        onChange={(e) => {
          nav(`/class/${p.classId}`)
          previewAs(e.target.value)
        }}
      >
        {PREVIEW_STUDENTS.map((s) => (
          <option key={s.uid} value={s.uid}>
            {s.label}
          </option>
        ))}
      </select>
      <span className="small">Pretend class. Nothing is saved.</span>
      <button className="small gold" onClick={() => (setPreview(null), nav(`/class/${p.classId}`))}>
        ✕ Exit
      </button>
    </div>
  )
}
