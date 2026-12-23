// Slides, a one-page worksheet, its answer key and a checklist for any lesson.
// Everything is worked out from the lesson itself, so nothing here has to be written or updated by hand.
import { getLesson } from '../curriculum'
import { alignmentFor } from '../curriculum/alignment'
import { getStandard } from '../curriculum/standards'
import { requiredSteps } from '../curriculum/unit'
import type { ClassSettings, Lesson, QuizQuestion } from '../types'
import { shuffled } from './diag'

export type Slide =
  | { kind: 'title'; icon: string; title: string; question: string }
  | { kind: 'build'; name: string; mission: string }
  | { kind: 'question'; label: string; q: string; options: string[]; answer: number; explain: string }
  | { kind: 'words'; words: { term: string; def: string; icon?: string }[] }
  | { kind: 'code'; title: string; what: string; blocks: string[] }
  | { kind: 'steps'; steps: string[]; part?: string }
  | { kind: 'talk'; text: string }
  | { kind: 'close'; question: string; frame: string }

const LETTERS = 'ABCD'
export const MAX_CODE_LINES = 10

/** Blocks for a card or slide: at most `max` lines, never cut in the middle without saying so. */
export function cardBlocks(lesson: Lesson, max = MAX_CODE_LINES): string[] {
  const lines = lesson.card ? (lesson.steps[lesson.card.step]?.blocks ?? []) : []
  return lines.length <= max ? lines : [...lines.slice(0, max - 1), '… more blocks in the lesson']
}

export const warmupFor = (lesson: Lesson): { from: Lesson; q: QuizQuestion } | null => {
  const from = lesson.warmup && getLesson(lesson.warmup.from)
  const q = from && from.quiz[lesson.warmup!.q]
  return from && q ? { from, q } : null
}

/** The lesson's "what happens" question: the best one to answer on paper or as a class. */
export const traceQuestion = (lesson: Lesson): number => {
  const i = lesson.quiz.findIndex((q) => /what (happens|will|does|is shown|shows|should)|which way|what is count/i.test(q.q))
  return i === -1 ? 0 : i
}

const asSlide = (label: string, q: QuizQuestion): Slide => ({ kind: 'question', label, q: q.q, options: q.options, answer: q.answer, explain: q.explain })

export function slidesFor(lesson: Lesson, settings?: ClassSettings | null): Slide[] {
  const need = requiredSteps(lesson, settings).filter((i) => i < lesson.steps.length)
  const titles = need.map((i) => `${i + 1}. ${lesson.steps[i].title}`)
  const warm = warmupFor(lesson)
  const blocks = cardBlocks(lesson)
  return [
    { kind: 'title', icon: lesson.icon, title: lesson.title, question: lesson.bigQuestion ?? lesson.subtitle },
    ...(warm ? [asSlide('Warm-up', warm.q)] : []),
    { kind: 'build', name: lesson.project.name, mission: lesson.mission ?? lesson.project.description },
    { kind: 'words', words: lesson.vocab.slice(0, 5) },
    ...(blocks.length ? [{ kind: 'code' as const, title: 'Read these blocks', what: lesson.card!.what, blocks }] : []),
    ...(lesson.talk ? [{ kind: 'talk' as const, text: lesson.talk }] : []),
    { kind: 'steps', steps: titles },
    asSlide('Check yourself', lesson.quiz[traceQuestion(lesson)]),
    ...(lesson.apply ? [asSlide('Use it somewhere else', lesson.apply)] : []),
    { kind: 'close', question: lesson.reflect?.[0]?.q ?? '', frame: lesson.reflect?.[0]?.frame ?? '' },
  ]
}

export interface Worksheet {
  title: string
  icon: string
  question: string
  /** Words, and meanings in a mixed order that is the same every time. */
  terms: string[]
  meanings: string[]
  blocks: string[]
  questions: { label: string; q: string; options: string[] }[]
  write: { q: string; frame: string }[]
}

const meaningOrder = (lesson: Lesson) => shuffled(lesson.vocab.map((_, i) => i), 'sheet-' + lesson.id)
const sheetQuestions = (lesson: Lesson) => [
  { label: 'Read the blocks', q: lesson.quiz[traceQuestion(lesson)] },
  ...(warmupFor(lesson) ? [{ label: 'Look back', q: warmupFor(lesson)!.q }] : []),
  ...(lesson.apply ? [{ label: 'Use it somewhere else', q: lesson.apply }] : []),
]

/** What students get on paper. It never holds an answer: only answerKeyFor knows them. */
export function worksheetFor(lesson: Lesson): Worksheet {
  return {
    title: lesson.title,
    icon: lesson.icon,
    question: lesson.bigQuestion ?? '',
    terms: lesson.vocab.map((v) => v.term),
    meanings: meaningOrder(lesson).map((i) => lesson.vocab[i].def),
    blocks: cardBlocks(lesson, 7),
    questions: sheetQuestions(lesson).map(({ label, q }) => ({ label, q: q.q, options: q.options })),
    write: (lesson.reflect ?? []).slice(0, 2),
  }
}

export interface AnswerKey {
  title: string
  terms: { term: string; letter: string }[]
  blocks: string
  questions: { q: string; letter: string; answer: string; explain: string }[]
  standards: { code: string; text: string }[]
}

export function answerKeyFor(lesson: Lesson): AnswerKey {
  const order = meaningOrder(lesson)
  return {
    title: lesson.title,
    terms: lesson.vocab.map((v, i) => ({ term: v.term, letter: 'ABCDEFGH'[order.indexOf(i)] })),
    blocks: lesson.card?.what ?? '',
    questions: sheetQuestions(lesson).map(({ q }) => ({ q: q.q, letter: LETTERS[q.answer], answer: q.options[q.answer], explain: q.explain })),
    standards: alignmentFor(lesson.id).map((a) => ({ code: a.code, text: getStandard(a.code)?.text ?? '' })),
  }
}

export interface Checklist {
  title: string
  items: { label: string; day?: number }[]
  extra: string[]
}

export function checklistFor(lesson: Lesson, settings?: ClassSettings | null): Checklist {
  const need = requiredSteps(lesson, settings)
  const name = (i: number) => (i < lesson.steps.length ? `Step ${i + 1}: ${lesson.steps[i].title}` : (lesson.remix?.title ?? 'Remix'))
  const count = lesson.steps.length + (lesson.remix ? 1 : 0)
  return {
    title: lesson.title,
    items: [
      ...need.map((i) => ({ label: name(i), day: lesson.steps[i]?.day })),
      { label: `Quiz: ${settings?.quizPassPercent ?? 70}% or higher` },
      { label: lesson.individual ? 'Ship it: I sent my build' : 'Ship it: we sent our build' },
    ],
    extra: [...Array.from({ length: count }, (_, i) => i).filter((i) => !need.includes(i)).map(name), `Bonus quest: ${lesson.challenge.title.replace(/^Bonus:\s*/, '')}`],
  }
}
