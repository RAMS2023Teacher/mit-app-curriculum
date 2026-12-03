// Manual check page: npx vite --port 5183 --strictPort, then open /tests/manual/hq.html
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../../src/index.css'
import type { Approval, Company, LogoSpec } from '../../src/types'
import type { CompanyProgress } from '../../src/lib/progress'
import { computeProgress } from '../../src/lib/progress'
import { getLesson } from '../../src/curriculum'
import { HqTower } from '../../src/components/HqTower'
import { Skyline } from '../../src/components/Skyline'

const CORE_A = ['core-hello', 'core-events', 'core-variables', 'core-conditionals']
const CORE_B = ['core-loops', 'core-lists', 'core-procedures']
const PATH = {
  games: ['games-sprites', 'games-motion', 'games-state', 'games-capstone'],
  media: ['media-camera', 'media-paint', 'media-sound', 'media-capstone'],
  tools: ['tools-forms', 'tools-tinydb', 'tools-sensors', 'tools-capstone'],
}

interface Demo {
  id: string
  name: string
  note: string
  logo: LogoSpec
  market?: string
  choices: Record<string, string>
  done: string[]
}

const DEMOS: Demo[] = [
  {
    id: 'new',
    name: 'Fresh Start Co',
    note: '0%: brand new',
    logo: { shape: 'circle', bg: '#3a5bff', fg: '#ffffff', ring: '#ffb400', icon: '🚀', initials: '', pattern: 'none' },
    choices: {},
    done: [],
  },
  {
    id: 'pets',
    name: 'Paw Patrol Apps',
    note: 'about 30%: side quest done, first product next',
    logo: { shape: 'shield', bg: '#8b45d6', fg: '#ffffff', ring: '#ffd34d', icon: '🐾', initials: 'PPA', pattern: 'dots' },
    market: 'pets',
    choices: { mini: 'mini-sound' },
    done: [...CORE_A, 'side-design'],
  },
  {
    id: 'games',
    name: 'Pixel Pirates',
    note: 'about 60%: Game Studio, both side quests',
    logo: { shape: 'hex', bg: '#e2394b', fg: '#ffffff', ring: '#1b2350', icon: '🏴‍☠️', initials: '', pattern: 'stripes' },
    market: 'gamers',
    choices: { mini: 'mini-quiz', path: 'games-sprites' },
    done: [...CORE_A, 'side-design', 'side-debug', 'mini-quiz', ...CORE_B, 'games-sprites'],
  },
  {
    id: 'media',
    name: 'Studio Supernova Productions',
    note: 'about 90%: Media House, penthouse next',
    logo: { shape: 'star', bg: '#ee5aa6', fg: '#ffffff', ring: '#ffc928', icon: '🎬', initials: '', pattern: 'none' },
    market: 'creators',
    choices: { mini: 'mini-sound', path: 'media-camera' },
    done: [...CORE_A, 'side-debug', 'mini-sound', ...CORE_B, ...PATH.media],
  },
  {
    id: 'tools',
    name: 'Handy Hive',
    note: '100%: Tool Works, everything finished',
    logo: { shape: 'diamond', bg: '#11a391', fg: '#ffffff', ring: '#ffc928', icon: '🐝', initials: '', pattern: 'split' },
    market: 'shops',
    choices: { mini: 'mini-convert', path: 'tools-forms' },
    done: [...CORE_A, 'side-design', 'side-debug', 'mini-convert', ...CORE_B, ...PATH.tools, 'launch-day', 'solo-build'],
  },
]

const PEOPLE: [string, string][] = [
  ['u1', 'Ada'],
  ['u2', 'Grace'],
]

function build(d: Demo): { company: Company; progress: CompanyProgress } {
  const company = {
    id: d.id,
    classId: 'demo',
    name: d.name,
    tagline: '',
    logo: d.logo,
    memberIds: PEOPLE.map((p) => p[0]),
    memberNames: Object.fromEntries(PEOPLE),
    inviteCode: 'ABCDE',
    choices: d.choices,
    quizzes: {},
    createdAt: 0,
    market: d.market,
  } as Company
  const approvals: Approval[] = []
  d.done.forEach((lessonId, i) => {
    const lesson = getLesson(lessonId)
    const total = lesson?.quiz.length ?? 4
    company.quizzes[lessonId] = {}
    for (const [uid, name] of PEOPLE) company.quizzes[lessonId][uid] = { score: total, total, by: uid, byName: name, at: i }
    if (lesson?.individual) for (const [uid] of PEOPLE) approvals.push({ id: `${d.id}__${lessonId}__${uid}`, companyId: d.id, lessonId, uid, bonus: false, at: i })
    else approvals.push({ id: `${d.id}__${lessonId}`, companyId: d.id, lessonId, bonus: false, at: i })
  })
  return { company, progress: computeProgress(company, [], approvals) }
}

const built = DEMOS.map(build)
// The skyline shows the five demo companies twice over, to prove it scrolls inside itself.
const street = [...built, ...built.map((b, i) => ({ company: { ...b.company, id: `${b.company.id}-2`, name: `${b.company.name} II` }, progress: b.progress, i }))]
const progressMap = new Map(street.map((b) => [b.company.id, b.progress]))

function Page() {
  const [picked, setPicked] = useState('games')
  return (
    <main style={{ maxWidth: 1240, margin: '0 auto', padding: 16 }}>
      <h1 style={{ fontFamily: 'var(--display)', margin: '0 0 12px' }}>Headquarters: manual check</h1>
      <h2 style={{ fontFamily: 'var(--display)' }}>Class skyline (click a building; picked: {picked})</h2>
      <Skyline companies={street.map((b) => b.company)} progress={progressMap} highlightId={picked} onSelect={setPicked} />
      <h2 style={{ fontFamily: 'var(--display)' }}>Full size</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, justifyContent: 'center', alignItems: 'flex-start' }}>
        {built.map((b, i) => (
          <section key={b.company.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
            <strong>
              {b.company.name} ({DEMOS[i].note})
            </strong>
            <HqTower company={b.company} progress={b.progress} showLine />
          </section>
        ))}
      </div>
      <h2 style={{ fontFamily: 'var(--display)' }}>Small size, on its own</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, background: '#fff', padding: 12, borderRadius: 18, border: '3px solid var(--outline)' }}>
        {built.map((b) => (
          <HqTower key={b.company.id} company={b.company} progress={b.progress} size="small" />
        ))}
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Page />)
