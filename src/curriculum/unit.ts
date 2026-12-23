import type { ClassSettings, Lesson } from '../types'

/**
 * The 10-class unit: ten 42-minute classes that end with Pitch Day.
 *
 * Every student does the four core lessons, builds ONE product (their company picks from three), and pitches it.
 * All other lessons stay open after Pitch Day as extras, for fast companies or a longer unit.
 * A class uses this plan when `settings.unit` is 'ten'. Without it, the class follows the full course (about 40 classes).
 */
export const UNIT_CLASSES = 10
export const CLASS_MINUTES = 42

export interface UnitDay {
  day: number
  title: string
  /** The big thing students should be able to say or do when they leave. */
  goal: string
  lessons: string[]
  plan: { mins: number; what: string }[]
  /** What to do if the class is running behind. */
  behind: string
}

const PRODUCTS = ['mini-quiz', 'mini-sound', 'mini-convert']

export const UNIT_DAYS: UnitDay[] = [
  {
    day: 1,
    title: 'Get set up',
    goal: 'My company has a name, and my phone shows my app.',
    lessons: ['core-hello'],
    plan: [
      { mins: 12, what: 'Skill Check (before the unit). It opens by itself and is not a grade.' },
      { mins: 8, what: 'Pick partners, make a company, and design a logo.' },
      { mins: 19, what: 'Hello, App Inventor: steps 1 to 3 (project, phone connection, components).' },
      { mins: 3, what: 'Everyone shows a connected phone or emulator. Save and pack up.' },
    ],
    behind: 'Stop after the phone connects. Step 3 is a quick start for class 2.',
  },
  {
    day: 2,
    title: 'Your first app talks',
    goal: 'I can say what an event is and show one in my app.',
    lessons: ['core-hello'],
    plan: [
      { mins: 4, what: 'Reconnect phones. Partners name the parts of the screen.' },
      { mins: 20, what: 'Hello, App Inventor: steps 4 to 6 (blocks, test, export).' },
      { mins: 10, what: 'Quiz, then ship the build.' },
      { mins: 8, what: 'Talk it over with your partner. Fast companies do the Remix.' },
    ],
    behind: 'Skip the Remix. Take the quiz as a class with hands up, then each student enters it.',
  },
  {
    day: 3,
    title: 'Many buttons, many events',
    goal: 'I can make different events do different things.',
    lessons: ['core-events'],
    plan: [
      { mins: 4, what: 'Warm-up question.' },
      { mins: 27, what: 'Mood Switcher: steps 1, 2, 3, 5 and 6. Step 4 (long press) is extra.' },
      { mins: 8, what: 'Quiz, then ship the build.' },
      { mins: 3, what: 'One company shows its app on the board.' },
    ],
    behind: 'Two mood buttons are enough. The quiz can wait for the start of class 4.',
  },
  {
    day: 4,
    title: 'Apps that remember',
    goal: 'I can use a variable to keep count of something.',
    lessons: ['core-variables'],
    plan: [
      { mins: 4, what: 'Warm-up question.' },
      { mins: 6, what: 'Act out a variable with a box and sticky notes: take the number out, add 1, put it back.' },
      { mins: 28, what: 'Tap Tycoon: steps 1 to 3 (screen, variables, earning coins).' },
      { mins: 4, what: 'Partners explain what "coins + perTap" does.' },
    ],
    behind: 'Share the starter project so companies skip the screen design in step 1.',
  },
  {
    day: 5,
    title: 'Upgrades, then a secret number',
    goal: 'I can predict what a variable will be after a few taps.',
    lessons: ['core-variables', 'core-conditionals'],
    plan: [
      { mins: 16, what: 'Tap Tycoon: steps 4, 6 and 7 (upgrade, number or text, export). Step 5 (reset) is extra.' },
      { mins: 8, what: 'Quiz, then ship the build.' },
      { mins: 15, what: 'Guess My Number: steps 1 and 2 (screen and secret number).' },
      { mins: 3, what: 'Ask: Tap Tycoon lets you buy an upgrade you cannot pay for. How could the app stop that?' },
    ],
    behind: 'Show the number or text test (step 6) from the teacher computer.',
  },
  {
    day: 6,
    title: 'Apps that decide',
    goal: 'I can build an if block with three parts and test the edges.',
    lessons: ['core-conditionals'],
    plan: [
      { mins: 4, what: 'Warm-up question.' },
      { mins: 27, what: 'Guess My Number: steps 3, 5 and 6 (the if, checking input, play-test). Step 4 (new game) is extra.' },
      { mins: 8, what: 'Quiz, then ship the build.' },
      { mins: 3, what: 'Companies pick the product they will build next. There are three choices.' },
    ],
    behind: 'In step 5, check only for an empty box. Leave the other two checks for fast companies.',
  },
  {
    day: 7,
    title: 'Your product: start',
    goal: 'Our product has a screen, and its first part works.',
    lessons: PRODUCTS,
    plan: [
      { mins: 5, what: 'Pick who the product is for (the target market) on the Pitch Day page.' },
      { mins: 33, what: 'Your product: the steps marked "Class 7".' },
      { mins: 4, what: 'Each partner says what they built today and what is next.' },
    ],
    behind: 'Shorten the media hunt in Soundboard: use two sounds and two pictures.',
  },
  {
    day: 8,
    title: 'Your product: make it work',
    goal: 'A partner can use our product from start to end.',
    lessons: PRODUCTS,
    plan: [
      { mins: 4, what: 'Warm-up question.' },
      { mins: 33, what: 'Your product: the steps marked "Class 8". Walk around and check one company at a time.' },
      { mins: 5, what: 'Swap phones with another company for two minutes. Write down one thing to fix.' },
    ],
    behind: 'Cut features, not testing. One feature that works is better than three that do not.',
  },
  {
    day: 9,
    title: 'Finish and get ready to pitch',
    goal: 'Our product is turned in, and we know what we will say.',
    lessons: [...PRODUCTS, 'launch-day'],
    plan: [
      { mins: 22, what: 'Your product: the last step and the Remix, then the quiz. Ship the build.' },
      { mins: 5, what: 'Launch Day: step 1 (app name and icon).' },
      { mins: 12, what: 'Launch Day: step 5. Fill in the pitch card and practice a 60-second pitch twice.' },
      { mins: 3, what: 'Draw the pitch order. Charge the phones.' },
    ],
    behind: 'Skip the Remix. Turn in the build as it is, because the pitch matters more today.',
  },
  {
    day: 10,
    title: 'Pitch Day',
    goal: 'I can explain what we built, who it is for, and how one part works.',
    lessons: ['launch-day'],
    plan: [
      { mins: 20, what: 'Pitches: 60 seconds for each company. Then open the funding round so students invest play money.' },
      { mins: 8, what: 'Launch Day: steps 6 and 7 (submit and reflect), then the quiz.' },
      { mins: 12, what: 'Skill Check (after the unit). Open it on the Growth tab.' },
      { mins: 2, what: 'Rate the lesson. Say thank you.' },
    ],
    behind: 'Do the pitches as a gallery walk: half the class shows while the other half invests, then swap.',
  },
]

interface Fit {
  /** Class periods this lesson takes in the 10-class unit (used to space out due dates). */
  periods: number
  /** step index → the class it starts */
  starts: Record<number, number>
  /** Steps that are extra in the short unit (0-based). */
  extra?: number[]
  /** The Remix is extra too. */
  remixExtra?: boolean
  /** Steps that say something else because the Remix is extra. */
  reword?: Record<number, { short?: string; body: string }>
}

const EXPORT = 'Choose **Projects → Export selected project (.aia) to my computer**. Then come back here, go to **Ship it**, and upload the `.aia` file. Done early? Try the **Remix**.'

/** How each lesson is cut to fit. Quizzes only ask about steps that are kept. */
export const UNIT_FIT: Record<string, Fit> = {
  'core-hello': {
    periods: 2,
    starts: { 0: 1, 3: 2 },
    remixExtra: true,
    reword: { 5: { short: 'Export your project as an .aia file and upload it in Ship it.', body: EXPORT } },
  },
  'core-events': {
    periods: 1,
    starts: { 0: 3 },
    extra: [3],
    remixExtra: true,
    reword: {
      5: { short: 'Ask your partner to predict each tap, then export your project.', body: 'Your partner says what each tap will do *before* you tap. Then you tap to check. ' + EXPORT },
    },
  },
  'core-variables': {
    periods: 2,
    starts: { 0: 4, 3: 5 },
    extra: [4],
    remixExtra: true,
    reword: { 6: { short: 'Export your project and upload it in Ship it.', body: EXPORT } },
  },
  'core-conditionals': {
    periods: 1,
    starts: { 0: 5, 2: 6 },
    extra: [3],
    remixExtra: true,
    reword: {
      5: {
        body: 'One partner plays while the other counts guesses. Always guess the **middle** of the numbers that are left: 50, then 25 or 75, and so on. Does it help? ' + EXPORT,
      },
    },
  },
  'mini-quiz': { periods: 3, starts: { 0: 7, 3: 8, 6: 9 } },
  'mini-sound': { periods: 3, starts: { 0: 7, 4: 8, 7: 9 } },
  'mini-convert': { periods: 3, starts: { 0: 7, 3: 8, 5: 9 } },
  'launch-day': { periods: 1, starts: { 0: 9, 5: 10 }, extra: [1, 2, 3, 7] },
}

/** Quiz questions of the Skill Check that the 10-class unit teaches. The rest cover lists, loops, procedures and sensors. */
export const UNIT_CHECK = [
  'var-change', 'var-why', 'cond-need', 'predict-guess', 'predict-switch', 'edge-test', 'edge-compare', 'split-first',
  'trace-xy', 'trace-count', 'debug-one', 'debug-label', 'event-what', 'event-start', 'fix-connect', 'fix-error',
]

export const isShort = (settings?: ClassSettings | null) => settings?.unit === 'ten'

/** Is this lesson part of the class's unit? (Side quests never are.) */
export const inUnit = (id: string, settings?: ClassSettings | null) => !isShort(settings) || !!UNIT_FIT[id]

/** Class periods a lesson takes for this class. */
export const periodsFor = (lesson: Lesson, settings?: ClassSettings | null) => (isShort(settings) ? UNIT_FIT[lesson.id]?.periods : undefined) ?? lesson.periods

/** Steps a company has to finish (indexes; the Remix counts as one more step at the end). */
export function requiredSteps(lesson: Lesson, settings?: ClassSettings | null): number[] {
  const all = Array.from({ length: lesson.steps.length + (lesson.remix ? 1 : 0) }, (_, i) => i)
  const fit = isShort(settings) ? UNIT_FIT[lesson.id] : undefined
  if (!fit) return all
  return all.filter((i) => !fit.extra?.includes(i) && !(fit.remixExtra && i === lesson.steps.length))
}

/** The lesson with its class markers and wording for this class. Step numbers never change. */
export function fitLesson(lesson: Lesson, settings?: ClassSettings | null): Lesson {
  const fit = isShort(settings) ? UNIT_FIT[lesson.id] : undefined
  if (!fit) return lesson
  return {
    ...lesson,
    periods: fit.periods,
    steps: lesson.steps.map((s, i) => {
      const { day: _full, ...rest } = s
      return { ...rest, ...(fit.reword?.[i] ?? {}), ...(fit.starts[i] ? { day: fit.starts[i] } : {}) }
    }),
  }
}
