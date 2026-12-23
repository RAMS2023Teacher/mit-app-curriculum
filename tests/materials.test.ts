// Slides, worksheets, keys, checklists, block cards, tappable words, videos and the feedback report.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { ALL_LESSONS, getLesson } from '../src/curriculum'
import { getStandard } from '../src/curriculum/standards'
import { MAX_CODE_LINES, answerKeyFor, cardBlocks, checklistFor, slidesFor, warmupFor, worksheetFor } from '../src/lib/materials'
import { splitWords, wordsFor } from '../src/lib/words'
import { videoOf } from '../src/lib/video'
import { bugsMarkdown, buildFeedback, feedbackMarkdown, sourceFile } from '../src/lib/report'
import { addBug, applyEvent, buy, newPlayer, saveFeedback } from '../src/game/rules.js'
import { MANIFEST } from '../src/game/manifest'

const count = (s: string) => s.split(/\s+/).filter(Boolean).length

test('every lesson has slides that fit on a projector', () => {
  for (const l of ALL_LESSONS) {
    const slides = slidesFor(l)
    assert.ok(slides.length >= 7 && slides.length <= 11, `${l.id}: ${slides.length} slides`)
    for (const s of slides) {
      if (s.kind === 'code') assert.ok(s.blocks.length <= MAX_CODE_LINES && !s.blocks.some((b) => /___/.test(b)), l.id)
      if (s.kind === 'question') assert.ok(count([s.q, ...s.options].join(' ')) <= 95, `${l.id}: ${s.q}`)
      if (s.kind === 'steps') assert.ok(s.steps.length <= 9, l.id)
    }
    assert.equal(slides.at(-1)!.kind, 'close')
  }
})

test('the worksheet never gives an answer away; the key has them all', () => {
  for (const l of ALL_LESSONS) {
    const w = worksheetFor(l)
    const text = JSON.stringify(w)
    const k = answerKeyFor(l)
    assert.ok(!/"(answer|explain|letter)"/.test(text), l.id)
    if (l.card) assert.ok(!text.includes(l.card.what), l.id)
    for (const q of k.questions) assert.ok(!text.includes(q.explain), l.id)
    assert.equal(k.questions.length, w.questions.length)
    assert.deepEqual([...w.meanings].sort(), l.vocab.map((v) => v.def).sort())
    k.terms.forEach((t) => assert.equal(w.meanings['ABCDEFGH'.indexOf(t.letter)], l.vocab.find((v) => v.term === t.term)!.def))
    assert.deepEqual(worksheetFor(l), w, 'the same every time')
    for (const s of k.standards) assert.equal(s.text, getStandard(s.code)!.text)
  }
})

test('a checklist lists what this class must do, and the rest as extra', () => {
  const l = getLesson('core-events')!
  const full = checklistFor(l)
  const ten = checklistFor(l, { maxCompanySize: 3, quizPassPercent: 80, unit: 'ten' })
  assert.equal(full.extra.length, 1)
  assert.ok(ten.extra.some((e) => /Long-press/.test(e)))
  assert.ok(!ten.items.some((e) => /Long-press/.test(e.label)))
  assert.ok(ten.items.some((e) => /80%/.test(e.label)))
})

test('block cards show finished blocks only', () => {
  const withCard = ALL_LESSONS.filter((l) => l.card)
  assert.ok(withCard.length >= 23)
  for (const l of withCard) assert.ok(cardBlocks(l).length > 0, l.id)
})

test('warm-ups come from another lesson', () => {
  assert.equal(warmupFor(getLesson('core-hello')!), null)
  for (const l of ALL_LESSONS) if (l.id !== 'core-hello') assert.notEqual(warmupFor(l)!.from.id, l.id)
})

test('words: each is linked once, whole words only, and the text is unchanged', () => {
  const words = wordsFor(getLesson('core-lists')!)
  const text = 'A list holds items. The list is listed. Variables remember.'
  const used = new Set<string>()
  const parts = splitWords(text, words, used)
  assert.equal(parts.map((p) => (typeof p === 'string' ? p : p.text)).join(''), text)
  const linked = parts.flatMap((p) => (typeof p === 'string' ? [] : [p.text]))
  assert.equal(linked.filter((t) => t.toLowerCase() === 'list').length, 1)
  assert.ok(linked.includes('Variables'))
})

test('videos: Drive, YouTube and Vimeo links play; anything else is refused', () => {
  assert.equal(videoOf('https://drive.google.com/file/d/1AbCdEfGhIjKl/view?usp=sharing')!.embed, 'https://drive.google.com/file/d/1AbCdEfGhIjKl/preview')
  for (const u of ['https://youtu.be/dQw4w9WgXcQ?t=3', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/shorts/dQw4w9WgXcQ']) assert.match(videoOf(u)!.embed, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/)
  assert.equal(videoOf('https://vimeo.com/123456789')!.site, 'Vimeo')
  for (const u of ['', undefined, 'nope', 'javascript:alert(1)', 'http://youtu.be/dQw4w9WgXcQ', 'https://evil.example/file/d/1AbCdEfGhIjKl', 'https://drive.google.com/drive/folders/x']) assert.equal(videoOf(u), null, String(u))
})

test('feedback: flags, rating XP once, and a report without names', () => {
  const p = newPlayer('u1')
  saveFeedback(p, 'core-loops', { key: 'step:2', reason: 'unclear', note: 'which | blank?' }, MANIFEST, 1)
  saveFeedback(p, 'core-loops', { rating: 2, hardest: 'step:2', change: 'a picture' }, MANIFEST, 2)
  const ctx = { now: 3, trusted: true }
  assert.equal(applyEvent(p, { t: 'rate', lesson: 'core-loops' }, MANIFEST, ctx).gained[0].xp, 10)
  assert.equal(applyEvent(p, { t: 'rate', lesson: 'core-loops' }, MANIFEST, ctx).gained.length, 0)
  assert.throws(() => saveFeedback(p, 'core-loops', { key: 'step:99', reason: 'hard', note: '' }, MANIFEST, 1), /Unknown step/)
  assert.throws(() => saveFeedback(p, 'core-loops', { rating: 9, hardest: '', change: '' }, MANIFEST, 1))
  const quiz = getLesson('core-loops')!.quiz
  const wrong = quiz.map((q, i) => (i === 1 ? (q.answer + 1) % 3 : q.answer))
  const rows = ['u1', 'u2', 'u3'].map((uid) => ({ uid, fb: uid === 'u1' ? p.fb! : {}, first: { 'core-loops': wrong } }))
  const [r] = buildFeedback(rows)
  assert.equal(r.average, 2)
  // A question everyone missed comes before one flag.
  assert.deepEqual(r.spots.map((x) => x.key), ['quiz:1', 'step:2'])
  assert.equal(r.spots.find((s) => s.key === 'quiz:1')!.missed, 100)
  const md = feedbackMarkdown([r], 'today')
  assert.match(md, /Step 3: /)
  assert.ok(!/u1|u2/.test(md))
  assert.match(md, /which \/ blank\?/)
  saveFeedback(p, 'core-loops', { key: 'step:2', reason: '', note: '' }, MANIFEST, 4)
  assert.deepEqual(p.fb!['core-loops'].flags, {})
})

test('the report names the file each lesson really lives in', () => {
  for (const l of ALL_LESSONS) {
    assert.ok(existsSync(sourceFile(l.id)), l.id)
    assert.ok(readFileSync(sourceFile(l.id), 'utf8').includes(`id: '${l.id}'`), l.id)
  }
})

test('problem reports: five a day each, small enough for one cell, no names in the copy', () => {
  const doc = { items: [] as never[] }
  const long = 'x'.repeat(5000)
  for (let i = 0; i < 5; i++) addBug(doc, { uid: 'a', name: 'Ann', role: 'student', text: `Broken ${i}`, page: '/x' }, 1000 + i, 'b' + i)
  assert.throws(() => addBug(doc, { uid: 'a', name: 'Ann', text: 'Broken again' }, 2000, 'z'), /5 reports/)
  assert.throws(() => addBug(doc, { uid: 'c', text: ' ' }, 2000, 'z'), /few words/)
  for (let i = 0; i < 200; i++) addBug(doc, { uid: 'u' + i, name: 'N', text: long, browser: long, errors: [long, long, long, long] }, 3000 + i, 'n' + i)
  assert.ok(JSON.stringify(doc).length <= 40000)
  assert.ok(!bugsMarkdown([{ id: '1', at: 0, uid: 'a', name: 'Ann', role: 'student', text: 'Broken', page: '/x', screen: '1 x 1', browser: 'B', errors: [], fixed: 0 }]).includes('Ann'))
})

test('the shop: buying an avatar part does not touch power-ups, and buying a goal clears it', () => {
  const p = { ...newPlayer('u'), xp: 100000 }
  const parts = Object.keys(MANIFEST.parts).filter((k) => MANIFEST.parts[k].rule.type === 'cost')
  buy(p, 'part:' + parts[0], MANIFEST, 1)
  assert.deepEqual(p.powerups, {})
  p.goal = 'part:' + parts[1]
  buy(p, p.goal, MANIFEST, 2)
  assert.equal(p.goal, undefined)
  const pu = Object.keys(MANIFEST.powerups)[0]
  buy(p, 'powerup:' + pu, MANIFEST, 3)
  assert.equal(p.powerups[pu], 1)
})
