import { useEffect, useId, useRef, useState } from 'react'
import { DEFAULT_PREFS, DISPLAY_EVENT, loadFont, resetPrefs, setPrefs, usePrefs } from '../lib/display'
import type { DisplayPrefs } from '../lib/display'
import { setSound, soundOn } from '../lib/fx'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'
import { translationAvailable } from '../lib/translate'

const SAMPLE = 'Tap the big green button to test your app. Did it work the way you planned?'

interface Option<T extends string> {
  value: T
  label: React.ReactNode
  /** Extra class on the pill (for showing a font in its own font). */
  cls?: string
  /** Do not translate this label (language names). */
  keep?: boolean
}

/** A row of pick-one buttons. Real radio buttons underneath, so Tab and the arrow keys work. */
function Choice<T extends string>({ legend, value, options, onPick, note }: { legend: string; value: T; options: Option<T>[]; onPick: (v: T) => void; note?: React.ReactNode }) {
  const name = useId()
  return (
    <fieldset className="dp-group">
      <legend className="dp-legend">{legend}</legend>
      <div className="dp-choices">
        {options.map((o) => (
          <label key={o.value} className="dp-choice">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onPick(o.value)} />
            <span className={'dp-pill' + (o.cls ? ' ' + o.cls : '')} translate={o.keep ? 'no' : undefined}>
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {note}
    </fieldset>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="dp-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

function useSound(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(soundOn)
  useEffect(() => {
    const f = () => setOn(soundOn())
    window.addEventListener('appventure-sound', f)
    return () => window.removeEventListener('appventure-sound', f)
  }, [])
  return [on, setSound]
}

/** Redraw when translation becomes available (the Google version answers a moment after the page opens). */
function useCanTranslate() {
  const [can, setCan] = useState(translationAvailable)
  useEffect(() => {
    const f = () => setCan(translationAvailable())
    window.addEventListener(DISPLAY_EVENT, f)
    f()
    return () => window.removeEventListener(DISPLAY_EVENT, f)
  }, [])
  return can
}

const size = (em: number, word: string) => (
  <>
    <span className="dp-a" style={{ fontSize: `${em}em` }} aria-hidden="true">
      A
    </span>
    {word}
  </>
)
const swatch = (cls: string, word: string) => (
  <>
    <span className={`dp-swatch ${cls}`} aria-hidden="true" />
    {word}
  </>
)

const LANGS: Option<DisplayPrefs['lang']>[] = [
  { value: 'en', label: 'English', keep: true },
  { value: 'pt', label: 'Português (Brasil)', keep: true },
]
const FONTS: Option<DisplayPrefs['font']>[] = [
  { value: 'standard', label: 'Normal', cls: 'dp-font-standard' },
  { value: 'lexend', label: 'Lexend', cls: 'dp-font-lexend' },
  { value: 'atkinson', label: 'Atkinson', cls: 'dp-font-atkinson' },
  { value: 'plain', label: 'Plain', cls: 'dp-font-plain' },
]
const SIZES: Option<DisplayPrefs['size']>[] = [
  { value: 's', label: size(0.85, 'Smaller') },
  { value: 'm', label: size(1, 'Normal') },
  { value: 'l', label: size(1.25, 'Bigger') },
  { value: 'xl', label: size(1.5, 'Biggest') },
]
const LINES: Option<DisplayPrefs['spacing']>[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'wide', label: 'More space between lines' },
]
const LETTERS: Option<DisplayPrefs['letters']>[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'wide', label: 'More space between letters' },
]
const THEMES: Option<DisplayPrefs['theme']>[] = [
  { value: 'auto', label: swatch('auto', 'Same as my device') },
  { value: 'light', label: swatch('light', 'Light') },
  { value: 'dark', label: swatch('dark', 'Dark') },
  { value: 'cream', label: swatch('cream', 'Cream') },
  { value: 'blue', label: swatch('blue', 'Soft blue') },
]
const SPEEDS: Option<DisplayPrefs['readSpeed']>[] = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
]

function Panel({ onClose }: { onClose: () => void }) {
  const p = usePrefs()
  const [sound, setSoundOn] = useSound()
  const canTranslate = useCanTranslate()
  const ref = useRef<HTMLDialogElement>(null)
  const title = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    // The font buttons are drawn in their own fonts.
    loadFont('lexend')
    loadFont('atkinson')
    if (!d.open) {
      if (typeof d.showModal === 'function') d.showModal()
      else d.setAttribute('open', '')
    }
    return () => stopSpeaking()
  }, [])

  const reset = () => {
    resetPrefs()
    setSound(true)
    stopSpeaking()
  }
  const isDefault = sound && (Object.keys(DEFAULT_PREFS) as (keyof DisplayPrefs)[]).every((k) => p[k] === DEFAULT_PREFS[k])

  return (
    <dialog
      ref={ref}
      className="dp-dialog"
      aria-labelledby={title}
      // Esc, or the browser closing it for any other reason.
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // A click on the dark area around the box lands on the dialog itself.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="dp-head">
        <h2 id={title}>Display settings</h2>
        <button type="button" className="small" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="dp-body">
        <p className="dp-note" style={{ margin: '0 0 14px' }}>
          Make the app easier for you to read. Your choices are saved on this device.
        </p>

        <Choice
          legend="Language"
          value={p.lang}
          options={LANGS}
          onPick={(lang) => setPrefs({ lang })}
          note={!canTranslate && <p className="dp-note">Translation works in your class's Google version.</p>}
        />

        <div className="dp-sample" aria-live="off">
          <span className="dp-sample-label">This is how your text looks</span>
          <p className="mission-text">{SAMPLE}</p>
        </div>

        <Choice legend="Font" value={p.font} options={FONTS} onPick={(font) => setPrefs({ font })} />
        <Choice legend="Text size" value={p.size} options={SIZES} onPick={(size) => setPrefs({ size })} />
        <Choice legend="Line spacing" value={p.spacing} options={LINES} onPick={(spacing) => setPrefs({ spacing })} />
        <Choice legend="Letter spacing" value={p.letters} options={LETTERS} onPick={(letters) => setPrefs({ letters })} />
        <Choice legend="Colours" value={p.theme} options={THEMES} onPick={(theme) => setPrefs({ theme })} />

        <div className="dp-checks">
          <Check label="Stronger contrast" checked={p.contrast} onChange={(contrast) => setPrefs({ contrast })} />
          <Check label="Less movement" checked={p.lessMotion} onChange={(lessMotion) => setPrefs({ lessMotion })} />
          <Check label="Sounds" checked={sound} onChange={setSoundOn} />
        </div>

        {canSpeak() ? (
          <>
            <Choice
              legend="Read aloud speed"
              value={p.readSpeed}
              options={SPEEDS}
              onPick={(readSpeed) => setPrefs({ readSpeed })}
              note={
                <div className="dp-row">
                  <button type="button" className="small" onClick={() => speak(SAMPLE)}>
                    🔊 Test read aloud
                  </button>
                </div>
              }
            />
            <div className="dp-checks">
              <Check label="Read each step aloud automatically" checked={p.autoRead} onChange={(autoRead) => setPrefs({ autoRead })} />
            </div>
          </>
        ) : (
          <p className="dp-note" style={{ marginBottom: 14 }}>
            This device cannot read aloud.
          </p>
        )}
      </div>

      <div className="dp-foot">
        <button type="button" className="small" onClick={reset} disabled={isDefault}>
          ↺ Back to normal
        </button>
        <button type="button" className="small primary" onClick={onClose}>
          Done
        </button>
      </div>
    </dialog>
  )
}

/** The "Aa" button for the top bar. Opens the display settings. */
export function DisplayButton() {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    // Back to where the student was.
    requestAnimationFrame(() => btn.current?.focus())
  }
  return (
    <>
      <button ref={btn} type="button" className="small ghost dp-open" aria-label="Display settings" title="Display settings" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span aria-hidden="true" translate="no">
          Aa
        </span>
      </button>
      {open && <Panel onClose={close} />}
    </>
  )
}
