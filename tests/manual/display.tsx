// Manual test page for the Display settings panel:
//   npx vite --port 5184 --strictPort   →   http://localhost:5184/tests/manual/display.html
// Add ?fake to pretend the Google translator is there (it answers in upper case with "[pt]" in front).
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '/src/index.css'
import '/src/styles/display.css'
import { DisplayButton } from '/src/components/DisplayPanel'
import { SpeakButton } from '/src/components/Speak'
import { usePrefs } from '/src/lib/display'
import { setTranslator, startTranslation } from '/src/lib/translate'

if (new URLSearchParams(location.search).has('fake')) {
  setTranslator(async (_lang, texts) => {
    await new Promise((r) => setTimeout(r, 200))
    ;(window as unknown as { trCalls: string[][] }).trCalls ??= []
    ;(window as unknown as { trCalls: string[][] }).trCalls.push(texts)
    return texts.map((t) => '[pt] ' + t.toUpperCase())
  })
} else {
  setTranslator(null)
}
startTranslation()

function Page() {
  const p = usePrefs()
  const [n, setN] = useState(3)
  return (
    <>
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-mark">⚡</span> AppVenture
        </a>
        <nav className="nav">
          <a href="#" className="active">
            Dashboard
          </a>
          <a href="#">Tree</a>
          <a href="#">Leaderboard</a>
        </nav>
        <a className="xp-chip" href="#">
          ⭐ 120 <small>XP</small>
        </a>
        <DisplayButton />
        <div className="userchip">
          <span className="name" translate="no">
            Ana S.
          </span>
        </div>
      </header>
      <main className="page narrow stack">
        <h1 className="sky-title">Mission 4: Talk to Me</h1>
        <div className="card">
          <div className="spread">
            <h2>Build a talking app</h2>
            <SpeakButton text="Drag a Button onto the screen. Then open the Blocks tab." />
          </div>
          <p className="mission-text">
            Drag a <strong>Button</strong> onto the screen and set its <code>Text</code> to "Say hi". Then open the <strong>Blocks</strong> tab. You have done {n} of 8 steps.
          </p>
          <p className="muted">This grey note is less important. <a href="#">Read more about buttons</a></p>
          <div className="row">
            <button type="button" onClick={() => setN(n + 1)}>
              Back
            </button>
            <button type="button" className="primary">
              Next step
            </button>
            <button type="button" className="go">
              I did it!
            </button>
            <button type="button" className="gold">
              Hint
            </button>
            <button type="button" className="danger">
              Start over
            </button>
            <span className="chip good">Approved</span>
            <span className="chip warn">Waiting</span>
            <span className="chip bad">Try again</span>
            <span className="chip brand">Core</span>
          </div>
          <div className="blocks">
            <span className="blk event">when Button1.Click</span>
            <span className="blk call">{'  call TextToSpeech1.Speak'}</span>
            <span className="blk set">{'  set Label1.Text to "Hello"'}</span>
          </div>
          <div className="alert good">Nice work! Your teacher approved this build.</div>
          <div className="alert warn">Your quiz is not finished yet.</div>
          <div className="alert bad">Something went wrong. Try again.</div>
          <div className="callout stuck">
            <span className="t">Stuck?</span>
            Check that the block is inside the <code>when Button1.Click</code> block.
          </div>
          <div className="callout new">
            <span className="t">New word</span>
            An <em>event</em> is something that happens, like a tap.
          </div>
          <div className="callout check">
            <span className="t">Check</span>
            Does the phone speak when you tap the button?
          </div>
          <label className="field">
            <span>Paste your app link</span>
            <input placeholder="https://..." defaultValue="" />
          </label>
          <button type="button" className="quiz-opt right">
            <span className="letter">A</span> A block that runs when something happens
          </button>
          <button type="button" className="quiz-opt wrong">
            <span className="letter">B</span> A kind of button
          </button>
        </div>
        <div className="card soft">
          <h3>Soft card</h3>
          <p>
            Settings now: <code translate="no" style={{ overflowWrap: 'anywhere' }}>{JSON.stringify(p)}</code>
          </p>
          <div className="help-box waiting card flat">Your teacher knows you need help. Keep trying while you wait.</div>
          <div className="badge-tile got" style={{ marginTop: 12 }}>
            <div className="badge-icon">🏅</div>
            <div className="badge-name">First app</div>
            <div className="muted small">You built your first app</div>
          </div>
        </div>
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Page />)
