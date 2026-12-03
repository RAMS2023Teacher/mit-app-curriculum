import type { Company } from '../types'
import type { CompanyProgress } from './progress'
import type { GradeUpdate } from '../data/backend'

/**
 * How an AppVenture lesson becomes a Classroom grade, per student ("Quiz + build", the default):
 *   30% × the student's OWN best quiz score (an excused quiz counts as full credit)
 * + 70% if the build is approved (the company's build, or the student's own on solo lessons)
 * + 10% extra credit if the bonus quest was approved
 * Students with no quiz attempt and no approved build are skipped (left blank in Classroom).
 */
export const GRADE_WEIGHTS = { quiz: 0.3, build: 0.7, bonus: 0.1 }
/** "Mastery": the quiz counts as much as the build. */
export const MASTERY_WEIGHTS = { quiz: 0.5, build: 0.5, bonus: 0.1 }

export type GradeMode = 'standard' | 'complete' | 'mastery'

export const GRADE_MODES: { id: GradeMode; icon: string; label: string; rule: string }[] = [
  { id: 'standard', icon: '⚖️', label: 'Quiz + build', rule: '30% own best quiz + 70% build approved, +10% bonus' },
  { id: 'complete', icon: '✅', label: 'Complete / incomplete', rule: 'Full points when the lesson is done, blank until then' },
  { id: 'mastery', icon: '🎯', label: 'Mastery', rule: '50% own best quiz + 50% build approved, +10% bonus' },
]

/** What one student has done on one lesson. */
export interface GradeFacts {
  /** Best quiz score 0 to 100, or null when never taken. */
  quizPct: number | null
  excused: boolean
  /** Quiz passed (or excused). */
  passed: boolean
  /** Build approved (the company's, or the student's own on solo lessons). */
  built: boolean
  bonus: boolean
}

/** The share of the points a student gets (1 = full marks, can go over 1 with the bonus). Null = leave blank. */
export function gradeFraction(mode: GradeMode, f: GradeFacts): number | null {
  if (mode === 'complete') return f.built && f.passed ? 1 : null
  if (f.quizPct === null && !f.excused && !f.built) return null
  const w = mode === 'mastery' ? MASTERY_WEIGHTS : GRADE_WEIGHTS
  const quiz = f.excused ? 1 : f.quizPct !== null ? f.quizPct / 100 : 0
  return w.quiz * quiz + (f.built ? w.build : 0) + (f.built && f.bonus ? w.bonus : 0)
}

/** Points to send, rounded to one decimal. Null = leave blank. */
export function gradePoints(mode: GradeMode, f: GradeFacts, maxPoints: number): number | null {
  const share = gradeFraction(mode, f)
  return share === null ? null : Math.round(share * maxPoints * 10) / 10
}

export function gradesFor(
  lessonId: string,
  maxPoints: number,
  companies: Company[],
  progress: Map<string, CompanyProgress>,
  individual: boolean,
  mode: GradeMode = 'standard',
): GradeUpdate[] {
  const out: GradeUpdate[] = []
  for (const c of companies) {
    const lp = progress.get(c.id)?.lessons[lessonId]
    if (!lp) continue
    for (const m of lp.quizBy) {
      const built = individual ? lp.soloApproved.includes(m.uid) : lp.buildApproved
      const points = gradePoints(mode, { quizPct: m.pct, excused: m.excused, passed: m.passed, built, bonus: lp.bonusApproved }, maxPoints)
      if (points !== null) out.push({ lessonId, uid: m.uid, points })
    }
  }
  return out
}

/** One line for the Classroom assignment text. */
export function gradeRuleText(mode: GradeMode = 'standard'): string {
  return GRADE_MODES.find((m) => m.id === mode)?.rule ?? GRADE_MODES[0].rule
}

const key = (classId: string) => `appventure-grade-mode-${classId}`

/** The teacher's grade mode for a class (kept on this device). */
export function loadGradeMode(classId: string): GradeMode {
  try {
    const v = localStorage.getItem(key(classId))
    return GRADE_MODES.some((m) => m.id === v) ? (v as GradeMode) : 'standard'
  } catch {
    return 'standard'
  }
}

export function saveGradeMode(classId: string, mode: GradeMode) {
  try {
    localStorage.setItem(key(classId), mode)
  } catch {
    // Private browsing: the choice lasts until the page closes.
  }
}
