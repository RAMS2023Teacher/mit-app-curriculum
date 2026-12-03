// Run with: npx tsx --test tests/display.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ALL_CLASSES, DEFAULT_PREFS, classesFor, cleanPrefs, getPrefs, lessMotion, speechRate, themeFor } from '../src/lib/display.ts'
import type { Part } from '../src/lib/translate.ts'
import { assemble, cacheKey, decode, denormalize, encode, normalize, splitSentences, translateParts, translationAvailable, worthTranslating } from '../src/lib/translate.ts'

// A pretend translator: knows a few sentences, keyed the way the cache is.
const dict = (pairs: Record<string, string>) => (key: string) => pairs[key.replace(/^pt\|/, '')]

test('prefs: defaults', () => {
  assert.deepEqual(getPrefs(), DEFAULT_PREFS)
  assert.deepEqual(cleanPrefs(null), DEFAULT_PREFS)
  assert.equal(DEFAULT_PREFS.theme, 'auto')
  assert.equal(DEFAULT_PREFS.lang, 'en')
  assert.equal(DEFAULT_PREFS.size, 'm')
  assert.equal(lessMotion(), false)
  assert.equal(speechRate(), 0.95)
})

test('prefs: bad saved values fall back to the defaults, good ones are kept', () => {
  const p = cleanPrefs({ font: 'comic', size: 'xl', contrast: 'yes', lessMotion: true, lang: 'pt', extra: 1 })
  assert.equal(p.font, 'standard')
  assert.equal(p.size, 'xl')
  assert.equal(p.contrast, false)
  assert.equal(p.lessMotion, true)
  assert.equal(p.lang, 'pt')
  assert.equal('extra' in p, false)
})

test('classesFor: the class list applyPrefs sets', () => {
  assert.deepEqual(classesFor(DEFAULT_PREFS), ['f-standard', 't-m', 'sp-normal', 'lt-normal'])
  const p = cleanPrefs({ font: 'lexend', size: 'xl', spacing: 'wide', letters: 'wide', contrast: true, lessMotion: true })
  assert.deepEqual(classesFor(p), ['f-lexend', 't-xl', 'sp-wide', 'lt-wide', 'c-high', 'mo-less'])
  for (const c of classesFor(p)) assert.ok(ALL_CLASSES.includes(c), c)
})

test('themeFor: auto is light unless the device asks for dark', () => {
  assert.equal(themeFor(DEFAULT_PREFS, false), 'light')
  assert.equal(themeFor(DEFAULT_PREFS, true), 'dark')
  assert.equal(themeFor(cleanPrefs({ theme: 'cream' }), true), 'cream')
  assert.equal(themeFor(cleanPrefs({ theme: 'light' }), true), 'light')
})

test('encode: code and numbers are protected', () => {
  const enc = encode([{ text: 'Set ' }, { keep: 'Button1.Text' }, { text: ' to 42 and wait 3.5 seconds.' }])
  assert.equal(enc.source, 'Set {{0}} to {{1}} and wait {{2}} seconds.')
  assert.ok(!enc.source.includes('Button1'))
  assert.ok(!/\d/.test(enc.source.replace(/\{\{\d+\}\}/g, '')))
  assert.deepEqual(enc.holes, [
    { kind: 'keep', value: 'Button1.Text' },
    { kind: 'num', value: '42' },
    { kind: 'num', value: '3.5' },
  ])
})

test('placeholders survive a round trip', () => {
  const parts: Part[] = [{ text: 'Set ' }, { keep: 'Button1.Text' }, { text: ' to 42 and wait 3.5 seconds.' }]
  const enc = encode(parts)
  // Untranslated: exactly the English comes back.
  assert.deepEqual(decode(enc.source, enc), ['Set ', 'Button1.Text', ' to 42 and wait 3.5 seconds.'])
  // Translated, with the numbers in a different order and spaces inside the braces.
  const { out, missing } = translateParts(parts, 'pt', dict({ 'Set {{0}} to {{1}} and wait {{2}} seconds.': 'Espere { {2} } segundos e defina {{0}} como {{1}}.' }))
  assert.deepEqual(missing, [])
  assert.deepEqual(out, ['Espere 3.5 segundos e defina ', 'Button1.Text', ' como 42.'])
})

test('bold text keeps its place', () => {
  const parts: Part[] = [{ text: 'Tap the ' }, { text: 'Designer' }, { text: ' button.' }]
  assert.equal(encode(parts).source, 'Tap the {{0}}Designer{{1}} button.')
  const { out } = translateParts(parts, 'pt', dict({ 'Tap the {{0}}Designer{{1}} button.': 'Toque no botão {{0}}Designer{{1}}.' }))
  assert.deepEqual(out, ['Toque no botão ', 'Designer', '.'])
})

test('a missing placeholder falls back to English for that sentence only', () => {
  const parts: Part[] = [{ text: 'You earned 35 XP. Open the ' }, { keep: 'Blocks' }, { text: ' tab now.' }]
  const { out, missing } = translateParts(
    parts,
    'pt',
    dict({
      'You earned {{0}} XP.': 'Você ganhou XP.', // lost the number
      'Open the {{0}} tab now.': 'Abra a aba {{0}} agora.',
    }),
  )
  assert.deepEqual(missing, [])
  assert.deepEqual(out, ['You earned 35 XP. Abra a aba ', 'Blocks', ' agora.'])
})

test('broken translations are refused', () => {
  const holes = encode([{ text: 'a' }, { text: 'b' }, { text: 'c 7' }]).holes // gap, gap, num
  assert.equal(denormalize('x {{0}} y {{1}} z {{2}}', [0, 1, 2], holes), 'x {{0}} y {{1}} z {{2}}')
  assert.equal(denormalize('{{2}} x {{0}} y {{1}}', [0, 1, 2], holes), '{{2}} x {{0}} y {{1}}') // a number may move
  assert.equal(denormalize('x {{1}} y {{0}} z {{2}}', [0, 1, 2], holes), null) // tag boundaries swapped
  assert.equal(denormalize('x {{0}} y {{0}} z {{1}} {{2}}', [0, 1, 2], holes), null) // repeated
  assert.equal(denormalize('x {{0}} y {{1}} z {{2}} {{3}}', [0, 1, 2], holes), null) // invented
  assert.equal(denormalize('x y z', [0, 1, 2], holes), null) // all lost
  // Words that would land inside a kept piece cannot be placed: keep the English.
  const parts: Part[] = [{ text: 'Use ' }, { keep: 'x' }]
  assert.deepEqual(translateParts(parts, 'pt', dict({ 'Use {{0}}': '{{0}} usar' })).out, ['Use ', 'x'])
})

test('sentences: split, normalised and reported missing', () => {
  const s = 'First one.  Second one! Third?'
  assert.deepEqual(splitSentences(s), ['First one.  ', 'Second one! ', 'Third?'])
  assert.equal(splitSentences(s).join(''), s)
  assert.deepEqual(normalize('Wait {{4}} and {{7}}'), { key: 'Wait {{0}} and {{1}}', ids: [4, 7] })
  assert.equal(worthTranslating('{{0}} / {{1}} ⭐'), false)
  assert.equal(worthTranslating('Go'), true)
  const enc = encode([{ text: 'Level 3. You have 10 XP. ⭐ 5' }])
  const res = assemble(enc, 'pt', () => undefined)
  assert.equal(res.text, enc.source)
  assert.deepEqual(res.missing, ['Level {{0}}.', 'You have {{0}} XP.'])
})

test('cache key', () => {
  assert.equal(cacheKey('pt', '  Tap   the\n button. '), 'pt|Tap the button.')
  assert.notEqual(cacheKey('pt', 'Hello'), cacheKey('es', 'Hello'))
})

test('no translator outside the Google version', () => {
  assert.equal(translationAvailable(), false)
})
