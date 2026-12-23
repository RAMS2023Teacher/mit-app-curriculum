import type { Backend } from './backend'
import type { ClassRoom } from '../types'
import { createLocalBackend, createPreviewBackend, type DemoBackend } from './local'
import { createFirebaseBackend } from './firebase'
import { createAppsScriptBackend } from './appsscript'

const env = import.meta.env

/**
 * Which storage the app uses:
 * - VITE_BACKEND=appsscript → Google Apps Script + a Sheet in the teacher's school Drive (npm run build:appsscript)
 * - VITE_FIREBASE_API_KEY set → Firebase
 * - otherwise → demo mode (data stays in this browser)
 */
function pick(): Backend {
  if (env.VITE_BACKEND === 'appsscript') return createAppsScriptBackend()
  if (env.VITE_FIREBASE_API_KEY)
    return createFirebaseBackend({
      options: {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        appId: env.VITE_FIREBASE_APP_ID,
      },
      allowedDomain: env.VITE_ALLOWED_DOMAIN || undefined,
      teacherEmails: (env.VITE_TEACHER_EMAILS ?? '')
        .split(',')
        .map((e: string) => e.trim().toLowerCase())
        .filter(Boolean),
    })
  return createLocalBackend()
}

const real = pick()
let current: Backend = real

/** The storage in use right now. Everything goes through here, so 👀 Student view can swap in a pretend class. */
export const backend: Backend = new Proxy({} as Backend, {
  get: (_, key) => Reflect.get(current, key),
  has: (_, key) => Reflect.has(current, key),
})

export const demo: DemoBackend | null = real.mode === 'demo' ? (real as DemoBackend) : null

// ---- 👀 Student view

/** The pretend students a teacher can be. They come from the sample class in local.ts. */
export const PREVIEW_STUDENTS = [
  { uid: 's-riley', label: 'New student, no company yet' },
  { uid: 's-jordan', label: 'Just started (2 lessons done)' },
  { uid: 's-zoe', label: 'Middle of the unit' },
  { uid: 's-maya', label: 'On the final project' },
]

export interface Preview {
  classId: string
  uid: string
}
let preview: (Preview & { store: DemoBackend }) | null = null
const watchers = new Set<() => void>()

export const previewNow = (): Preview | null => preview
export const onPreview = (fn: () => void) => {
  watchers.add(fn)
  return () => void watchers.delete(fn)
}

/** Lesson steps are also ticked in the browser; the pretend students' ticks are not kept. */
const forgetTicks = () => {
  if (real.mode === 'demo') return
  try {
    for (const k of Object.keys(localStorage)) if (PREVIEW_STUDENTS.some((s) => k.includes(`-${s.uid}`))) localStorage.removeItem(k)
  } catch {
    /* storage unavailable */
  }
}

/** Turn Student view on for a class, or off with null. */
export function setPreview(cls: ClassRoom | null, uid = 's-jordan') {
  forgetTicks()
  const store = cls ? createPreviewBackend(cls, uid) : null
  preview = cls && store ? { classId: cls.id, uid, store } : null
  current = store ?? real
  watchers.forEach((fn) => fn())
}

/** Be another pretend student without starting over. */
export function previewAs(uid: string) {
  if (!preview) return
  preview.store.switchUser(uid)
  preview = { ...preview, uid }
  watchers.forEach((fn) => fn())
}
