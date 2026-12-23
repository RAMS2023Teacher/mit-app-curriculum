// ---------- Curriculum ----------

export type Track = 'core' | 'side' | 'mini' | 'games' | 'media' | 'tools' | 'launch'

/** One step in a lesson. `body` supports a tiny markdown subset:
 *  blank-line paragraphs, "- " bullets, "1. " numbered lists, **bold**, `code`.
 *  `blocks` are App Inventor block snippets, one block per line, indented with
 *  2 spaces per nesting level. Lines are color-coded by their first word:
 *  when → event, set → setter, call → method, if/else/for/while → control,
 *  initialize/get → variable, to → procedure. */
/** A block or component that is new on the required path, shown as a callout. */
export interface NewBlock {
  /** e.g. "format as decimal" or "HorizontalArrangement" */
  name: string
  /** where to find it, e.g. "Math drawer" or "Palette → Layout" */
  where: string
  /** one short sentence: what it does */
  what: string
}

export interface LessonStep {
  title: string
  body: string
  /**
   * The ONE thing to do, shown big: at most 26 words, starts with an action, no emoji (it is read aloud).
   * `body` is the detail folded under "Why? / How?".
   */
  short?: string
  /** Blocks. Write ___ for an empty slot the student must fill in themselves. */
  blocks?: string[]
  /** Optional: which App Inventor screen the student should be on. */
  editor?: 'designer' | 'blocks' | 'phone'
  /** Plain-language version of `body`: 1-3 short sentences, everyday words, no idioms. */
  simple?: string
  /** "Test now" checkpoint: what the student should see when this step works. */
  check?: string
  /** "Stuck? Check this" tips: the most common mistakes for this step. */
  stuck?: string[]
  /** This step starts class period N (only on multi-period lessons; omit for day 1). */
  day?: number
  /** New blocks/components introduced in this step. */
  newBlocks?: NewBlock[]
  /** Sentence starters for written or spoken tasks. */
  frames?: string[]
}

export interface QuizQuestion {
  q: string
  options: string[]
  /** index into options */
  answer: number
  explain: string
}

/** Automatic checks run against an uploaded .aia project file. */
export type AiaCheck =
  | { kind: 'component'; type: string; label: string; min?: number }
  | { kind: 'anyComponent'; types: string[]; label: string }
  | { kind: 'block'; type: string; label: string; min?: number }
  | { kind: 'anyBlock'; types: string[]; label: string }
  | { kind: 'event'; component: string; event: string; label: string }
  | { kind: 'method'; method: string; label: string }
  | { kind: 'eventCount'; min: number; label: string }
  | { kind: 'screens'; min: number; label: string }
  | { kind: 'totalBlocks'; min: number; label: string }
  | { kind: 'screenProp'; prop: string; label: string }

export interface Lesson {
  id: string
  title: string
  subtitle: string
  icon: string
  track: Track
  /** Programming concepts this lesson teaches (shown as chips). */
  concepts: string[]
  /** Rough number of 45-minute class periods. */
  periods: number
  xp: { quiz: number; build: number; bonus: number }
  project: { name: string; description: string }
  objectives: string[]
  intro: string
  vocab: { term: string; def: string; icon?: string }[]
  steps: LessonStep[]
  challenge: { title: string; body: string }
  quiz: QuizQuestion[]
  checks: AiaCheck[]
  teacherNotes: string
  /** What the student does, as a command: at most 14 words, no emoji. Read aloud. */
  mission?: string
  /** The lesson's big question: at most 15 words, ends with "?". Shown on the Class Screen too. */
  bigQuestion?: string
  /** Partner talk question on the Mission stage: at most 40 words. */
  talk?: string
  /** Reflection on the Ship it stage. One must ask about somewhere outside this lesson (transfer). */
  reflect?: { q: string; frame: string }[]
  /** Required "you do" task at the end of the build: a new feature described in words only. */
  remix?: { title: string; spec: string; hints: string[] }
  /** "If your device can't…" fallbacks shown to students. */
  devices?: { need: string; fallback: string }[]
  /** One question that uses the lesson's idea somewhere outside app building. Shown on the Ship it stage, never graded. */
  apply?: QuizQuestion
  /** An ungraded question from an earlier lesson, shown on the Mission stage. */
  warmup?: { from: string; q: number }
  /** The step whose blocks go on this lesson's block card, and what those blocks do. */
  card?: { step: number; title: string; what: string }
  /** Capstone idea cards that are doable with what this path taught. */
  ideas?: { title: string; pitch: string; uses: string[]; stretch: string; markets?: string[] }[]
  /** Every student submits their own build (Solo Challenge). */
  individual?: boolean
}

export interface TreeNode {
  lessonId: string
  /** column (0..6, 3 = center trunk) */
  col: number
  /** row from the top */
  row: number
  prereqs: string[]
  prereqMode: 'all' | 'any'
  /** Nodes that share a branchId are a "choose one" fork. */
  branchId?: string
  optional?: boolean
}

export interface Branch {
  id: string
  label: string
  description: string
}

// ---------- People & classes ----------

export type Role = 'teacher' | 'student'

export interface UserProfile {
  uid: string
  name: string
  email?: string
  role: Role | null
  classIds: string[]
}

export interface ClassSettings {
  maxCompanySize: number
  quizPassPercent: number
  /** lessonId → link to a starter .aia the teacher shared (e.g. Google Drive) */
  starters?: Record<string, string>
  /** Where students build: MIT App Inventor (default) or the teacher's AppQuest site. */
  builder?: { kind: 'appinventor' | 'appquest'; url?: string; classCode?: string }
  /** 🧪 Skill Check: which of the two checks students can take right now. */
  diag?: { pre?: boolean; post?: boolean; /** Students must finish an open check before anything else. */ required?: boolean }
  /** lessonId → the teacher's own XP values for that lesson (otherwise the lesson's defaults) */
  xp?: Record<string, Lesson['xp']>
  /** lessonId → a video the teacher picked (Google Drive, YouTube or Vimeo link) */
  videos?: Record<string, string>
  /** 'ten' = the 10-class unit (src/curriculum/unit.ts). Missing or 'full' = the full course, about 40 classes. */
  unit?: 'ten' | 'full'
}

/** What the teacher shows on the projector Class Screen. */
export interface ClassBoard {
  goal: string
  /** Custom question of the day. Empty = pick one automatically from the lessons. */
  question: string
  answer: string
  /** When class ends (ms since epoch), or null. The one countdown on the Class Screen. */
  timerEnd: number | null
  /** When the countdown was set (ms), for the "time left" bar. */
  timerStart?: number | null
  /** Up to 3 short "what to work on" lines shown under the mission. */
  agenda?: string[]
  /** Lesson the question and experts follow. Empty = the lesson most companies are on. */
  lessonId?: string
  /** Local day ('YYYY-MM-DD') the custom question was typed, so yesterday's question never lingers. */
  questionDay?: string
  /** Cards and markers the teacher turned off. */
  hide?: { wins?: boolean; experts?: boolean; idle?: boolean; helpNotes?: boolean }
}

/** Link between an AppVenture class and a Google Classroom course. */
export interface ClassroomLink {
  courseId: string
  courseName: string
  topicId?: string
  /** lessonId → the Classroom assignment created for it */
  coursework: Record<string, { id: string; link: string; points: number; due?: string; state?: string; postedAt?: number }>
  lastRosterSync?: number
  lastGradeSync?: number
}

export interface ClassroomCourse {
  id: string
  name: string
  section?: string
}

export interface ClassRoom {
  id: string
  name: string
  teacherId: string
  teacherName: string
  joinCode: string
  createdAt: number
  settings: ClassSettings
  board?: ClassBoard
  classroom?: ClassroomLink
  /** lessonId → assigned to the class, with an optional due date ('YYYY-MM-DD' or ''). */
  assignments?: Record<string, { due: string; at: number }>
  /** The arcade is open to everyone until this time (ms). */
  arcadeUntil?: number
  arcadeGifts?: { at: number; secs: number }[]
}

/** A company's pitch card for Pitch Day. */
export interface Pitch {
  product: string
  oneLiner: string
  problem: string
  ask: string
  link: string
}

/** One Pitch Day funding round. Play money only: it pays company XP and badges, never grades. */
export interface FundingRound {
  id: string
  name: string
  status: 'open' | 'closed'
  /** Play dollars each student can invest. */
  budget: number
  /** Play dollars the teacher (the lead Shark) can invest. */
  sharkBudget: number
  /** A company that raises this much is "funded". */
  goal: number
  /** Totals stay secret from students until the round closes. */
  hide: boolean
  openedAt: number
  closedAt: number
  /** companyId → dollars raised (empty for students while a secret round is open). */
  totals: Record<string, number>
  backers: Record<string, number>
  shark: Record<string, number>
  results?: Record<string, { raised: number; backers: number; shark: number; xp: number; tags: string[] }>
}

/** Turn-in status read from Google Classroom. */
export type TrackState = 'graded' | 'done' | 'late' | 'missing' | 'assigned'
export interface Tracking {
  at: number
  /** uid → lessonId → status */
  students: Record<string, Record<string, { state: TrackState; grade: number | null; link: string }>>
}

export interface Member {
  uid: string
  name: string
  email?: string
  companyId: string | null
  joinedAt: number
  /** Simple mode: bigger words, one instruction per step, fewer quiz choices. Classmates never see this. */
  simple?: boolean
}

export type LogoShape = 'circle' | 'shield' | 'hex' | 'square' | 'diamond' | 'star'

export interface LogoSpec {
  shape: LogoShape
  bg: string
  fg: string
  ring: string
  icon: string
  initials: string
  pattern: 'none' | 'stripes' | 'dots' | 'split'
}

export interface QuizResult {
  score: number
  total: number
  by: string
  byName: string
  at: number
  /** Set by the teacher to excuse a student from this quiz (e.g. long absence). */
  excused?: boolean
}

/** A company's capstone plan, filled in on the Mission stage. */
export interface CapstonePlan {
  idea: string
  pitch: string
  must: string[]
  nice: string[]
  /** uid → what this person owns / their role */
  roles: Record<string, string>
  approved: boolean
  feedback: string
  updatedAt: number
}

export interface Company {
  id: string
  classId: string
  name: string
  tagline: string
  logo: LogoSpec
  memberIds: string[]
  memberNames: Record<string, string>
  inviteCode: string
  /** branchId → chosen lessonId */
  choices: Record<string, string>
  /** lessonId → uid → that student's best quiz result. Every member takes the quiz. */
  quizzes: Record<string, Record<string, QuizResult>>
  /** lessonId → capstone plan */
  plans?: Record<string, CapstonePlan>
  /** Target market ids: [main, second (after diversifying)]. `market` is the main one. */
  markets?: string[]
  market?: string
  pitch?: Pitch
  /** Extra company XP from funding rounds. */
  bonus?: { id: string; label: string; xp: number }[]
  createdAt: number
}

// ---------- Submissions ----------

export interface AiaReport {
  fileName: string
  projectName: string
  screens: string[]
  components: Record<string, number>
  blocks: Record<string, number>
  events: string[]
  methods: string[]
  screenProps: Record<string, string>
  totalBlocks: number
  checks: { label: string; passed: boolean }[]
}

/** 1 = just starting, 2 = getting there, 3 = got it, 4 = beyond */
export interface Rubric {
  works?: number
  idea?: number
  own?: number
}

/** 🐞 A problem report sent from inside the app. */
export interface BugReport {
  id: string
  at: number
  uid: string
  name: string
  role: Role
  text: string
  page: string
  screen: string
  browser: string
  errors: string[]
  /** When it was marked fixed, or 0. */
  fixed: number
}

export type SubmissionStatus = 'pending' | 'approved' | 'returned'

export interface Submission {
  id: string
  classId: string
  companyId: string
  companyName: string
  lessonId: string
  link: string
  notes: string
  claimsBonus: boolean
  aia: AiaReport | null
  /** uid → what that partner did (capstones and Launch Day) */
  contributions?: Record<string, string>
  status: SubmissionStatus
  feedback: string
  bonusApproved: boolean
  /** Scores from 1 to 4, seen only by the company and the teacher. */
  rubric?: Rubric
  submittedBy: string
  submittedByName: string
  submittedAt: number
  reviewedAt: number | null
}

/** Public, class-visible record that a company's build was approved (written on review). */
export interface Approval {
  id: string // `${companyId}__${lessonId}` or, for solo lessons, `${companyId}__${lessonId}__${uid}`
  companyId: string
  lessonId: string
  /** Set for individual (solo) lessons: whose build was approved. */
  uid?: string
  bonus: boolean
  at: number
}

/** ✋ "I'm stuck": one live request per student, gone after an hour. No emails. */
export interface HelpRequest {
  uid: string
  name: string
  companyId: string | null
  at: number
  /** Exact place, e.g. "Loops & Timers · Step 5: The timer loop" */
  where: string
  note: string
  avatar: Record<string, string>
}

/** What the class display polls: who needs help and who has gone quiet. */
export interface Desk {
  help: HelpRequest[]
  idle: string[]
}

export interface HelpWhere {
  lesson: string
  stage: string
  step?: number
  label: string
}

/** One finished 🧪 Skill Check. answers: question id → choice picked (-1 = "I don't know yet"). */
export interface DiagAttempt {
  at: number
  answers: Record<string, number>
}
export interface DiagRecord {
  uid: string
  pre?: DiagAttempt
  post?: DiagAttempt
}
