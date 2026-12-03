/**
 * Due-date maths for assignments. Everything works on plain 'YYYY-MM-DD' strings in the
 * teacher's LOCAL time (never UTC), so a date can't slip a day near midnight.
 * Pure functions only: no storage, no React.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const pad = (n: number) => String(n).padStart(2, '0')

/** A Date → 'YYYY-MM-DD' using the local calendar day (not toISOString, which is UTC). */
export function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const isYmd = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

/** 'YYYY-MM-DD' → a local Date at noon (noon keeps clear of daylight-saving jumps). Null when not a real date. */
export function parseYmd(s: string): Date | null {
  if (!isYmd(s)) return null
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function todayYmd(now: Date = new Date()): string {
  return ymd(now)
}

export function addDays(day: string, n: number): string {
  const d = parseYmd(day)
  if (!d) return day
  d.setDate(d.getDate() + n)
  return ymd(d)
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(day: string): number {
  return parseYmd(day)?.getDay() ?? 0
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000)
}

export const SCHOOL_DAYS = [1, 2, 3, 4, 5]

/** Does the class meet on this day? (one of the meeting weekdays and not a "no school" date) */
export function isClassDay(day: string, meets: number[] = SCHOOL_DAYS, noSchool: Iterable<string> = []): boolean {
  if (!meets.includes(weekdayOf(day))) return false
  for (const n of noSchool) if (n === day) return false
  return true
}

/** The first class day on or after `day`. */
export function nextClassDay(day: string, meets: number[] = SCHOOL_DAYS, noSchool: Iterable<string> = []): string {
  const off = new Set(noSchool)
  let d = day
  // 800 days is a safety stop (a class that never meets, or two years of holidays): then the day comes back unchanged.
  for (let i = 0; i < 800; i++) {
    if (isClassDay(d, meets, off)) return d
    d = addDays(d, 1)
  }
  return day
}

export interface SpreadItem {
  id: string
  /** Class days this lesson takes. */
  periods: number
  /** Lessons with the same slot are choices for the same class days (a branch): they share one due date. */
  slot?: string | number
  /** Extra work that takes no class days of its own (side quests): due with the next lesson. */
  free?: boolean
}

export interface SpreadOptions {
  /** First class day ('YYYY-MM-DD'); moved forward to the first day the class meets. */
  start: string
  /** Weekdays the class meets, 0 = Sunday … 6 = Saturday. Default Mon to Fri. */
  meets?: number[]
  noSchool?: Iterable<string>
  /** Same number of class days for every lesson. Leave out to use each lesson's own `periods`. */
  daysPer?: number
}

/**
 * Lay lessons out in order: each one takes its class days and is due on the LAST of them.
 * Weekends, days the class does not meet, and "no school" dates are skipped.
 */
export function spreadDue(items: SpreadItem[], opts: SpreadOptions): Record<string, string> {
  const meets = (opts.meets?.length ? opts.meets : SCHOOL_DAYS).filter((d) => d >= 0 && d <= 6)
  const out: Record<string, string> = {}
  if (!isYmd(opts.start) || !meets.length) return out
  const off = new Set(opts.noSchool ?? [])
  // Group neighbours that share a slot.
  const groups: { ids: string[]; days: number; free: boolean }[] = []
  let lastSlot: string | number | undefined
  for (const it of items) {
    const days = Math.max(1, Math.round(opts.daysPer ?? it.periods) || 1)
    const prev = groups[groups.length - 1]
    if (!it.free && it.slot !== undefined && prev && !prev.free && lastSlot === it.slot) {
      prev.ids.push(it.id)
      prev.days = Math.max(prev.days, days)
    } else {
      groups.push({ ids: [it.id], days, free: !!it.free })
      lastSlot = it.free ? lastSlot : it.slot
    }
  }
  let cursor = nextClassDay(opts.start, meets, off)
  let lastDue = ''
  const waiting: string[] = []
  for (const g of groups) {
    if (g.free) {
      waiting.push(...g.ids)
      continue
    }
    let due = cursor
    for (let i = 1; i < g.days; i++) due = nextClassDay(addDays(due, 1), meets, off)
    for (const id of [...waiting.splice(0), ...g.ids]) out[id] = due
    lastDue = due
    cursor = nextClassDay(addDays(due, 1), meets, off)
  }
  // Free lessons after the last real one (or with no real one at all).
  for (const id of waiting) out[id] = lastDue || cursor
  return out
}

/** Past its due date? The due day itself is still on time. */
export function isLate(due: string | undefined | null, today: string = todayYmd()): boolean {
  return !!due && isYmd(due) && due < today
}

/** Was something handed in (at time `at`, ms) after the end of its due day? */
export function wasLate(due: string | undefined | null, at: number | undefined | null): boolean {
  if (!due || !at || !isYmd(due)) return false
  return ymd(new Date(at)) > due
}

export type DueTone = 'none' | 'ok' | 'soon' | 'late'

/** How urgent: late (past due), soon (today … `soonDays` days away), ok, or none (no date). */
export function dueTone(due: string | undefined | null, today: string = todayYmd(), soonDays = 2): DueTone {
  if (!due || !isYmd(due)) return 'none'
  const n = daysBetween(today, due)
  return n < 0 ? 'late' : n <= soonDays ? 'soon' : 'ok'
}

/** "Fri, Dec 12" (adds the year when it is not this year). */
export function shortDate(day: string, today: string = todayYmd()): string {
  const d = parseYmd(day)
  if (!d) return ''
  const year = d.getFullYear() === Number(today.slice(0, 4)) ? '' : `, ${d.getFullYear()}`
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}${year}`
}

/** "Due Fri, Dec 12" · "Due today" · "Due tomorrow" · "3 days late" · "No due date". */
export function dueLabel(due: string | undefined | null, today: string = todayYmd()): string {
  if (!due || !isYmd(due)) return 'No due date'
  const n = daysBetween(today, due)
  if (n === 0) return 'Due today'
  if (n === 1) return 'Due tomorrow'
  if (n < 0) return `${-n} day${n === -1 ? '' : 's'} late`
  return `Due ${shortDate(due, today)}`
}

export interface CalendarDay {
  day: string
  /** Day of the month. */
  n: number
  /** False for the grey days of the months before and after. */
  inMonth: boolean
}

/** The Monday to Friday weeks that cover a month (month is 0 to 11). */
export function monthWeeks(year: number, month: number): CalendarDay[][] {
  const first = new Date(year, month, 1, 12)
  const last = new Date(year, month + 1, 0, 12)
  // Back to the Monday of the first week.
  const start = new Date(first)
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7))
  const weeks: CalendarDay[][] = []
  for (const d = new Date(start); d <= last; d.setDate(d.getDate() + 7)) {
    const week: CalendarDay[] = []
    for (let i = 0; i < 5; i++) {
      const x = new Date(d)
      x.setDate(d.getDate() + i)
      week.push({ day: ymd(x), n: x.getDate(), inMonth: x.getMonth() === month })
    }
    // Skip a week whose school days are all in another month.
    if (week.some((w) => w.inMonth)) weeks.push(week)
  }
  return weeks
}
