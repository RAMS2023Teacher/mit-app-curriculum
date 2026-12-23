import { Fragment, useContext, type ReactNode } from 'react'
import { splitWords, type Word } from '../lib/words'
import { WordLink, WordsContext } from './Words'

/** Tiny markdown subset: paragraphs, "- " bullets, "1. " lists, **bold**, `code`. */
function inline(text: string, words: Word[], used: Set<string>): ReactNode[] {
  const out: ReactNode[] = []
  // Words are linked in plain text only, never inside **bold** or `code`.
  const plain = (t: string) => splitWords(t, words, used).forEach((p) => out.push(typeof p === 'string' ? p : <WordLink key={`w${k++}`} word={p} text={p.text} />))
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) plain(text.slice(last, m.index))
    const tok = m[0]
    out.push(tok.startsWith('**') ? <strong key={k++}>{tok.slice(2, -2)}</strong> : <code key={k++}>{tok.slice(1, -1)}</code>)
    last = m.index + tok.length
  }
  if (last < text.length) plain(text.slice(last))
  return out
}

export function Md({ text }: { text: string }) {
  const words = useContext(WordsContext)
  // Each word is linked once, the first time it appears.
  const used = new Set<string>()
  const blocks = text.trim().split(/\n\s*\n/)
  return (
    <div className="md">
      {blocks.map((b, i) => {
        const lines = b.split('\n')
        if (lines.every((l) => /^\s*[-*] /.test(l)))
          return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*] /, ''), words, used)}</li>)}</ul>
        if (lines.every((l) => /^\s*\d+\. /.test(l)))
          return <ol key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+\. /, ''), words, used)}</li>)}</ol>
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l, words, used)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}
