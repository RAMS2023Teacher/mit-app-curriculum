// Lesson videos: turns a pasted link into something that can play inside the page.
export interface Video {
  site: 'Google Drive' | 'YouTube' | 'Vimeo'
  embed: string
  open: string
}

/** Understands Google Drive, YouTube and Vimeo links. Anything else gives null. */
export function videoOf(url: string | undefined): Video | null {
  let u: URL
  try {
    u = new URL((url ?? '').trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.replace(/^www\.|^m\./, '')
  if (host === 'drive.google.com') {
    const id = /\/file\/d\/([\w-]{10,})/.exec(u.pathname)?.[1] ?? u.searchParams.get('id')
    return id && /^[\w-]{10,}$/.test(id) ? { site: 'Google Drive', embed: `https://drive.google.com/file/d/${id}/preview`, open: `https://drive.google.com/file/d/${id}/view` } : null
  }
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    const id = host === 'youtu.be' ? u.pathname.slice(1) : (u.searchParams.get('v') ?? /\/(?:shorts|embed|live)\/([\w-]+)/.exec(u.pathname)?.[1])
    return id && /^[\w-]{11}$/.test(id) ? { site: 'YouTube', embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, open: `https://www.youtube.com/watch?v=${id}` } : null
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = /(\d{6,})/.exec(u.pathname)?.[1]
    return id ? { site: 'Vimeo', embed: `https://player.vimeo.com/video/${id}`, open: `https://vimeo.com/${id}` } : null
  }
  return null
}
