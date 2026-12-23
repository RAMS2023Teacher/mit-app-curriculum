import { createContext, useEffect, useState } from 'react'
import type { Word } from '../lib/words'

/** Vocabulary words that step text (Md) may make tappable. Empty = no links. */
export const WordsContext = createContext<Word[]>([])

export function WordLink({ word, text }: { word: Word; text: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const shut = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return
      setOpen(false)
    }
    // Wait a moment so the tap that opened it does not close it.
    const t = setTimeout(() => document.addEventListener('click', shut), 0)
    document.addEventListener('keydown', shut)
    return () => {
      clearTimeout(t)
      document.removeEventListener('click', shut)
      document.removeEventListener('keydown', shut)
    }
  }, [open])
  const toggle = () => setOpen(!open)
  return (
    <span
      className="word"
      role="button"
      tabIndex={0}
      aria-expanded={open}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        toggle()
      }}
    >
      {text}
      {open && (
        <span className="word-pop" role="status">
          <b>
            {word.icon} {word.term}
          </b>
          <span>{word.def}</span>
        </span>
      )}
    </span>
  )
}
