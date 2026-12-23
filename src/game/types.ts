export type UnlockRule =
  | { type: 'none' }
  | { type: 'level'; n: number }
  | { type: 'badge'; id: string }
  | { type: 'cost'; n: number }
  /** Won by scoring n points in one race of this game. Cannot be bought. */
  | { type: 'game'; game: string; n: number }

export type BadgeRule =
  | { type: 'steps' | 'lessons' | 'perfect' | 'first' | 'bonus' | 'shipped'; n: number }
  | { type: 'team' | 'avatar' }
  | { type: 'lesson'; id: string }
  | { type: 'anyLesson' | 'allLessons'; ids: string[] }
  | { type: 'gift'; id: string }

export interface BadgeDef {
  id: string
  icon: string
  name: string
  desc: string
  rule: BadgeRule
}

export interface PartDef {
  slot: string
  id: string
  name: string
  rule: UnlockRule
}

export interface Manifest {
  v: number
  lessons: Record<string, { title: string; steps: number; quiz: number[]; individual: boolean }>
  xp: { start: number; step: number; quiz: number; perfect: number; first: number; bonus: number; ship: number; done: number; badge: number }
  levels: { min: number; title: string }[]
  badges: BadgeDef[]
  slots: string[]
  slotDefaults: Record<string, string>
  parts: Record<string, PartDef>
  powerups: Record<string, { name: string; icon: string; desc: string; prices: number[] }>
  games: Record<string, { name: string; icon: string; seconds: number; maxPerSecond: number; unlockLevel: number }>
  arcade: { bankPerLesson: number; bankCap: number; overtimeSeconds: number }
  markets: string[]
}

export interface Player {
  uid: string
  /** All XP ever earned. Levels use this, so they never go down. */
  xp: number
  /** XP spent in the shop. XP to spend = xp − spent. */
  spent: number
  /** award key → XP paid. Each key can only be paid once. */
  awards: Record<string, number>
  log: { at: number; key: string; xp: number; label: string }[]
  quizFirst: Record<string, { score: number; total: number; at: number; /** the choice picked for each question */ a?: number[] }>
  owned: Record<string, number>
  powerups: Record<string, number>
  shopLog: { at: number; item: string; price: number; label: string }[]
  avatar: Record<string, string>
  avatarSet: boolean
  /** A shop item the student is saving up for, e.g. "part:top:crown". */
  goal?: string
  arcade?: {
    /** Seconds of play time in the bank. */
    bank: number
    runs: { id: string; at: number; game: string; secs: number }[]
    plays: number
    games: Record<string, { best: number; day: string; dayBest: number }>
    /** Time of the newest class gift already added to the bank. */
    gifts: number
  }
  /** Lesson feedback: help requests per step, confusing flags, and the lesson rating. */
  fb?: Record<string, LessonFeedback>
}

export type FlagReason = 'unclear' | 'broken' | 'hard' | 'easy' | 'other'
export interface LessonFeedback {
  /** "step:3" → times this student asked for help there */
  help?: Record<string, number>
  /** "step:3" or "quiz:1" (counted from 0) → why it was confusing */
  flags?: Record<string, { reason: FlagReason; note: string; at: number }>
  /** 1 (bad) to 5 (great) */
  rating?: number
  hardest?: string
  change?: string
  ratedAt?: number
}
export type FeedbackInput = { key: string; reason: FlagReason | ''; note: string } | { rating: number; hardest: string; change: string }

/** One student's feedback for the teacher's report. */
export interface FeedbackRow {
  uid: string
  fb: Record<string, LessonFeedback>
  /** lessonId → first-try answers */
  first: Record<string, number[]>
}

export type GameEvent =
  | { t: 'start'; lesson: string }
  | { t: 'step'; lesson: string; i: number }
  | { t: 'quiz'; lesson: string; answers: number[] }
  | { t: 'ship'; lesson: string; bonus?: boolean }
  | { t: 'gift'; badge: string }
  | { t: 'check'; which: 'pre' | 'post' }
  | { t: 'rate'; lesson: string }

export interface GameOutcome {
  gained: { key: string; xp: number; label: string }[]
  badges: string[]
  now: number
  quiz: { score: number; total: number; passed: boolean } | null
  level: number
  levelUp: boolean
}

/** What the server sends back after something that can earn XP. */
export interface GameResult extends Omit<GameOutcome, 'now'> {
  player: Player
}

/** A classmate's public game info (no email, no award details). */
export interface PlayerCard {
  uid: string
  xp: number
  avatar: Record<string, string>
  /** Arcade bests per game, for the class leaderboards. */
  arcade?: Record<string, { best: number; day: string; dayBest: number }>
  /** lessonId → [mission started (0/1), build steps done], for the teacher's gradebook. */
  prog?: Record<string, [number, number]>
}

export interface ArcadeFinish {
  game: string
  score: number
  best: number
  dayBest: number
  newBest: boolean
  /** Avatar parts this score just won. */
  won: string[]
}
