import { builderFor, shareLink } from '../lib/builder'
import { ProjectViewer } from '../components/ProjectViewer'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { backend } from '../data'
import type { CapstonePlan, ClassSettings, Company, Rubric, Submission } from '../types'
import { RubricEditor } from '../components/Rubric'
import { withXp } from '../lib/xp'
import { getLesson } from '../curriculum'
import { AiaReportView } from '../components/AiaReportView'
import { CompanyName, timeAgo, useAction } from '../components/ui'

export function ReviewQueue({ classId, submissions, companies, settings }: { classId: string; submissions: Submission[]; companies: Company[]; settings?: ClassSettings }) {
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')
  // Oldest first, so nobody waits longest twice.
  const list = submissions.filter((s) => filter === 'all' || s.status === 'pending').sort((a, b) => (filter === 'all' ? b.submittedAt - a.submittedAt : a.submittedAt - b.submittedAt))
  const [single, setSingle] = useState(false)
  const [skipped, setSkipped] = useState<string[]>([])
  // Skipped builds come back after the others.
  const queue = [...list.filter((s) => !skipped.includes(s.id)), ...list.filter((s) => skipped.includes(s.id))]
  const shown = single ? queue.slice(0, 1) : list
  const plans = companies.flatMap((c) => Object.entries(c.plans ?? {}).filter(([, p]) => !p.approved).map(([lessonId, plan]) => ({ c, lessonId, plan })))
  return (
    <div>
      {plans.length > 0 && (
        <div className="stack" style={{ marginBottom: 24 }}>
          <h2>📝 Capstone plans to approve</h2>
          {plans.map(({ c, lessonId, plan }) => (
            <PlanCard key={c.id + lessonId} classId={classId} company={c} lessonId={lessonId} plan={plan} />
          ))}
        </div>
      )}
      <div className="spread" style={{ marginBottom: 12 }}>
        <div className="row">
          <button className={`small ${filter === 'pending' ? 'primary' : ''}`} onClick={() => setFilter('pending')}>
            Waiting ({submissions.filter((s) => s.status === 'pending').length})
          </button>
          <button className={`small ${filter === 'all' ? 'primary' : ''}`} onClick={() => setFilter('all')}>
            All submissions
          </button>
          {list.length > 1 && (
            <button className="small" aria-pressed={single} onClick={() => setSingle(!single)}>
              {single ? 'Show the whole list' : 'One at a time'}
            </button>
          )}
          {single && queue.length > 1 && (
            <button className="small" onClick={() => setSkipped([...skipped.filter((x) => x !== queue[0].id), queue[0].id])}>
              Skip for now ▶
            </button>
          )}
        </div>
        <span className="small muted">Approving a build awards its XP. Returning it asks for changes.</span>
      </div>
      {list.length === 0 && <div className="card flat center muted">🎉 Nothing waiting for review.</div>}
      <div className="stack">
        {shown.map((s) => (
          <ReviewCard key={s.id} classId={classId} sub={s} company={companies.find((c) => c.id === s.companyId)} settings={settings} />
        ))}
      </div>
    </div>
  )
}

/** Comments used again and again. One tap adds them; edit them before sending. */
const QUICK: { ok: boolean; label: string; text: string }[] = [
  { ok: true, label: 'Works well', text: 'Your app works well. I tested every button.' },
  { ok: true, label: 'Own idea', text: 'I like how you made this your own.' },
  { ok: true, label: 'Next: bonus', text: 'Try the bonus quest next.' },
  { ok: false, label: 'Missing part', text: 'One part is missing. Look at the ❌ items, fix them, and send it again.' },
  { ok: false, label: 'Wrong file', text: 'This looks like a different project. Export this lesson\'s project and send it again.' },
  { ok: false, label: 'Error', text: 'I got an error when I tapped a button. Test every button on your phone, then send it again.' },
]

function ReviewCard({ classId, sub, company, settings }: { classId: string; sub: Submission; company?: Company; settings?: ClassSettings }) {
  const raw = getLesson(sub.lessonId)
  const lesson = raw ? withXp(raw, settings) : undefined
  const builder = builderFor(settings)
  const [feedback, setFeedback] = useState(sub.feedback)
  const [bonus, setBonus] = useState(sub.bonusApproved || sub.claimsBonus)
  const [rubric, setRubric] = useState<Rubric>(sub.rubric ?? {})
  const { busy, error, run } = useAction()
  const review = (status: 'approved' | 'returned') =>
    run(() => backend.review(classId, sub.id, { status, feedback: feedback.trim(), bonusApproved: status === 'approved' && bonus, rubric }))
  return (
    <div className="card">
      <div className="spread" style={{ marginBottom: 10 }}>
        {company ? <CompanyName company={company} size={40} sub={`by ${sub.submittedByName} · ${timeAgo(sub.submittedAt)}`} /> : <strong>{sub.companyName}</strong>}
        <div className="row">
          <Link to={`/class/${classId}/lesson/${sub.lessonId}`} className="chip brand" style={{ textDecoration: 'none' }}>
            {lesson?.icon} {lesson?.title}
          </Link>
          {lesson?.individual && <span className="chip">🧗 Solo: {sub.submittedByName}</span>}
          <span className={`chip ${sub.status === 'approved' ? 'good' : sub.status === 'returned' ? 'bad' : 'warn'}`}>{sub.status}</span>
        </div>
      </div>
      <div className="grid cols-2">
        <div>
          {sub.aia ? <AiaReportView report={sub.aia} /> : <p className="muted small">No .aia file uploaded.</p>}
          {sub.link && !shareLink(sub.link, builder) && /^https?:\/\//i.test(sub.link.trim()) && (
            <p className="small">
              🔗 <a href={sub.link.trim()} target="_blank" rel="noreferrer">{sub.link}</a>
            </p>
          )}
          <ProjectViewer link={sub.link} builder={builder} />
          {sub.contributions && (
            <div className="small" style={{ margin: '8px 0' }}>
              <strong>🤝 Who did what</strong>
              {Object.entries(sub.contributions).map(([uid, text]) => (
                <div key={uid}>
                  <strong>{company?.memberNames[uid] ?? 'Member'}:</strong> {text}
                </div>
              ))}
            </div>
          )}
          {sub.notes && (
            <p className="small">
              <strong>Student notes:</strong> {sub.notes}
            </p>
          )}
          {sub.claimsBonus && lesson && (
            <p className="small">
              ⭐ <strong>Claims the bonus challenge</strong> ({lesson.challenge.title}, +{lesson.xp.bonus} XP)
            </p>
          )}
        </div>
        <div>
          <RubricEditor value={rubric} onChange={setRubric} />
          <div className="row" style={{ gap: 4, margin: '10px 0 6px' }} role="group" aria-label="Quick comments">
            {QUICK.map((q) => (
              <button key={q.label} type="button" className="small ghost" title={q.text} onClick={() => setFeedback((f) => (f.includes(q.text) ? f : `${f.trim()} ${q.text}`.trim()))}>
                {q.ok ? '👍' : '🔧'} {q.label}
              </button>
            ))}
          </div>
          <label className="field">
            <span>Feedback for the company</span>
            <textarea rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="What worked well? What should they fix?" />
          </label>
          {lesson && (
            <label className="row small" style={{ marginBottom: 10, gap: 6 }}>
              <input type="checkbox" checked={bonus} onChange={(e) => setBonus(e.target.checked)} style={{ width: 'auto' }} />
              Award bonus challenge XP (+{lesson.xp.bonus})
            </label>
          )}
          <div className="row">
            <button className="good" disabled={busy} onClick={() => review('approved')}>
              ✓ Approve (+{(lesson?.xp.build ?? 0) + (bonus ? (lesson?.xp.bonus ?? 0) : 0)} XP)
            </button>
            <button className="danger" disabled={busy || !feedback.trim()} onClick={() => review('returned')} title={feedback.trim() ? '' : 'Write feedback first'}>
              ↩ Return for changes
            </button>
          </div>
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    </div>
  )
}

function PlanCard({ classId, company, lessonId, plan }: { classId: string; company: Company; lessonId: string; plan: CapstonePlan }) {
  const [feedback, setFeedback] = useState(plan.feedback)
  const { busy, error, run } = useAction()
  const lesson = getLesson(lessonId)
  const save = (approved: boolean) => run(() => backend.savePlan(classId, company.id, lessonId, { ...plan, approved, feedback: feedback.trim() }))
  return (
    <div className="card">
      <div className="spread" style={{ marginBottom: 8 }}>
        <CompanyName company={company} size={36} sub={`${lesson?.title} · updated ${timeAgo(plan.updatedAt)}`} />
      </div>
      <div className="grid cols-2">
        <div className="small">
          <p style={{ margin: '0 0 6px' }}>
            <strong>Idea:</strong> {plan.idea}
          </p>
          <p style={{ margin: '0 0 6px' }}>
            <strong>Pitch:</strong> {plan.pitch || '—'}
          </p>
          <strong>MUST</strong>
          <ul style={{ margin: '2px 0 6px', paddingLeft: '1.2em' }}>
            {plan.must.filter(Boolean).map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          {plan.nice.some(Boolean) && (
            <>
              <strong>NICE</strong>
              <ul style={{ margin: '2px 0 6px', paddingLeft: '1.2em' }}>
                {plan.nice.filter(Boolean).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </>
          )}
          <strong>Roles</strong>
          {Object.entries(plan.roles).map(([uid, r]) => (
            <div key={uid}>
              {company.memberNames[uid] ?? 'Member'}: {r || '—'}
            </div>
          ))}
        </div>
        <div>
          <label className="field">
            <span>Feedback (scope, ideas)</span>
            <textarea rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Is it doable in the time? What should they cut or add?" />
          </label>
          <div className="row">
            <button className="good" disabled={busy} onClick={() => save(true)}>
              ✓ Approve plan
            </button>
            <button disabled={busy || !feedback.trim()} onClick={() => save(false)}>
              Send feedback only
            </button>
          </div>
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    </div>
  )
}
