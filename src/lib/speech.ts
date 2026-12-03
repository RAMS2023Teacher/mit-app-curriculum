/** Read text aloud with the browser's built-in voices (no network needed for English). */
import { getPrefs, speechRate } from './display'
import { translateText, translating } from './translate'

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

const plain = (t: string) =>
  t
    .replace(/\*\*|`/g, '')
    .replace(/^\s*[-*] /gm, '')
    .replace(/^\s*\d+\. /gm, '')
    .replace(/_{3,}/g, 'blank')
    .replace(/→/g, ', then ')

/** The best installed voice for a language tag such as 'pt-BR' (same country first, then same language). */
function voiceFor(tag: string): SpeechSynthesisVoice | undefined {
  let voices: SpeechSynthesisVoice[] = []
  try {
    voices = window.speechSynthesis.getVoices()
  } catch {
    /* no voice list on this device */
  }
  const norm = (l: string) => l.replace('_', '-').toLowerCase()
  const want = tag.toLowerCase()
  const base = want.split('-')[0]
  const exact = voices.filter((v) => norm(v.lang) === want)
  const close = voices.filter((v) => norm(v.lang).split('-')[0] === base)
  const pick = (list: SpeechSynthesisVoice[]) => list.find((v) => v.default) ?? list.find((v) => v.localService) ?? list[0]
  return pick(exact) ?? pick(close)
}
// Chrome fills in its voice list a moment after the first ask.
if (canSpeak()) {
  try {
    window.speechSynthesis.getVoices()
  } catch {
    /* ignore */
  }
}

/** Each speak() or stopSpeaking() makes older, still-waiting requests give up. */
let turn = 0

function say(text: string, tag: string, onEnd?: () => void) {
  const u = new SpeechSynthesisUtterance(text)
  u.rate = speechRate()
  u.lang = tag
  const voice = voiceFor(tag)
  if (voice) u.voice = voice
  u.onend = () => onEnd?.()
  u.onerror = () => onEnd?.()
  window.speechSynthesis.speak(u)
}

/** Read `text` (English, as written in the lessons) aloud, in Portuguese when the page is shown in Portuguese. */
export function speak(text: string, onEnd?: () => void) {
  if (!canSpeak()) return
  window.speechSynthesis.cancel()
  const mine = ++turn
  const english = plain(text)
  if (!translating()) return say(english, 'en-US', onEnd)
  void translateText(english)
    .catch(() => english)
    .then((t) => {
      // Stopped, or something else is being read now.
      if (mine !== turn) return
      say(t, t === english ? 'en-US' : 'pt-BR', onEnd)
    })
}

export function stopSpeaking() {
  turn++
  if (canSpeak()) window.speechSynthesis.cancel()
}

/** Should each new step be read aloud without being asked? */
export function autoReadOn(): boolean {
  return canSpeak() && getPrefs().autoRead
}
