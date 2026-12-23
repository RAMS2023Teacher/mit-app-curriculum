// Scoring and the class growth report for the 🧪 Skill Check (pre and post).
import { DIAGNOSTIC, DIAG_STANDARDS, type DiagQuestion } from '../curriculum/diagnostic'
import { UNIT_CHECK, isShort } from '../curriculum/unit'
import type { ClassSettings, DiagAttempt, DiagRecord } from '../types'

export type Which = 'pre' | 'post'

export const scoreOf = (a: DiagAttempt | undefined, qs: DiagQuestion[] = DIAGNOSTIC) =>
  a ? qs.reduce((n, q) => n + (a.answers[q.id] === q.answer ? 1 : 0), 0) : 0

/** The questions this class gets: the 10-class unit leaves out what it does not teach. */
export const questionsFor = (settings?: ClassSettings | null): DiagQuestion[] =>
  isShort(settings) ? DIAGNOSTIC.filter((q) => UNIT_CHECK.includes(q.id)) : DIAGNOSTIC

export const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0)

/** The growth goal (the same in all of the teacher's apps): 80% or more on the post check, or a gain of 30 percentage
 *  points or more. As a post score: the lower of those two. Counted in whole questions, so 8 / 10 is exact. */
export const GOAL = { postPct: 80, gainPts: 30 }
export const targetFor = (pre: number, total = DIAGNOSTIC.length) =>
  Math.min(Math.ceil((total * GOAL.postPct) / 100), pre + Math.ceil((total * GOAL.gainPts) / 100))

/** Same order every time for one student and one check, different between students and checks. */
export function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export interface StandardRow {
  code: string
  questions: number
  /** Percent correct of all answers on this standard, or null if nobody has taken that check. */
  pre: number | null
  post: number | null
  change: number | null
  flag: 'reteach' | 'watch' | 'strong' | 'start' | ''
}

export interface ItemRow {
  q: DiagQuestion
  pre: number | null
  post: number | null
  /** The wrong choice picked most on the latest check, and by how many percent of students. */
  wrong: { choice: string; pct: number } | null
  /** Percent who picked "I don't know yet" on the latest check. */
  unsure: number
}

export interface StudentRow {
  uid: string
  pre: number | null
  post: number | null
  growth: number | null
  target: number | null
  met: boolean | null
}

export interface Report {
  total: number
  taken: { pre: number; post: number; both: number }
  /** Class averages in percent. `matched` uses only students who took both. */
  avg: { pre: number | null; post: number | null; matchedPre: number | null; matchedPost: number | null }
  met: number
  standards: StandardRow[]
  items: ItemRow[]
  students: StudentRow[]
}

export function buildReport(records: DiagRecord[], uids: string[], all: DiagQuestion[] = DIAGNOSTIC): Report {
  const total = all.length
  const byUid = new Map(records.map((r) => [r.uid, r]))
  const recs = uids.map((u) => byUid.get(u) ?? { uid: u })
  const pres = recs.filter((r) => r.pre)
  const posts = recs.filter((r) => r.post)
  const both = recs.filter((r) => r.pre && r.post)
  const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null)
  const latest: Which = posts.length ? 'post' : 'pre'

  const rate = (rs: DiagRecord[], w: Which, qs: DiagQuestion[]) => {
    const took = rs.filter((r) => r[w])
    if (!took.length) return null
    return pct(took.reduce((n, r) => n + scoreOf(r[w], qs), 0), took.length * qs.length)
  }

  const standards = DIAG_STANDARDS.filter((code) => all.some((q) => q.standard === code)).map((code): StandardRow => {
    const qs = all.filter((q) => q.standard === code)
    const pre = rate(recs, 'pre', qs)
    const post = rate(recs, 'post', qs)
    // Growth compares the same students, so one absent student cannot fake a gain or a drop.
    const mPre = rate(both, 'pre', qs)
    const mPost = rate(both, 'post', qs)
    const change = mPre !== null && mPost !== null ? mPost - mPre : null
    let flag: StandardRow['flag'] = ''
    if (post !== null) flag = post < 60 ? 'reteach' : post < 75 || (change !== null && change < 10 && post < 85) ? 'watch' : 'strong'
    else if (pre !== null) flag = pre >= 80 ? 'strong' : pre < 40 ? 'start' : ''
    return { code, questions: qs.length, pre, post, change, flag }
  })

  const items = all.map((q): ItemRow => {
    const took = recs.filter((r) => r[latest])
    const picks = new Map<number, number>()
    for (const r of took) {
      const a = r[latest]!.answers[q.id]
      if (a !== q.answer) picks.set(a ?? -1, (picks.get(a ?? -1) ?? 0) + 1)
    }
    const top = [...picks.entries()].filter(([c]) => c >= 0 && c < q.choices.length).sort((a, b) => b[1] - a[1])[0]
    return {
      q,
      pre: rate(recs, 'pre', [q]),
      post: rate(recs, 'post', [q]),
      wrong: top ? { choice: q.choices[top[0]], pct: pct(top[1], took.length) } : null,
      unsure: pct(picks.get(-1) ?? 0, took.length),
    }
  })

  const students = recs.map((r): StudentRow => {
    const pre = r.pre ? scoreOf(r.pre, all) : null
    const post = r.post ? scoreOf(r.post, all) : null
    const target = pre !== null ? targetFor(pre, total) : null
    return { uid: r.uid, pre, post, growth: pre !== null && post !== null ? post - pre : null, target, met: target !== null && post !== null ? post >= target : null }
  })

  return {
    total,
    taken: { pre: pres.length, post: posts.length, both: both.length },
    avg: {
      pre: mean(pres.map((r) => pct(scoreOf(r.pre, all), total))),
      post: mean(posts.map((r) => pct(scoreOf(r.post, all), total))),
      matchedPre: mean(both.map((r) => pct(scoreOf(r.pre, all), total))),
      matchedPost: mean(both.map((r) => pct(scoreOf(r.post, all), total))),
    },
    met: students.filter((s) => s.met).length,
    standards,
    items,
    students,
  }
}

const cell = (v: string | number | null) => {
  const s = v === null ? '' : String(v)
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

/** A spreadsheet of the report: students first, then standards, then questions. */
export function reportCsv(rep: Report, names: Record<string, string>): string {
  const rows: (string | number | null)[][] = [
    ['Student', 'Pre score', 'Post score', 'Growth', 'Target', 'Met target', 'Out of'],
    ...rep.students.map((s) => [names[s.uid] ?? '', s.pre, s.post, s.growth, s.target, s.met === null ? '' : s.met ? 'yes' : 'no', rep.total]),
    [],
    ['Standard', 'Questions', 'Pre %', 'Post %', 'Change (same students)', 'Note'],
    ...rep.standards.map((s) => [s.code, s.questions, s.pre, s.post, s.change, s.flag]),
    [],
    ['Question', 'Standard', 'Pre % correct', 'Post % correct', 'Most picked wrong answer', 'Picked by %', "I don't know %"],
    ...rep.items.map((i) => [i.q.q, i.q.standard, i.pre, i.post, i.wrong?.choice ?? '', i.wrong?.pct ?? '', i.unsure]),
  ]
  return rows.map((r) => r.map(cell).join(',')).join('\n')
}
