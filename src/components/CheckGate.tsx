import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { backend } from '../data'
import { useAuth, useClass } from '../data/hooks'
import type { DiagRecord } from '../types'

/**
 * 🧪 When the teacher makes an open Skill Check required, students finish it before anything else in the class.
 * If the answer cannot be loaded, nobody is held back.
 */
export function CheckGate({ classId, children }: { classId: string; children: React.ReactNode }) {
  const { user } = useAuth()
  const found = useClass(classId)
  // Moving between two classes: ignore the last class until this one has loaded.
  const cls = found?.id === classId ? found : null
  const loc = useLocation()
  const diag = cls?.settings.diag
  const which = diag?.required && user?.role === 'student' ? (diag.pre ? 'pre' : diag.post ? 'post' : null) : null
  const [rec, setRec] = useState<DiagRecord | null>(null)
  useEffect(() => {
    if (!which || !backend.diag) return
    let live = true
    const load = () => void backend.diag!.mine(classId).then((r) => live && setRec(r), () => undefined)
    load()
    window.addEventListener('appventure-check-done', load)
    return () => {
      live = false
      window.removeEventListener('appventure-check-done', load)
    }
  }, [classId, which])
  if (which && rec && !rec[which] && !loc.pathname.includes('/check/')) return <Navigate to={`/class/${classId}/check/${which}`} replace />
  return <>{children}</>
}
