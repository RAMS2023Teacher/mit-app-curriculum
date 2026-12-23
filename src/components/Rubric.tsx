import type { Rubric } from '../types'

export const RUBRIC_ROWS: { key: keyof Rubric; name: string; help: string }[] = [
  { key: 'works', name: 'It works', help: 'The app does what the lesson asked, without errors.' },
  { key: 'idea', name: 'It uses the big idea', help: 'The new blocks are used correctly and for a reason.' },
  { key: 'own', name: 'We made it our own', help: 'The Remix, design or topic shows their own choices.' },
]
export const RUBRIC_LEVELS = ['Just starting', 'Getting there', 'Got it', 'Beyond']

export function RubricView({ rubric }: { rubric: Rubric }) {
  return (
    <div className="rubric-view">
      {RUBRIC_ROWS.filter((r) => rubric[r.key]).map((r) => (
        <div key={r.key} className="spread">
          <span>{r.name}</span>
          <span className={`chip ${rubric[r.key]! >= 3 ? 'good' : 'warn'}`}>{RUBRIC_LEVELS[rubric[r.key]! - 1]}</span>
        </div>
      ))}
    </div>
  )
}

export function RubricEditor({ value, onChange }: { value: Rubric; onChange: (r: Rubric) => void }) {
  return (
    <div className="rubric-edit">
      {RUBRIC_ROWS.map((r) => (
        <div key={r.key} role="radiogroup" aria-label={r.name} title={r.help}>
          <b className="small">{r.name}</b>
          <div className="row" style={{ gap: 4 }}>
            {RUBRIC_LEVELS.map((name, i) => {
              const on = value[r.key] === i + 1
              return (
                <button type="button" key={name} role="radio" aria-checked={on} className={`small ${on ? 'primary' : ''}`} onClick={() => onChange({ ...value, [r.key]: on ? undefined : i + 1 })}>
                  {i + 1} · {name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
