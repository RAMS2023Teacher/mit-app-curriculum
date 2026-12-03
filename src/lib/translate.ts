// Page translation (Brazilian Portuguese). The Google version of the app has `backend.translate`;
// this file watches the page, sends English sentences in small batches and swaps the text in place.
// It only ever changes the *text* of existing text nodes (never adds or removes elements), so React
// keeps working, and it remembers the English so switching back is instant.
//
// The first half of the file is pure (no browser needed) and is tested in tests/display.test.ts.
import { DISPLAY_EVENT, getPrefs } from './display'

// ---------------------------------------------------------------- pure helpers

/** One piece of an element's inline content: text to translate, or something to keep exactly (code, names). */
export type Part = { text: string } | { keep: string }

export type Hole = { kind: 'num' | 'keep'; value: string } | { kind: 'gap' }

export interface Encoded {
  /** The text with {{0}}, {{1}}… where numbers, kept parts and tag boundaries were. */
  source: string
  holes: Hole[]
  /** For each stretch between separators (kept parts and gaps): the index of the text part it belongs to, or -1. */
  segs: number[]
  parts: Part[]
}

const NUMBER = /\d+(?:[.,:]\d+)*%?/g
/** Translators sometimes add spaces inside the braces. */
const HOLE = /\{\s*\{\s*(\d+)\s*\}\s*\}/g
const ph = (n: number) => `{{${n}}}`

/** Swap numbers, kept parts and tag boundaries for placeholders. */
export function encode(parts: Part[]): Encoded {
  const holes: Hole[] = []
  const segs: number[] = []
  let source = ''
  let afterText = false
  const hole = (h: Hole) => {
    holes.push(h)
    source += ph(holes.length - 1)
  }
  parts.forEach((p, i) => {
    if ('text' in p) {
      if (afterText) hole({ kind: 'gap' })
      segs.push(i)
      let last = 0
      for (const m of p.text.matchAll(NUMBER)) {
        source += p.text.slice(last, m.index)
        hole({ kind: 'num', value: m[0] })
        last = m.index + m[0].length
      }
      source += p.text.slice(last)
      afterText = true
    } else {
      if (!afterText) segs.push(-1)
      hole({ kind: 'keep', value: p.keep })
      afterText = false
    }
  })
  if (!afterText) segs.push(-1)
  return { source, holes, segs, parts }
}

/** Split into sentences with their spaces, so that `splitSentences(s).join('') === s`. */
export function splitSentences(source: string): string[] {
  const bits = source.split(/(?<=[.!?…])(\s+)/)
  const out: string[] = []
  for (let i = 0; i < bits.length; i += 2) {
    const s = bits[i] + (bits[i + 1] ?? '')
    if (s) out.push(s)
  }
  return out
}

/** Is there anything to translate here (at least two letters in a row, outside placeholders)? */
export function worthTranslating(sentence: string): boolean {
  return /\p{L}{2}/u.test(sentence.replace(HOLE, ' '))
}

/** Renumber a sentence's placeholders from 0, so "You have {{4}} XP" and "You have {{0}} XP" share one cache entry. */
export function normalize(sentence: string): { key: string; ids: number[] } {
  const ids: number[] = []
  const key = sentence.replace(HOLE, (_, n: string) => {
    ids.push(Number(n))
    return ph(ids.length - 1)
  })
  return { key, ids }
}

/** Put the element's own placeholder numbers back into a translated sentence.
 *  Returns null when the translation lost, repeated or invented a placeholder, or moved a tag boundary out of order. */
export function denormalize(translated: string, ids: number[], holes: Hole[]): string | null {
  const seen = new Set<number>()
  let ok = true
  let lastSep = -1
  const out = translated.replace(HOLE, (_, n: string) => {
    const local = Number(n)
    if (local >= ids.length || seen.has(local)) ok = false
    else {
      seen.add(local)
      if (holes[ids[local]]?.kind !== 'num') {
        if (local < lastSep) ok = false
        lastSep = local
      }
    }
    return ok ? ph(ids[local]) : ''
  })
  return ok && seen.size === ids.length ? out : null
}

export function cacheKey(lang: string, sentence: string): string {
  return `${lang}|${sentence.replace(/\s+/g, ' ').trim()}`
}

/** Build the translated text for an encoded element, sentence by sentence.
 *  A sentence with no translation yet (or a broken one) stays in English; `missing` lists what to ask for. */
export function assemble(enc: Encoded, lang: string, lookup: (key: string) => string | undefined): { text: string; missing: string[] } {
  const missing: string[] = []
  let text = ''
  for (const s of splitSentences(enc.source)) {
    const core = s.trim()
    if (!core || !worthTranslating(core)) {
      text += s
      continue
    }
    const lead = s.slice(0, s.indexOf(core))
    const trail = s.slice(lead.length + core.length)
    const { key, ids } = normalize(core)
    const found = lookup(cacheKey(lang, key))
    if (found === undefined) missing.push(key)
    const back = found === undefined ? null : denormalize(found.trim(), ids, enc.holes)
    text += lead + (back ?? core) + trail
  }
  return { text, missing }
}

/** Put numbers back and cut the text into one string per part (kept parts come back unchanged).
 *  Returns null if the text does not fit the element (then the caller keeps the English). */
export function decode(text: string, enc: Encoded): string[] | null {
  const out = enc.parts.map((p) => ('keep' in p ? p.keep : ''))
  let seg = 0
  let buf = ''
  let ok = true
  const flush = () => {
    const part = enc.segs[seg]
    if (part === undefined) ok = false
    else if (part >= 0) out[part] = buf
    else if (buf.trim()) ok = false
    buf = ''
    seg++
  }
  let last = 0
  for (const m of text.matchAll(HOLE)) {
    buf += text.slice(last, m.index)
    last = m.index + m[0].length
    const h = enc.holes[Number(m[1])]
    if (!h) return null
    if (h.kind === 'num') buf += h.value
    else flush()
  }
  buf += text.slice(last)
  flush()
  return ok && seg === enc.segs.length ? out : null
}

/** Encode, translate what the lookup knows, decode. English comes back for anything that does not work out. */
export function translateParts(parts: Part[], lang: string, lookup: (key: string) => string | undefined): { out: string[]; missing: string[] } {
  const enc = encode(parts)
  const english = parts.map((p) => ('text' in p ? p.text : p.keep))
  const { text, missing } = assemble(enc, lang, lookup)
  return { out: decode(text, enc) ?? english, missing }
}

// ---------------------------------------------------------------- cache

export type Translator = (lang: string, texts: string[]) => Promise<string[]>

const LANG = 'pt'
const STORE_KEY = 'appventure-tr-pt'
export const CACHE_MAX = 3000
const BATCH = 40
const DEBOUNCE_MS = 150
const RETRY_MS = 60_000

const cache = new Map<string, string>()
let cacheLoaded = false
let saveTimer: ReturnType<typeof setTimeout> | undefined

function loadCache() {
  if (cacheLoaded) return
  cacheLoaded = true
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]') as unknown
    if (Array.isArray(raw)) for (const e of raw) if (Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'string') cache.set(e[0], e[1])
  } catch {
    /* no saved translations */
  }
}
function saveCacheSoon() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify([...cache].slice(-CACHE_MAX)))
    } catch {
      /* storage full or off: the memory copy still works */
    }
  }, 800)
}
function remember(key: string, value: string) {
  cache.delete(key)
  cache.set(key, value)
  // Oldest entries go first.
  for (const k of cache.keys()) {
    if (cache.size <= CACHE_MAX) break
    cache.delete(k)
  }
}
const lookup = (key: string) => cache.get(key)

// ---------------------------------------------------------------- the translator (Google version only)

let override: Translator | null | undefined
let api: Translator | null | undefined
let loading: Promise<void> | null = null
const inBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'

// `../data` is loaded this way so this file's pure helpers can be imported in tests without the app's storage.
function loadApi(): Promise<void> {
  loading ??= import('../data')
    .then((m) => {
      const b = m.backend
      api = b.translate ? (lang, texts) => b.translate!(lang, texts) : null
    })
    .catch(() => {
      api = null
    })
    .then(() => {
      if (inBrowser) window.dispatchEvent(new Event(DISPLAY_EVENT))
    })
  return loading
}
if (inBrowser) void loadApi()

const translator = () => (override !== undefined ? override : api) ?? null

/** For tests and the manual test page: use this translator instead of the backend (null = none; undefined = backend again). */
export function setTranslator(fn: Translator | null | undefined) {
  override = fn
  if (inBrowser) window.dispatchEvent(new Event(DISPLAY_EVENT))
}

/** False in the demo and Firebase versions (only the class's Google version can translate). */
export function translationAvailable(): boolean {
  return !!translator()
}

/** Is the page being shown in Portuguese right now? */
export function translating(): boolean {
  return getPrefs().lang === LANG && translationAvailable()
}

const failedAt = new Map<string, number>()
const inFlight = new Set<string>()

/** Ask for these sentences (40 at a time) and remember the answers. */
async function fetchKeys(keys: string[]): Promise<void> {
  const fn = translator()
  if (!fn) return
  const now = Date.now()
  const todo = [...new Set(keys)].filter((k) => !cache.has(cacheKey(LANG, k)) && !inFlight.has(k) && now - (failedAt.get(k) ?? -RETRY_MS) >= RETRY_MS)
  todo.forEach((k) => inFlight.add(k))
  for (let i = 0; i < todo.length; i += BATCH) {
    const chunk = todo.slice(i, i + BATCH)
    try {
      const got = await fn(LANG, chunk)
      if (!Array.isArray(got) || got.length !== chunk.length) throw new Error('bad translation reply')
      chunk.forEach((k, j) => {
        if (typeof got[j] === 'string' && got[j].trim()) remember(cacheKey(LANG, k), got[j])
        else failedAt.set(k, Date.now())
      })
      saveCacheSoon()
    } catch {
      chunk.forEach((k) => failedAt.set(k, Date.now()))
    } finally {
      chunk.forEach((k) => inFlight.delete(k))
    }
  }
}

/** Translate a plain string (used by read-aloud). Gives the English back if translation is off or fails. */
export async function translateText(text: string): Promise<string> {
  if (!translating()) return text
  loadCache()
  const parts: Part[] = [{ text }]
  const first = translateParts(parts, LANG, lookup)
  if (!first.missing.length) return first.out[0]
  await fetchKeys(first.missing)
  return translateParts(parts, LANG, lookup).out[0]
}

// ---------------------------------------------------------------- the page

const INLINE = new Set(['STRONG', 'EM', 'SPAN', 'B', 'I'])
/** Never look inside these. */
const SKIP = 'pre, code, .blocks, .blk, [translate="no"], input, textarea, svg, script, style, [contenteditable="true"]'
/** Inside a sentence these stay exactly as they are. */
const KEEP = 'code, [translate="no"]'
/** The app itself, plus the pop-ups the app adds next to it. */
const ROOTS = '#root, .ask-backdrop, .spotlight, .nudge-bubble'

/** What we wrote into a text node, and the English it replaced. */
const shown = new WeakMap<Text, { orig: string; shown: string }>()

const original = (n: Text) => {
  const s = shown.get(n)
  return s && s.shown === n.data ? s.orig : n.data
}
function write(n: Text, orig: string, value: string) {
  if (value === orig) shown.delete(n)
  else shown.set(n, { orig, shown: value })
  if (n.data !== value) n.data = value
}

const isEl = (n: Node): n is Element => n.nodeType === 1
const isText = (n: Node): n is Text => n.nodeType === 3

/** An inline tag with only text, inline tags and kept bits inside. */
function inlineOnly(el: Element): boolean {
  if (el.matches(KEEP)) return true
  if (!INLINE.has(el.tagName) || el.matches(SKIP)) return false
  for (const c of el.children) if (!inlineOnly(c)) return false
  return true
}

type Leaf = { nodes: Text[] } | { keep: string }

/** Flatten a run of inline nodes into text groups (text nodes side by side count as one) and kept bits. */
function leaves(nodes: Node[], out: Leaf[] = []): Leaf[] {
  let group: Text[] | null = null
  for (const n of nodes) {
    if (isText(n)) {
      if (!group) out.push({ nodes: (group = []) })
      group.push(n)
    } else if (isEl(n)) {
      group = null
      if (n.matches(KEEP)) out.push({ keep: n.textContent ?? '' })
      else leaves([...n.childNodes], out)
    }
  }
  return out
}

function translateRun(run: Node[], missing: Set<string>) {
  const ls = leaves(run)
  const parts: Part[] = ls.map((l) => ('nodes' in l ? { text: l.nodes.map(original).join('') } : l))
  if (!parts.some((p) => 'text' in p && worthTranslating(p.text))) return
  const res = translateParts(parts, LANG, lookup)
  res.missing.forEach((k) => missing.add(k))
  ls.forEach((l, i) => {
    if (!('nodes' in l)) return
    // If nothing in this group changed, leave each node's own text alone.
    if (res.out[i] === (parts[i] as { text: string }).text) l.nodes.forEach((n) => write(n, original(n), original(n)))
    else l.nodes.forEach((n, j) => write(n, original(n), j === 0 ? res.out[i] : ''))
  })
}

/** Translate everything under a block element. */
function scan(el: Element, missing: Set<string>) {
  if (el.matches(SKIP)) return
  let run: Node[] = []
  const end = () => {
    if (run.length) translateRun(run, missing)
    run = []
  }
  for (const c of el.childNodes) {
    if (isText(c)) run.push(c)
    else if (isEl(c)) {
      if (inlineOnly(c)) run.push(c)
      else {
        end()
        scan(c, missing)
      }
    }
  }
  end()
}

/** Put the English back everywhere. */
function restore() {
  if (!inBrowser) return
  for (const root of document.querySelectorAll(ROOTS)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const s = shown.get(n as Text)
      if (!s) continue
      if ((n as Text).data === s.shown) (n as Text).data = s.orig
      shown.delete(n as Text)
    }
  }
}

/** The block element whose text a change belongs to (or null if it is not ours to translate). */
function blockOf(node: Node): Element | null {
  let el = isEl(node) ? node : node.parentElement
  while (el && INLINE.has(el.tagName) && el.parentElement) el = el.parentElement
  if (!el || !el.isConnected) return null
  if (el.closest(SKIP)) return null
  // Inside the app, or a pop-up that was just added next to it.
  return el.closest(ROOTS) || el.querySelector(ROOTS) ? el : null
}

/**
 * Keep the page in the chosen language. Call once when the app starts; returns a function that stops it
 * (and puts the English back). Does nothing in versions of the app that cannot translate.
 */
export function startTranslation(): () => void {
  if (!inBrowser) return () => {}
  let observer: MutationObserver | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  const dirty = new Set<Element>()
  const waiting = new Set<Element>()

  const flush = () => {
    timer = undefined
    if (stopped || !observer) return
    const missing = new Set<string>()
    const todo = [...dirty]
    dirty.clear()
    for (const el of todo) {
      if (!el.isConnected) continue
      const before = missing.size
      // A pop-up container outside the roots: only its roots are ours.
      if (el.closest(ROOTS)) scan(el, missing)
      else el.querySelectorAll(ROOTS).forEach((r) => scan(r, missing))
      if (missing.size > before) waiting.add(el)
    }
    // Our own writes are not news.
    observer.takeRecords()
    if (!missing.size) return
    const asked = [...missing]
    void fetchKeys(asked).then(() => {
      if (stopped || !observer) return
      // Only come back if something new arrived (otherwise a failing server would be asked for ever).
      if (!asked.some((k) => cache.has(cacheKey(LANG, k)))) return
      waiting.forEach((el) => dirty.add(el))
      waiting.clear()
      schedule()
    })
  }
  const schedule = () => {
    timer ??= setTimeout(flush, DEBOUNCE_MS)
  }
  const mark = (node: Node) => {
    const el = blockOf(node)
    if (!el) return
    dirty.add(el)
    schedule()
  }

  const on = () => {
    if (observer) return
    loadCache()
    observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') {
          // Text we wrote ourselves is not a change.
          const s = shown.get(r.target as Text)
          if (!s || s.shown !== (r.target as Text).data) mark(r.target)
        } else {
          for (const n of r.addedNodes) mark(isEl(n) ? n : r.target)
        }
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true })
    document.querySelectorAll(ROOTS).forEach((r) => dirty.add(r))
    schedule()
  }
  const off = () => {
    observer?.disconnect()
    observer = null
    clearTimeout(timer)
    timer = undefined
    dirty.clear()
    waiting.clear()
    restore()
  }
  const sync = () => {
    if (stopped) return
    const want = getPrefs().lang === LANG
    if (want && translationAvailable()) on()
    else off()
    // The page stays in English when it cannot be translated, so say so to screen readers and read-aloud.
    if (want && api !== undefined && !translationAvailable()) document.documentElement.lang = 'en'
  }

  window.addEventListener(DISPLAY_EVENT, sync)
  sync()
  return () => {
    stopped = true
    window.removeEventListener(DISPLAY_EVENT, sync)
    off()
  }
}
