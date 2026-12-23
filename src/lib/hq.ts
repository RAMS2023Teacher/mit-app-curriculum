import { UNIT_FIT } from '../curriculum/unit'
import type { Company } from '../types'
import type { CompanyProgress } from './progress'
import { getLesson } from '../curriculum'

/** One level of a company's headquarters. */
export interface Floor {
  lessonId: string | null
  kind: 'garage' | 'core' | 'product' | 'studio' | 'capstone' | 'penthouse' | 'roof'
  /** Room name, e.g. "The Vault". */
  label: string
  icon: string
  color: string
  state: 'built' | 'building' | 'planned'
}

export interface HqSummary {
  built: number
  total: number
  next: Floor | null
  line: string
  /** Share of the 14 lessons finished, 0..1 (the garage does not count). Drives the scenery. */
  percent: number
  extras: { garden: boolean; antenna: boolean }
}

export const HQ_TOTAL_FLOORS = 15

const MINI_IDS = ['mini-quiz', 'mini-sound', 'mini-convert']
const PATHS = ['games', 'media', 'tools'] as const
type Path = (typeof PATHS)[number]

const PATH_COLOR: Record<Path, string> = { games: '#f0434f', media: '#9b51e0', tools: '#11b39e' }
const PATH_STEPS: Record<Path, string[]> = {
  games: ['games-sprites', 'games-motion', 'games-state', 'games-capstone'],
  media: ['media-camera', 'media-paint', 'media-sound', 'media-capstone'],
  tools: ['tools-forms', 'tools-tinydb', 'tools-sensors', 'tools-capstone'],
}

/** Room name and colour for each lesson's floor. Icons come from the lesson. */
const ROOMS: Record<string, { label: string; color: string }> = {
  'core-hello': { label: 'Welcome Lobby', color: '#2f6bff' },
  'core-events': { label: 'Control Room', color: '#17a8e8' },
  'core-variables': { label: 'The Vault', color: '#e0a100' },
  'core-conditionals': { label: 'Decision Room', color: '#27b04e' },
  'mini-quiz': { label: 'Quiz Stage', color: '#ff8a1f' },
  'mini-sound': { label: 'Jam Room', color: '#ff8a1f' },
  'mini-convert': { label: 'Measuring Lab', color: '#ff8a1f' },
  'core-loops': { label: 'Engine Room', color: '#4b5bd6' },
  'core-lists': { label: 'The Library', color: '#b0703c' },
  'core-procedures': { label: 'The Workshop', color: '#ee5aa6' },
  'games-sprites': { label: 'Arcade', color: PATH_COLOR.games },
  'games-motion': { label: 'Test Track', color: PATH_COLOR.games },
  'games-state': { label: 'Trophy Room', color: PATH_COLOR.games },
  'games-capstone': { label: 'Product Lab', color: '#c9303c' },
  'media-camera': { label: 'Photo Studio', color: PATH_COLOR.media },
  'media-paint': { label: 'Art Loft', color: PATH_COLOR.media },
  'media-sound': { label: 'Sound Booth', color: PATH_COLOR.media },
  'media-capstone': { label: 'Product Lab', color: '#7b3bbd' },
  'tools-forms': { label: 'Front Desk', color: PATH_COLOR.tools },
  'tools-tinydb': { label: 'Records Room', color: PATH_COLOR.tools },
  'tools-sensors': { label: 'Map Room', color: PATH_COLOR.tools },
  'tools-capstone': { label: 'Product Lab', color: '#0c8c7b' },
  'launch-day': { label: 'Penthouse', color: '#7fd8ff' },
  'solo-build': { label: 'Helipad', color: '#5b678f' },
}

const isDone = (progress: CompanyProgress, id: string) => progress.lessons[id]?.status === 'complete'

/** The company's mini lesson: a finished one first, then the one it chose. */
function miniOf(company: Company, progress: CompanyProgress): string | null {
  const done = MINI_IDS.find((id) => isDone(progress, id))
  if (done) return done
  const choice = company.choices?.mini
  return choice && MINI_IDS.includes(choice) ? choice : null
}

function pathOf(company: Company, progress: CompanyProgress): Path | null {
  const started = PATHS.find((p) => PATH_STEPS[p].some((id) => isDone(progress, id)))
  if (started) return started
  const choice = company.choices?.path ?? ''
  return PATHS.find((p) => choice.startsWith(`${p}-`)) ?? null
}

type Draft = Omit<Floor, 'state'>

function lessonFloor(id: string, kind: Floor['kind']): Draft {
  const room = ROOMS[id]
  return { lessonId: id, kind, label: room?.label ?? 'Office', icon: getLesson(id)?.icon ?? '🏢', color: room?.color ?? '#2f6bff' }
}

/** The levels of the headquarters, bottom to top: 15, or 7 in the 10-class unit, plus one for each extra lesson finished. */
export function floorsFor(company: Company, progress: CompanyProgress): Floor[] {
  const mini = miniOf(company, progress)
  const path = pathOf(company, progress)
  const drafts: Draft[] = [
    { lessonId: null, kind: 'garage', label: 'The Garage', icon: '🔧', color: '#8d97bd' },
    lessonFloor('core-hello', 'core'),
    lessonFloor('core-events', 'core'),
    lessonFloor('core-variables', 'core'),
    lessonFloor('core-conditionals', 'core'),
    mini ? lessonFloor(mini, 'product') : { lessonId: null, kind: 'product', label: 'Showroom', icon: '🎁', color: '#ff8a1f' },
    lessonFloor('core-loops', 'core'),
    lessonFloor('core-lists', 'core'),
    lessonFloor('core-procedures', 'core'),
    ...(path
      ? PATH_STEPS[path].map((id, i) => lessonFloor(id, i === 3 ? 'capstone' : 'studio'))
      : [
          { lessonId: null, kind: 'studio' as const, label: 'Studio', icon: '🏢', color: '#8d97bd' },
          { lessonId: null, kind: 'studio' as const, label: 'Studio', icon: '🏢', color: '#8d97bd' },
          { lessonId: null, kind: 'studio' as const, label: 'Studio', icon: '🏢', color: '#8d97bd' },
          { lessonId: null, kind: 'capstone' as const, label: 'Product Lab', icon: '🧪', color: '#6f7aa6' },
        ]),
    lessonFloor('launch-day', 'penthouse'),
    lessonFloor('solo-build', 'roof'),
  ]
  const isBuilt = (d: Draft) => d.kind === 'garage' || (!!d.lessonId && isDone(progress, d.lessonId))
  const inPlan = (d: Draft) => d.kind === 'product' || (!!d.lessonId && !!UNIT_FIT[d.lessonId])
  let current = false
  return drafts.filter((d) => !progress.short || isBuilt(d) || inPlan(d)).map((d) => {
    const built = isBuilt(d)
    let state: Floor['state'] = 'planned'
    if (built) state = 'built'
    else if (!current) {
      state = 'building'
      current = true
    }
    return { ...d, state }
  })
}

const withThe = (label: string) => (/^the /i.test(label) ? label : `the ${label}`)

function nextStep(floor: Floor): string {
  if (floor.lessonId) return `finish ${getLesson(floor.lessonId)?.title ?? 'the next lesson'} to add ${withThe(floor.label)}`
  if (floor.kind === 'product') return `choose your first product to add ${withThe(floor.label)}`
  return `choose your studio to add ${floor.kind === 'capstone' ? withThe(floor.label) : 'a Studio floor'}`
}

export function hqSummary(company: Company, progress: CompanyProgress): HqSummary {
  const floors = floorsFor(company, progress)
  const built = floors.filter((f) => f.state === 'built').length
  const total = floors.length
  const next = floors.find((f) => f.state === 'building') ?? null
  const line = next
    ? `${built} of ${total} floors built · Next: ${nextStep(next)}`
    : `${built} of ${total} floors built · Headquarters complete!`
  return {
    built,
    total,
    next,
    line,
    percent: (built - 1) / (total - 1),
    extras: { garden: isDone(progress, 'side-design'), antenna: isDone(progress, 'side-debug') },
  }
}
