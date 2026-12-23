import { useState } from 'react'
import { backend } from '../data'
import type { ClassSettings } from '../types'
import { videoOf } from '../lib/video'
import { useAction } from './ui'

/** 🎬 "Watch first" on the Mission stage. Nothing loads from the video site until the student presses play. */
export function VideoCard({ url }: { url?: string }) {
  const [play, setPlay] = useState(false)
  const v = videoOf(url)
  if (!v) return null
  return (
    <div className="card video-card">
      <h3>🎬 Watch first</h3>
      {play ? (
        <iframe className="video-frame" src={v.embed} title="Lesson video" allow="fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button className="video-play" onClick={() => setPlay(true)}>
          <span aria-hidden="true">▶</span> Play the video
        </button>
      )}
      <a className="small" href={v.open} target="_blank" rel="noreferrer">
        Not playing? Open it in {v.site} ↗
      </a>
    </div>
  )
}

/** Teacher: pick the lesson's video. */
export function VideoEditor({ classId, lessonId, settings }: { classId: string; lessonId: string; settings: ClassSettings }) {
  const [url, setUrl] = useState(settings.videos?.[lessonId] ?? '')
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction()
  const v = videoOf(url)
  const bad = !!url.trim() && !v
  return (
    <details className="card more">
      <summary>🎬 Lesson video</summary>
      <p className="small" style={{ marginTop: 8 }}>
        Paste a Google Drive, YouTube or Vimeo link. Students see it at the top of this lesson. If your school blocks YouTube, put the video in Drive and share it with your school.
      </p>
      <input value={url} type="url" placeholder="https://drive.google.com/file/d/…" onChange={(e) => (setUrl(e.target.value), setSaved(false))} aria-label="Lesson video link" />
      {bad && <p className="error small">That is not a Drive, YouTube or Vimeo video link.</p>}
      <div className="row" style={{ marginTop: 8 }}>
        <button
          className="small"
          disabled={busy || bad}
          onClick={async () => {
            const videos = { ...(settings.videos ?? {}) }
            if (v) videos[lessonId] = url.trim()
            else delete videos[lessonId]
            if (await run(() => backend.updateClass(classId, { settings: { ...settings, videos } }))) setSaved(true)
          }}
        >
          Save video
        </button>
        {v && (
          <a className="small" href={v.open} target="_blank" rel="noreferrer">
            Test the link ↗
          </a>
        )}
        {saved && <span className="small muted">Saved ✓</span>}
      </div>
      {error && <p className="error small">{error}</p>}
    </details>
  )
}
