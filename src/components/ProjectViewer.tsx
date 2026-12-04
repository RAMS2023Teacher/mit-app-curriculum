import { useState } from 'react'
import type { Builder } from '../lib/builder'
import { shareLink } from '../lib/builder'

/**
 * A student's AppQuest project shown inside the review screen.
 * Only share links on the class's own AppQuest site are framed; anything else stays a plain link.
 */
export function ProjectViewer({ link, builder, startOpen = false }: { link: string; builder: Builder; startOpen?: boolean }) {
  const src = shareLink(link, builder)
  const [open, setOpen] = useState(startOpen)
  if (!src) return null
  return (
    <div className="viewer">
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="small gold" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? '▾ Hide the project' : '▶ View the project here'}
        </button>
        <a className="btn small" href={src} target="_blank" rel="noreferrer">
          Open in a new tab ↗
        </a>
      </div>
      {open && (
        <>
          <iframe className="viewer-frame" src={src} title="Student project in AppQuest" loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            See a sign-in page or a blank box? Sign in to AppQuest in another tab, then press View again. Or open it in a new tab.
          </p>
        </>
      )}
    </div>
  )
}
