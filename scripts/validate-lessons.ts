// Checks every lesson against docs/LESSON_SPEC.md. Run with: npm run validate [-- lesson-id-prefix ...]
import { ALL_LESSONS } from '../src/curriculum/index.ts'
import { MARKETS } from '../src/game/markets.ts'
import { LESSONS_IN_ORDER } from '../src/curriculum/index.ts'
import { UNIT_FIT } from '../src/curriculum/unit.ts'

const words = (t = '') => t.replace(/`[^`]*`/g, 'x').replace(/\*\*/g, '').split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length
const sentences = (t = '') => t.replace(/`[^`]*`/g, 'x').replace(/\b(e\.g|i\.e|vs|etc)\./gi, '$1').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)
const hasEmoji = (t = '') => /\p{Extended_Pictographic}/u.test(t)
const VERBS = new Set('Add Drag Click Set Test Open Type Choose Build Change Name Make Write Pick Plan Draw Ask Show Tell Run Go Put Snap Fill Find Read Fix Try Save Export Upload Connect Install Turn Play Record Share Swap Give Decide List Sketch Start Use Check Move Create Delete Copy Look Press Tap Watch Trade Explain Finish Rename Remove Scan Sign Compare Match Sort Count Keep Let Walk Hold Paste Duplicate Join Polish Present Practice Interview Invite'.split(' '))
const IDIOMS = /piece of cake|under the hood|nail(ed)? it|crack the case|breathing room|live and die|shake it off|hit the ground|from scratch|ballpark|rule of thumb|in a nutshell|up and running|out of the box|on the fly|spaghetti|bells and whistles|level up your game|take it for a spin|the sky is the limit|back to square one|get your feet wet/i
const TRANSFER = /outside this lesson|in an app you use|in real life/i
const MARKET_IDS = new Set(MARKETS.map((m) => m.id))

const only = process.argv.slice(2)
const problems: string[] = []
let checked = 0
for (const l of ALL_LESSONS) {
  if (only.length && !only.some((p) => l.id.startsWith(p))) continue
  checked++
  const bad = (msg: string) => problems.push(`${l.id}: ${msg}`)
  const max = (label: string, text: string | undefined, n: number) => {
    if (!text) return bad(`${label} is missing`)
    if (words(text) > n) bad(`${label} has ${words(text)} words (max ${n}): "${text.slice(0, 60)}…"`)
    if (IDIOMS.test(text)) bad(`${label} uses an idiom: "${text.match(IDIOMS)![0]}"`)
  }
  const noLong = (label: string, text = '') => sentences(text).forEach((s) => words(s) > 26 && bad(`${label} has a ${words(s)}-word sentence (max 26): "${s.slice(0, 60)}…"`))

  max('mission', l.mission, 14)
  if (hasEmoji(l.mission)) bad('mission has an emoji')
  max('bigQuestion', l.bigQuestion, 15)
  if (l.bigQuestion && !l.bigQuestion.trim().endsWith('?')) bad('bigQuestion must end with ?')
  max('talk', l.talk, 40)
  max('project.description', l.project.description, 30)
  max('intro', l.intro, 50)
  noLong('intro', l.intro)
  if (l.vocab.length < 3 || l.vocab.length > 5) bad(`vocab has ${l.vocab.length} terms (3 to 5)`)
  l.vocab.forEach((v) => {
    max(`vocab "${v.term}"`, v.def, 15)
    if (!v.icon) bad(`vocab "${v.term}" needs an icon`)
  })
  if (l.objectives.length < 2 || l.objectives.length > 4) bad(`objectives: ${l.objectives.length} (2 to 4)`)
  l.objectives.forEach((o, i) => max(`objective ${i + 1}`, o, 16))
  if (l.steps.length < 5 || l.steps.length > 9) bad(`steps: ${l.steps.length} (5 to 9)`)
  l.steps.forEach((s, i) => {
    const at = `step ${i + 1} "${s.title}"`
    if (words(s.title) > 7) bad(`${at}: title has ${words(s.title)} words (max 7)`)
    max(`${at} short`, s.short, 26)
    if (s.short) {
      if (hasEmoji(s.short)) bad(`${at}: short has an emoji`)
      const first = s.short.replace(/\*\*/g, '').trim().split(/\s+/)[0].replace(/[^A-Za-z]/g, '')
      if (!VERBS.has(first)) bad(`${at}: short must start with an action verb, not "${first}"`)
    }
    max(`${at} body`, s.body, 75)
    noLong(`${at} body`, s.body)
    if (s.simple) bad(`${at}: remove "simple" (use short)`)
    if (s.check) {
      max(`${at} check`, s.check, 30)
      if (!/^(test now|done when)/i.test(s.check)) bad(`${at}: check must start with "Test now:" or "Done when"`)
    }
    if ((s.stuck ?? []).length > 3) bad(`${at}: more than 3 stuck tips`)
    ;(s.stuck ?? []).forEach((t, k) => max(`${at} stuck ${k + 1}`, t, 25))
    ;(s.newBlocks ?? []).forEach((b) => max(`${at} newBlock "${b.name}"`, b.what, 20))
    ;(s.frames ?? []).forEach((f, k) => max(`${at} frame ${k + 1}`, f, 15))
  })
  max('challenge.body', l.challenge.body, 60)
  if (l.remix) {
    max('remix.spec', l.remix.spec, 60)
    if (l.remix.hints.length < 2 || l.remix.hints.length > 3) bad('remix needs 2 or 3 hints')
    l.remix.hints.forEach((h, k) => max(`remix hint ${k + 1}`, h, 30))
  }
  if (l.quiz.length !== 4) bad(`quiz has ${l.quiz.length} questions (exactly 4)`)
  l.quiz.forEach((q, i) => {
    if (q.options.length < 3 || q.options.length > 4) bad(`quiz ${i + 1}: ${q.options.length} options (3 or 4)`)
    if (q.answer < 0 || q.answer >= q.options.length) bad(`quiz ${i + 1}: answer index out of range`)
    max(`quiz ${i + 1} explain`, q.explain, 25)
    if (hasEmoji(q.q)) bad(`quiz ${i + 1}: question has an emoji`)
  })
  if (new Set(l.quiz.map((q) => q.answer)).size < 2) bad('quiz: the right answer is in the same position every time')
  if (!l.quiz.some((q) => /what (happens|will|does|is shown|shows)|predict|after|then what|how many times/i.test(q.q))) bad('quiz needs a predict/trace question ("What happens…", "What will…")')
  if (!l.reflect || l.reflect.length < 1 || l.reflect.length > 2) bad('reflect needs 1 or 2 questions')
  ;(l.reflect ?? []).forEach((r, i) => {
    max(`reflect ${i + 1}`, r.q, 30)
    if (!r.frame) bad(`reflect ${i + 1} needs a frame`)
    else max(`reflect ${i + 1} frame`, r.frame, 15)
  })
  if (l.reflect && !l.reflect.some((r) => TRANSFER.test(r.q))) bad('reflect needs a transfer question ("outside this lesson", "in an app you use" or "in real life")')
  // Extras (src/curriculum/extras.ts)
  if (!l.apply) bad('apply (use it somewhere else) is missing')
  else {
    max('apply question', l.apply.q, 40)
    max('apply explain', l.apply.explain, 25)
    if (l.apply.options.length !== 3) bad('apply needs exactly 3 options')
    if (!(l.apply.answer >= 0 && l.apply.answer < l.apply.options.length)) bad('apply: answer index out of range')
    if (hasEmoji(l.apply.q)) bad('apply: question has an emoji')
    if (/\b(TinyDB|Canvas|Screen1|\w+\.(Text|Click))\b/.test(l.apply.q) && l.id !== 'tools-tinydb') bad('apply: ask about something outside App Inventor')
  }
  if (l.id !== 'core-hello') {
    const w = l.warmup
    if (!w) bad('warmup is missing')
    else {
      const order = LESSONS_IN_ORDER.map((x) => x.id)
      const from = LESSONS_IN_ORDER.find((x) => x.id === w.from)
      if (!from?.quiz[w.q]) bad('warmup points at a question that does not exist')
      if (order.indexOf(w.from) >= order.indexOf(l.id)) bad('warmup must come from an earlier lesson')
      if (UNIT_FIT[l.id] && !UNIT_FIT[w.from]) bad('warmup must come from the 10-class unit, because this lesson is in it')
    }
  }
  if (l.card) {
    const blocks = l.steps[l.card.step]?.blocks
    if (!blocks) bad('card points at a step with no blocks')
    else if (blocks.some((b) => /_{3,}/.test(b))) bad('card gives students a step with blanks. Use a finished one')
    max('card text', l.card.what, 20)
  }
  ;(l.ideas ?? []).forEach((idea) => {
    if (!idea.markets?.length) bad(`idea "${idea.title}" needs markets`)
    ;(idea.markets ?? []).forEach((m) => !MARKET_IDS.has(m) && bad(`idea "${idea.title}": unknown market "${m}"`))
  })
}
if (problems.length) {
  console.log(problems.join('\n'))
  console.log(`\n${problems.length} problem(s) in ${checked} lesson(s).`)
  process.exit(1)
}
console.log(`All ${checked} lesson(s) follow docs/LESSON_SPEC.md.`)
