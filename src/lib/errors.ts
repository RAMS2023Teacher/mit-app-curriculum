// Remembers the page's last few errors, so a problem report can say what went wrong.
const last: string[] = []
const note = (msg: unknown) => {
  const s = String((msg as Error)?.message ?? msg).slice(0, 160)
  if (s && last[last.length - 1] !== s) last.push(s)
  if (last.length > 3) last.shift()
}
window.addEventListener('error', (e) => note(e.message))
window.addEventListener('unhandledrejection', (e) => note(e.reason))

export const lastErrors = () => [...last]
