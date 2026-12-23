import { useState } from 'react'
import type { QuizQuestion } from '../types'
import { SpeakButton } from './Speak'

/** One question that is never graded or saved: warm-ups and "use it somewhere else". */
export function QuickQuestion({ title, note, q, onAnswer }: { title: string; note: string; q: QuizQuestion; onAnswer?: () => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const done = picked !== null
  return (
    <div className="card quick-q">
      <div className="spread" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <h3>{title}</h3>
        <SpeakButton text={`${q.q} ${q.options.join('. ')}`} />
      </div>
      <p style={{ fontWeight: 800, marginBottom: 10 }}>{q.q}</p>
      {q.options.map((o, i) => (
        <button
          key={i}
          className={`quiz-opt ${done ? (i === q.answer ? 'right' : i === picked ? 'wrong' : '') : ''}`}
          disabled={done && i !== q.answer && i !== picked}
          onClick={() => {
            if (done) return
            setPicked(i)
            onAnswer?.()
          }}
        >
          <span className="letter">{done && i === q.answer ? '✔' : 'ABCD'[i]}</span>
          {o}
        </button>
      ))}
      {done ? (
        <div className={`alert ${picked === q.answer ? 'good' : ''}`} style={{ margin: '10px 0 0' }} role="status">
          {picked === q.answer ? '🎉 Yes! ' : '💡 '}
          {q.explain}
        </div>
      ) : (
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          {note}
        </p>
      )}
    </div>
  )
}
