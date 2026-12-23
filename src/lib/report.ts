// The teacher's lesson feedback report: where students got confused, in one table per lesson.
// No screen code and no student names, so the text can be shared or pasted anywhere.
import { LESSONS_IN_ORDER } from '../curriculum'
import type { BugReport, Lesson } from '../types'
import type { FeedbackRow, FlagReason } from '../game/types'

export const REASONS: Record<FlagReason, { icon: string; label: string }> = {
  unclear: { icon: '📖', label: 'The instructions are unclear' },
  broken: { icon: '🔧', label: 'I did it and it does not work' },
  hard: { icon: '🧗', label: 'It is too hard' },
  easy: { icon: '😴', label: 'It is too easy' },
  other: { icon: '💬', label: 'Something else' },
}
export const FACES = ['😣', '😕', '😐', '🙂', '🤩']

export interface Spot {
  /** "step:2" or "quiz:1", counted from 0; or a stage name for help requests outside a step */
  key: string
  label: string
  flags: number
  reasons: Partial<Record<FlagReason, number>>
  notes: string[]
  help: number
  /** Quiz questions: percent who missed it on their first try, and how many tried. */
  missed: number | null
  tried: number
  hardest: number
}

export interface LessonReport {
  lesson: Lesson
  file: string
  ratings: number
  average: number | null
  changes: string[]
  /** Only places with something to say, most trouble first. */
  spots: Spot[]
}

/** Where this lesson's text lives in the code. */
export const sourceFile = (id: string) => `src/curriculum/lessons-${id.split('-')[0]}.ts`

export function spotLabel(lesson: Lesson, key: string): string {
  const [kind, at] = key.split(':')
  const n = Number(at)
  if (kind === 'step') return n < lesson.steps.length ? `Step ${n + 1}: ${lesson.steps[n].title}` : `Remix: ${lesson.remix?.title.replace(/^Remix:\s*/, '') ?? ''}`
  if (kind === 'quiz') return `Quiz question ${n + 1}: ${lesson.quiz[n]?.q ?? ''}`
  return { brief: 'Mission page', build: 'Build page', quiz: 'Quiz page', submit: 'Ship it page' }[kind] ?? 'Lesson page'
}

const weight = (s: Spot) => s.flags * 2 + s.help + s.hardest + (s.missed !== null && s.missed >= 40 ? s.missed / 25 : 0)

export function buildFeedback(rows: FeedbackRow[]): LessonReport[] {
  return LESSONS_IN_ORDER.flatMap((lesson) => {
    const spots = new Map<string, Spot>()
    const at = (key: string) => {
      let s = spots.get(key)
      if (!s) spots.set(key, (s = { key, label: spotLabel(lesson, key), flags: 0, reasons: {}, notes: [], help: 0, missed: null, tried: 0, hardest: 0 }))
      return s
    }
    const ratings: number[] = []
    const changes: string[] = []
    const wrong = lesson.quiz.map(() => 0)
    let tried = 0
    for (const r of rows) {
      const f = r.fb[lesson.id]
      for (const [key, flag] of Object.entries(f?.flags ?? {})) {
        const s = at(key)
        s.flags++
        s.reasons[flag.reason] = (s.reasons[flag.reason] ?? 0) + 1
        if (flag.note) s.notes.push(flag.note)
      }
      for (const [key, n] of Object.entries(f?.help ?? {})) at(key).help += n
      if (f?.rating) ratings.push(f.rating)
      if (f?.hardest && /^(step|quiz):\d+$/.test(f.hardest)) at(f.hardest).hardest++
      if (f?.change) changes.push(f.change)
      const a = r.first[lesson.id]
      if (a?.length === lesson.quiz.length) {
        tried++
        lesson.quiz.forEach((q, i) => a[i] !== q.answer && wrong[i]++)
      }
    }
    // One or two students missing a question says little, so it needs at least 3 first tries.
    if (tried >= 3)
      lesson.quiz.forEach((_, i) => {
        const missed = Math.round((wrong[i] / tried) * 100)
        if (missed >= 40 || spots.has(`quiz:${i}`)) Object.assign(at(`quiz:${i}`), { missed, tried })
      })
    if (!spots.size && !ratings.length && !changes.length) return []
    return [
      {
        lesson,
        file: sourceFile(lesson.id),
        ratings: ratings.length,
        average: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
        changes,
        spots: [...spots.values()].sort((a, b) => weight(b) - weight(a)),
      },
    ]
  })
}

const cell = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ')

/** The report as Markdown, ready to paste to whoever fixes the lessons. */
export function feedbackMarkdown(reports: LessonReport[], when: string): string {
  const out = [`# AppVenture lesson feedback (${when})`, '', 'Student names are left out. Steps and questions are counted from 1.', '']
  if (!reports.length) out.push('No feedback yet.')
  for (const r of reports) {
    out.push(`## ${r.lesson.title} (\`${r.lesson.id}\`)`, '', `File: \`${r.file}\`${r.average !== null ? ` · Rating: ${r.average} of 5 from ${r.ratings}` : ''}`, '')
    if (r.spots.length) {
      out.push('| Where | Flags | Why | Help requests | Picked as hardest | Missed on first try |', '|---|---|---|---|---|---|')
      for (const s of r.spots) {
        const why = Object.entries(s.reasons).map(([k, n]) => `${REASONS[k as FlagReason].label} (${n})`).join('; ')
        out.push(`| ${cell(s.label)} | ${s.flags || ''} | ${why} | ${s.help || ''} | ${s.hardest || ''} | ${s.missed === null ? '' : `${s.missed}% of ${s.tried}`} |`)
      }
      out.push('')
      for (const s of r.spots) for (const n of s.notes) out.push(`- ${s.label.split(':')[0]}: "${cell(n)}"`)
    }
    for (const c of r.changes) out.push(`- What to change: "${cell(c)}"`)
    out.push('')
  }
  return out.join('\n').trim() + '\n'
}

/** Problem reports as Markdown, without names. */
export function bugsMarkdown(bugs: BugReport[]): string {
  const open = bugs.filter((b) => !b.fixed)
  if (!open.length) return 'No open problem reports.\n'
  return (
    ['# AppVenture problem reports', '']
      .concat(
        open.flatMap((b) => [
          `## ${b.text}`,
          '',
          `- Sent: ${new Date(b.at).toISOString().slice(0, 16).replace('T', ' ')} UTC by a ${b.role}`,
          `- Page: \`${b.page || '/'}\` · Screen: ${b.screen}`,
          `- Browser: ${b.browser}`,
          ...b.errors.map((e) => `- Error: \`${e.replace(/`/g, "'")}\``),
          '',
        ]),
      )
      .join('\n')
      .trim() + '\n'
  )
}

