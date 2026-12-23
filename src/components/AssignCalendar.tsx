import { useMemo, useState } from 'react'
import type { DragEvent } from 'react'
import { backend } from '../data'
import type { ClassRoom, Lesson } from '../types'
import { LESSONS_IN_ORDER, TRACK_INFO } from '../curriculum'
import { TREE } from '../curriculum/tree'
import { UNIT_FIT, isShort, periodsFor } from '../curriculum/unit'
import { MONTH_NAMES, SCHOOL_DAYS, addDays, isYmd, monthWeeks, nextClassDay, shortDate, spreadDue, todayYmd, weekdayOf } from '../lib/due'
import { useAction } from './ui'

interface Plan {
  on: boolean
  due: string
}

const NODE = new Map(TREE.map((n) => [n.lessonId, n]))
const DAY_NAMES: [number, string, string][] = [
  [1, 'Mon', 'Monday'],
  [2, 'Tue', 'Tuesday'],
  [3, 'Wed', 'Wednesday'],
  [4, 'Thu', 'Thursday'],
  [5, 'Fri', 'Friday'],
]

interface SpreadPrefs {
  meets: number[]
  noSchool: string[]
}
const prefsKey = (classId: string) => `appventure-plan-${classId}`
function loadPrefs(classId: string): SpreadPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(prefsKey(classId)) ?? '{}') as Partial<SpreadPrefs>
    const meets = Array.isArray(p.meets) ? p.meets.filter((d) => SCHOOL_DAYS.includes(d)) : []
    return { meets: meets.length ? meets : SCHOOL_DAYS, noSchool: Array.isArray(p.noSchool) ? p.noSchool.filter(isYmd).sort() : [] }
  } catch {
    return { meets: SCHOOL_DAYS, noSchool: [] }
  }
}

/** Plan: tick lessons, give them due dates on a school-week calendar. Works with or without Google Classroom. */
export function AssignCalendar({ cls }: { cls: ClassRoom }) {
  const today = todayYmd()
  const saved = cls.assignments ?? {}
  const posted = cls.classroom?.coursework ?? {}
  const { busy, error, run } = useAction()
  const [edits, setEdits] = useState<Record<string, Plan>>({})
  const [month, setMonth] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }))
  const [picked, setPicked] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [problems, setProblems] = useState<string[]>([])

  // Spread tool
  const [spreadOpen, setSpreadOpen] = useState(false)
  const [prefs, setPrefsState] = useState(() => loadPrefs(cls.id))
  const [start, setStart] = useState(() => nextClassDay(today))
  const [daysPer, setDaysPer] = useState(0) // 0 = each lesson's own length
  const [newOff, setNewOff] = useState('')
  const setPrefs = (p: SpreadPrefs) => {
    setPrefsState(p)
    try {
      localStorage.setItem(prefsKey(cls.id), JSON.stringify(p))
    } catch {
      // not saved on this device; still works for now
    }
  }

  const planOf = (id: string): Plan => edits[id] ?? { on: !!saved[id], due: saved[id]?.due ?? '' }
  const isChanged = (id: string, p: Plan) => p.on !== !!saved[id] || (p.on && p.due !== (saved[id]?.due ?? ''))
  const change = (id: string, p: Plan) => {
    setMsg('')
    setEdits((e) => {
      const next = { ...e }
      if (isChanged(id, p)) next[id] = p
      else delete next[id]
      return next
    })
  }
  const changed = Object.keys(edits).filter((id) => isChanged(id, edits[id]))
  const ticked = LESSONS_IN_ORDER.filter((l) => planOf(l.id).on)
  const noDate = ticked.filter((l) => !planOf(l.id).due)

  const preview = useMemo(() => {
    if (!spreadOpen) return null
    return spreadDue(
      ticked.map((l) => ({ id: l.id, periods: periodsFor(l, cls.settings), slot: NODE.get(l.id)?.row, free: !!NODE.get(l.id)?.optional })),
      { start, meets: prefs.meets, noSchool: prefs.noSchool, daysPer: daysPer || undefined },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spreadOpen, start, daysPer, prefs, ticked.map((l) => l.id).join()])
  const previewDates = preview ? Object.values(preview).sort() : []

  const dueOf = (id: string) => (preview ? (preview[id] ?? '') : planOf(id).due)
  const byDay = new Map<string, Lesson[]>()
  // A weekend due date has no column on a Mon to Fri calendar: it sits on the Friday before, with a "Sat" / "Sun" tag.
  const offGrid = (d: string) => !!d && isYmd(d) && !SCHOOL_DAYS.includes(weekdayOf(d))
  const shownOn = (d: string) => (offGrid(d) ? addDays(d, weekdayOf(d) === 6 ? -1 : -2) : d)
  for (const l of ticked) {
    const d = shownOn(dueOf(l.id))
    if (d) byDay.set(d, [...(byDay.get(d) ?? []), l])
  }

  const save = (all: Record<string, Plan>) =>
    run(async () => {
      const assign: { lessonId: string; due: string }[] = []
      const dues: Record<string, string> = {}
      const remove: string[] = []
      for (const [id, p] of Object.entries(all)) {
        if (!isChanged(id, p)) continue
        if (!p.on) remove.push(id)
        else if (posted[id] && backend.classroom) dues[id] = p.due
        else assign.push({ lessonId: id, due: p.due })
      }
      const errs: string[] = []
      if (assign.length) await backend.assign(cls.id, assign)
      for (const id of remove) await backend.unassign(cls.id, id)
      if (Object.keys(dues).length) errs.push(...(await backend.classroom!.setDue(cls.id, dues)).errors)
      setEdits({})
      setProblems(errs)
      const n = assign.length + remove.length + Object.keys(dues).length
      setMsg(n ? `Saved ${n} change${n === 1 ? '' : 's'}.${Object.keys(dues).length ? ' Classroom dates updated too.' : ''}` : 'Nothing to save.')
    })

  const moveTo = (id: string, day: string) => {
    change(id, { on: true, due: day })
    setPicked(null)
    setDragOver(null)
  }
  const onDrop = (e: DragEvent, day: string) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    if (LESSONS_IN_ORDER.some((l) => l.id === id)) moveTo(id, day)
  }
  const dragProps = (id: string) => ({
    draggable: !preview,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData('text/plain', id)
      e.dataTransfer.effectAllowed = 'move'
    },
    onDragEnd: () => setDragOver(null),
  })
  const dropProps = (day: string) =>
    preview
      ? {}
      : {
          onDragOver: (e: DragEvent) => {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move' as const
            if (dragOver !== day) setDragOver(day)
          },
          onDrop: (e: DragEvent) => onDrop(e, day),
        }

  const shift = (n: number) => setMonth(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }))
  const goTo = (day: string) => isYmd(day) && setMonth({ y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)) - 1 })
  const weeks = monthWeeks(month.y, month.m)
  const pickedLesson = picked ? LESSONS_IN_ORDER.find((l) => l.id === picked) : undefined

  const chip = (l: Lesson) => (
    <button
      key={l.id}
      type="button"
      className={`cr-chip${picked === l.id ? ' picked' : ''}${preview ? ' ghost' : ''}${edits[l.id] && !preview ? ' edited' : ''}`}
      style={{ ['--c' as string]: TRACK_INFO[l.track].color }}
      aria-pressed={picked === l.id}
      disabled={!!preview}
      title={l.title}
      onClick={(e) => {
        e.stopPropagation()
        setPicked(picked === l.id ? null : l.id)
      }}
      {...dragProps(l.id)}
    >
      <span aria-hidden="true">{l.icon}</span>
      <span className="cr-chip-t">{l.title}</span>
      {offGrid(dueOf(l.id)) && <span className="cr-chip-wk">{weekdayOf(dueOf(l.id)) === 6 ? 'Sat' : 'Sun'}</span>}
    </button>
  )

  return (
    <div className="cr-plan">
      {msg && <div className="alert good">{msg}</div>}
      {error && <div className="alert bad">{error}</div>}
      {problems.length > 0 && (
        <div className="alert warn">
          Classroom did not take {problems.length} date{problems.length === 1 ? '' : 's'}: {problems.slice(0, 3).join('; ')}
        </div>
      )}

      <div className="cr-plan-grid">
        {/* ---------- lesson list ---------- */}
        <div className="card cr-lessons">
          <div className="spread" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>📚 Lessons</h3>
            <div className="row" style={{ gap: 6 }}>
              <button
                className="small"
                onClick={() => {
                  for (const l of LESSONS_IN_ORDER) if (l.track === 'core' && !planOf(l.id).on) change(l.id, { ...planOf(l.id), on: true })
                }}
              >
                + Core
              </button>
              <button
                className="small"
                onClick={() => {
                  for (const l of LESSONS_IN_ORDER) if (!planOf(l.id).on) change(l.id, { ...planOf(l.id), on: true })
                }}
              >
                + All
              </button>
            </div>
          </div>
          <ul className="cr-lesson-list">
            {LESSONS_IN_ORDER.map((l) => {
              const p = planOf(l.id)
              const node = NODE.get(l.id)
              return (
                <li key={l.id} className={`cr-lesson${p.on ? ' on' : ''}${edits[l.id] ? ' edited' : ''}`} style={{ ['--c' as string]: TRACK_INFO[l.track].color }} {...dragProps(l.id)}>
                  <label className="cr-lesson-name">
                    <input type="checkbox" checked={p.on} onChange={(e) => change(l.id, { ...p, on: e.target.checked })} aria-label={`Assign ${l.title}`} />
                    <span className="cr-lesson-icon" aria-hidden="true">
                      {l.icon}
                    </span>
                    <span>
                      <strong>{l.title}</strong>
                      <span className="cr-lesson-meta">
                        {periodsFor(l, cls.settings)} day{periodsFor(l, cls.settings) === 1 ? '' : 's'}
                        {node?.optional ? ' · extra' : node?.branchId ? ' · choice' : ''}
                        {posted[l.id] ? ' · 🎓 posted' : ''}
                      </span>
                    </span>
                  </label>
                  <span className="cr-lesson-date">
                    <input
                      type="date"
                      value={p.due}
                      onChange={(e) => {
                        change(l.id, { on: true, due: e.target.value })
                        goTo(e.target.value)
                      }}
                      aria-label={`Due date for ${l.title}`}
                    />
                    {p.on && offGrid(p.due) && <span className="chip warn">weekend</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>

        {/* ---------- calendar ---------- */}
        <div className="card cr-cal-card">
          <div className="spread" style={{ marginBottom: 10 }}>
            <div className="row" style={{ gap: 6 }}>
              <button className="small" onClick={() => shift(-1)} aria-label="Month before">
                ◀
              </button>
              <h3 className="cr-month" aria-live="polite">
                {MONTH_NAMES[month.m]} {month.y}
              </h3>
              <button className="small" onClick={() => shift(1)} aria-label="Next month">
                ▶
              </button>
              <button className="small ghost" onClick={() => goTo(today)}>
                Today
              </button>
            </div>
            <button className={`small${spreadOpen ? ' primary' : ' gold'}`} aria-expanded={spreadOpen} onClick={() => (setSpreadOpen(!spreadOpen), setPicked(null), !spreadOpen && goTo(start))}>
              ✨ Spread
            </button>
          </div>

          {spreadOpen && (
            <div className="cr-spread">
              {isShort(cls.settings) && Object.keys(UNIT_FIT).some((id) => !planOf(id).on) && (
                <button className="small go" onClick={() => Object.keys(UNIT_FIT).forEach((id) => !planOf(id).on && change(id, { ...planOf(id), on: true }))}>
                  ☑ Tick the lessons in the 10-class unit
                </button>
              )}
              <div className="cr-spread-row">
                <label>
                  <span>Start</span>
                  <input type="date" value={start} onChange={(e) => (setStart(e.target.value), goTo(e.target.value))} />
                </label>
                <label>
                  <span>Class days per lesson</span>
                  <select value={daysPer} onChange={(e) => setDaysPer(Number(e.target.value))}>
                    <option value={0}>Each lesson's own length</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} day{n === 1 ? '' : 's'} each
                      </option>
                    ))}
                  </select>
                </label>
                <div role="group" aria-label="Class meets on">
                  <span className="cr-flabel">Class meets</span>
                  <div className="cr-days">
                    {DAY_NAMES.map(([d, short, long]) => {
                      const on = prefs.meets.includes(d)
                      return (
                        <button
                          key={d}
                          type="button"
                          className={`small${on ? ' primary' : ''}`}
                          aria-pressed={on}
                          aria-label={long}
                          onClick={() => {
                            const meets = on ? prefs.meets.filter((x) => x !== d) : [...prefs.meets, d].sort()
                            if (meets.length) setPrefs({ ...prefs, meets })
                          }}
                        >
                          {short}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
              <div className="cr-spread-row">
                <label>
                  <span>No school</span>
                  <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                    <input type="date" value={newOff} onChange={(e) => setNewOff(e.target.value)} aria-label="No school date" />
                    <button
                      type="button"
                      className="small"
                      disabled={!isYmd(newOff) || prefs.noSchool.includes(newOff)}
                      onClick={() => (setPrefs({ ...prefs, noSchool: [...prefs.noSchool, newOff].sort() }), setNewOff(''))}
                    >
                      + Add
                    </button>
                  </span>
                </label>
                <div className="cr-off-list">
                  {prefs.noSchool.map((d) => (
                    <span key={d} className="chip">
                      🚫 {shortDate(d, today)}
                      <button type="button" className="cr-x" aria-label={`Remove no school ${shortDate(d, today)}`} onClick={() => setPrefs({ ...prefs, noSchool: prefs.noSchool.filter((x) => x !== d) })}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
              <div className="spread cr-spread-foot">
                <span className="small" aria-live="polite">
                  {!ticked.length ? (
                    <span className="muted">Tick lessons first.</span>
                  ) : previewDates.length ? (
                    <>
                      👀 <strong>Preview:</strong> {ticked.length} lesson{ticked.length === 1 ? '' : 's'}, {shortDate(previewDates[0], today)} to{' '}
                      {shortDate(previewDates[previewDates.length - 1], today)}
                    </>
                  ) : (
                    <span className="muted">Pick a start date.</span>
                  )}
                </span>
                <span className="row" style={{ gap: 8 }}>
                  <button className="small ghost" onClick={() => setSpreadOpen(false)}>
                    Cancel
                  </button>
                  <button
                    className="small go"
                    disabled={busy || !previewDates.length}
                    onClick={() => {
                      const all = { ...edits }
                      for (const [id, due] of Object.entries(preview ?? {})) all[id] = { on: true, due }
                      setSpreadOpen(false)
                      void save(all)
                    }}
                  >
                    ✔ Apply
                  </button>
                </span>
              </div>
              {preview && ticked.length > 0 && (
                <ol className="cr-preview-list" aria-label="Preview of due dates">
                  {ticked.map((l) => (
                    <li key={l.id}>
                      <span aria-hidden="true">{l.icon}</span> {l.title} <strong>{shortDate(preview[l.id] ?? '', today)}</strong>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {!preview && (
            <div className={`cr-tray${dragOver === '' ? ' over' : ''}`} {...dropProps('')}>
              <span className="cr-tray-label">No date</span>
              {noDate.length ? noDate.map(chip) : <span className="muted small">Drag a lesson to a day</span>}
            </div>
          )}

          {pickedLesson && (
            <div className="cr-pick-bar" role="status">
              <span>
                {pickedLesson.icon} <strong>{pickedLesson.title}</strong>: now press a day
              </span>
              <span className="row" style={{ gap: 6 }}>
                {planOf(pickedLesson.id).due && (
                  <button className="small" onClick={() => moveTo(pickedLesson.id, '')}>
                    No date
                  </button>
                )}
                <button className="small ghost" onClick={() => setPicked(null)}>
                  Cancel
                </button>
              </span>
            </div>
          )}

          <div className="cr-cal-scroll">
            <div className="cr-cal" role="grid" aria-label={`${MONTH_NAMES[month.m]} ${month.y}`}>
              <div className="cr-cal-head" role="row">
                {DAY_NAMES.map(([d, short]) => (
                  <div key={d} role="columnheader">
                    {short}
                  </div>
                ))}
              </div>
              {weeks.map((week) => (
                <div className="cr-week" role="row" key={week[0].day}>
                  {week.map((c) => {
                    const off = prefs.noSchool.includes(c.day)
                    const here = byDay.get(c.day) ?? []
                    return (
                      <div
                        key={c.day}
                        role="gridcell"
                        className={`cr-day${c.inMonth ? '' : ' out'}${c.day === today ? ' today' : ''}${off ? ' off' : ''}${dragOver === c.day ? ' over' : ''}${picked ? ' target' : ''}`}
                        onClick={picked ? () => moveTo(picked, c.day) : undefined}
                        {...dropProps(c.day)}
                      >
                        {picked ? (
                          <button type="button" className="cr-day-n" aria-label={`Move ${pickedLesson?.title ?? 'lesson'} to ${shortDate(c.day, today)}`}>
                            {c.n}
                          </button>
                        ) : (
                          <span className="cr-day-n" aria-label={shortDate(c.day, today)}>
                            {c.n}
                          </span>
                        )}
                        {off && <span className="cr-off">No school</span>}
                        {here.map(chip)}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {changed.length > 0 && !spreadOpen && (
        <div className="cr-savebar" role="region" aria-label="Unsaved changes">
          <strong>
            ✏️ {changed.length} change{changed.length === 1 ? '' : 's'} not saved
          </strong>
          <span className="row" style={{ gap: 8 }}>
            <button className="small ghost" disabled={busy} onClick={() => setEdits({})}>
              Undo
            </button>
            <button className="go" disabled={busy} onClick={() => void save(edits)}>
              💾 Save
            </button>
          </span>
        </div>
      )}
    </div>
  )
}
