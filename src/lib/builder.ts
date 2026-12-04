import type { ClassSettings } from '../types'

/** Where students build their apps: MIT App Inventor, or the teacher's own AppQuest site. */
export interface Builder {
  kind: 'appinventor' | 'appquest'
  /** Short name for buttons, e.g. "App Inventor". */
  name: string
  /** Link that opens the builder. */
  openUrl: string
  /** AppQuest only: the class code students type when they sign in there. */
  classCode: string
  /** AppQuest only: the site's address without a trailing slash, e.g. "https://appquest.mscodelab.org". */
  origin: string
}

export const APP_INVENTOR_URL = 'https://ai2.appinventor.mit.edu/'
export const APPQUEST_DEFAULT_URL = 'https://appquest.mscodelab.org'

/** "https://host" from whatever the teacher typed, or '' if it is not a safe https address. */
export function cleanOrigin(raw: string | undefined | null): string {
  let text = String(raw ?? '').trim()
  if (!text) return ''
  if (!/^[a-z]+:\/\//i.test(text)) text = 'https://' + text
  try {
    const u = new URL(text)
    return u.protocol === 'https:' && u.hostname.includes('.') && !u.username ? u.origin : ''
  } catch {
    return ''
  }
}

export const cleanClassCode = (raw: string | undefined | null) =>
  String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12)

export function builderFor(settings?: ClassSettings | null): Builder {
  const b = settings?.builder
  const origin = b?.kind === 'appquest' ? cleanOrigin(b.url) || APPQUEST_DEFAULT_URL : ''
  if (!origin) return { kind: 'appinventor', name: 'App Inventor', openUrl: APP_INVENTOR_URL, classCode: '', origin: '' }
  const classCode = cleanClassCode(b?.classCode)
  // The sign-in page fills in the class code, so students only type their username and PIN.
  return { kind: 'appquest', name: 'AppQuest', openUrl: `${origin}/login${classCode ? `?class=${encodeURIComponent(classCode)}` : ''}`, classCode, origin }
}

/**
 * The share link of an AppQuest project (https://<site>/s/<token>), tidied, or '' if the text is not one.
 * Only links on the class's own AppQuest site count, so nothing else is ever shown inside the review viewer.
 */
export function shareLink(link: string | undefined | null, builder: Builder): string {
  if (builder.kind !== 'appquest') return ''
  try {
    const u = new URL(String(link ?? '').trim())
    if (u.origin !== builder.origin) return ''
    const m = /^\/s\/([A-Za-z0-9_-]{8,64})\/?$/.exec(u.pathname)
    return m ? `${builder.origin}/s/${m[1]}` : ''
  } catch {
    return ''
  }
}
