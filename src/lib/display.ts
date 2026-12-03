// Display settings ("Aa"): font, text size, spacing, colours, movement, read-aloud speed and language.
// Saved on this device only. Classes on <html> do the work; the rules are in src/styles/display.css.
import { useSyncExternalStore } from 'react'

export type FontChoice = 'standard' | 'lexend' | 'atkinson' | 'plain'
export type SizeChoice = 's' | 'm' | 'l' | 'xl'
export type SpaceChoice = 'normal' | 'wide'
export type ThemeChoice = 'auto' | 'light' | 'dark' | 'cream' | 'blue'
export type ShownTheme = Exclude<ThemeChoice, 'auto'>
export type SpeedChoice = 'slow' | 'normal' | 'fast'
export type LangChoice = 'en' | 'pt'

export interface DisplayPrefs {
  font: FontChoice
  size: SizeChoice
  spacing: SpaceChoice
  letters: SpaceChoice
  theme: ThemeChoice
  contrast: boolean
  lessMotion: boolean
  readSpeed: SpeedChoice
  autoRead: boolean
  lang: LangChoice
}

export const DISPLAY_KEY = 'appventure-display'
/** Fired on window whenever the settings change (also when translation becomes available). */
export const DISPLAY_EVENT = 'appventure-display'

export const DEFAULT_PREFS: Readonly<DisplayPrefs> = Object.freeze({
  font: 'standard',
  size: 'm',
  spacing: 'normal',
  letters: 'normal',
  theme: 'auto',
  contrast: false,
  lessMotion: false,
  readSpeed: 'normal',
  autoRead: false,
  lang: 'en',
})

const OPTIONS = {
  font: ['standard', 'lexend', 'atkinson', 'plain'],
  size: ['s', 'm', 'l', 'xl'],
  spacing: ['normal', 'wide'],
  letters: ['normal', 'wide'],
  theme: ['auto', 'light', 'dark', 'cream', 'blue'],
  readSpeed: ['slow', 'normal', 'fast'],
  lang: ['en', 'pt'],
} as const
const FLAGS = ['contrast', 'lessMotion', 'autoRead'] as const

/** Turn anything (old saves, hand-edited storage) into valid settings. */
export function cleanPrefs(raw: unknown): DisplayPrefs {
  const out: Record<string, unknown> = { ...DEFAULT_PREFS }
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>
    for (const k of Object.keys(OPTIONS) as (keyof typeof OPTIONS)[]) {
      if ((OPTIONS[k] as readonly unknown[]).includes(r[k])) out[k] = r[k]
    }
    for (const k of FLAGS) if (typeof r[k] === 'boolean') out[k] = r[k]
  }
  return out as unknown as DisplayPrefs
}

/** The classes these settings put on <html>. */
export function classesFor(p: DisplayPrefs): string[] {
  const list = [`f-${p.font}`, `t-${p.size}`, `sp-${p.spacing}`, `lt-${p.letters}`]
  if (p.contrast) list.push('c-high')
  if (p.lessMotion) list.push('mo-less')
  return list
}

/** Every class applyPrefs may ever set (so it can take the old ones off). */
export const ALL_CLASSES: readonly string[] = [
  ...OPTIONS.font.map((v) => `f-${v}`),
  ...OPTIONS.size.map((v) => `t-${v}`),
  ...OPTIONS.spacing.map((v) => `sp-${v}`),
  ...OPTIONS.letters.map((v) => `lt-${v}`),
  'c-high',
  'mo-less',
]

/** 'auto' is the app's own light sky look unless the device asks for dark. */
export function themeFor(p: DisplayPrefs, systemDark: boolean): ShownTheme {
  return p.theme === 'auto' ? (systemDark ? 'dark' : 'light') : p.theme
}

export const langTag = (lang: LangChoice) => (lang === 'pt' ? 'pt-BR' : 'en')

const hasDom = typeof window !== 'undefined' && typeof document !== 'undefined'
const media = (q: string) => {
  try {
    return hasDom && typeof window.matchMedia === 'function' ? window.matchMedia(q) : null
  } catch {
    return null
  }
}

function load(): DisplayPrefs {
  try {
    return cleanPrefs(JSON.parse(localStorage.getItem(DISPLAY_KEY) ?? 'null'))
  } catch {
    return cleanPrefs(null)
  }
}

let current: DisplayPrefs = load()

export function getPrefs(): DisplayPrefs {
  return current
}

function commit(next: DisplayPrefs) {
  current = next
  try {
    localStorage.setItem(DISPLAY_KEY, JSON.stringify(next))
  } catch {
    /* private window or storage turned off: the settings still work until the page closes */
  }
  applyPrefs()
  if (hasDom) window.dispatchEvent(new Event(DISPLAY_EVENT))
}

export function setPrefs(patch: Partial<DisplayPrefs>) {
  commit(cleanPrefs({ ...current, ...patch }))
}

export function resetPrefs() {
  commit(cleanPrefs(null))
}

const subscribe = (cb: () => void) => {
  window.addEventListener(DISPLAY_EVENT, cb)
  return () => window.removeEventListener(DISPLAY_EVENT, cb)
}
const serverPrefs = () => DEFAULT_PREFS as DisplayPrefs

/** The current settings; the component redraws when they change. */
export function usePrefs(): DisplayPrefs {
  return useSyncExternalStore(subscribe, getPrefs, serverPrefs)
}

const FONT_URL: Partial<Record<FontChoice, string>> = {
  lexend: 'https://fonts.googleapis.com/css2?family=Lexend:wght@400;600;800&display=swap',
  atkinson: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap',
}

/** Add the Google Fonts stylesheet for a font, once. */
export function loadFont(font: FontChoice) {
  const href = FONT_URL[font]
  if (!href || !hasDom) return
  const id = `dp-font-${font}`
  if (document.getElementById(id)) return
  const link = document.createElement('link')
  link.id = id
  link.rel = 'stylesheet'
  link.href = href
  document.head.appendChild(link)
}

/** Put the settings on <html>. Safe to call any time. */
export function applyPrefs() {
  if (!hasDom) return
  const p = current
  const root = document.documentElement
  const want = classesFor(p)
  for (const c of ALL_CLASSES) root.classList.toggle(c, want.includes(c))
  root.dataset.theme = themeFor(p, media('(prefers-color-scheme: dark)')?.matches ?? false)
  root.lang = langTag(p.lang)
  loadFont(p.font)
}

/** Less movement: the setting here, or the device's own "reduce motion" setting. */
export function lessMotion(): boolean {
  return current.lessMotion || (media('(prefers-reduced-motion: reduce)')?.matches ?? false)
}

const RATES: Record<SpeedChoice, number> = { slow: 0.8, normal: 0.95, fast: 1.15 }
export function speechRate(): number {
  return RATES[current.readSpeed] ?? RATES.normal
}

if (hasDom) {
  applyPrefs()
  // The device switches between light and dark (only matters for 'auto').
  media('(prefers-color-scheme: dark)')?.addEventListener?.('change', applyPrefs)
  // Another tab changed the settings.
  window.addEventListener('storage', (e) => {
    if (e.key !== DISPLAY_KEY) return
    current = load()
    applyPrefs()
    window.dispatchEvent(new Event(DISPLAY_EVENT))
  })
}
