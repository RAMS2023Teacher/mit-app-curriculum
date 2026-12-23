// Finds a lesson's vocabulary words inside step text, so students can tap a word they forgot.
import { LESSONS_IN_ORDER } from '../curriculum'
import type { Lesson } from '../types'

export interface Word {
  term: string
  def: string
  icon?: string
}

/** Everyday words that are also vocabulary terms: linking them everywhere would only distract. */
const TOO_COMMON = new Set(['call', 'screen', 'input', 'output', 'item', 'feature', 'customer', 'speed', 'sharing', 'warning', 'error', 'player', 'sound', 'state', 'tag', 'test', 'feedback', 'pitch', 'bug', 'the ask', 'do it', 'market', 'spec', 'interval', 'iterate', 'survey', 'constant'])

/** Words this lesson may link: its own first, then every earlier lesson's. */
export function wordsFor(lesson: Lesson): Word[] {
  const upto = LESSONS_IN_ORDER.slice(0, LESSONS_IN_ORDER.findIndex((l) => l.id === lesson.id) + 1)
  const out = new Map<string, Word>()
  for (const v of [...lesson.vocab, ...upto.reverse().flatMap((l) => l.vocab)]) {
    const key = v.term.toLowerCase()
    if (!TOO_COMMON.has(key) && /^[a-z ]+$/i.test(v.term) && !out.has(key)) out.set(key, v)
  }
  // Longest first, so "global variable" wins over "variable".
  return [...out.values()].sort((a, b) => b.term.length - a.term.length)
}

export type Piece = string | Word & { text: string }

/** Split text at the first use of each word. `used` is shared across one step so a word is linked only once. */
export function splitWords(text: string, words: Word[], used: Set<string>): Piece[] {
  if (!words.length) return [text]
  const re = new RegExp(`\\b(${words.map((w) => w.term).join('|')})(s?)\\b`, 'gi')
  const out: Piece[] = []
  let last = 0
  for (const m of text.matchAll(re)) {
    const w = words.find((x) => x.term.toLowerCase() === m[1].toLowerCase())!
    if (used.has(w.term)) continue
    used.add(w.term)
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push({ ...w, text: m[0] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}
