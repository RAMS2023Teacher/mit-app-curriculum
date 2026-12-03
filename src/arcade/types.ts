/** The contract every arcade game follows. A game is one self-contained file with no assets. */

export type Sfx = 'pickup' | 'hit' | 'boost' | 'lap' | 'shield' | 'end'

export interface GameOptions {
  /** The player's App Buddy, already drawn, to use as the player sprite (draw it with ctx.drawImage). */
  buddy: CanvasImageSource
  /** Race length in seconds (already includes Overtime). */
  seconds: number
  /** Power-up levels the player owns: turbo, shield, magnet, rocket, grip (0 to 3). */
  powerups: Record<string, number>
  /** True when the player asked for less motion: no screen shake, flashing or parallax. */
  lessMotion: boolean
  /** Play a sound (already respects the sound setting). */
  sfx: (name: Sfx) => void
}

export interface GameResult {
  /** Final score. Must never exceed seconds × the game's maxPerSecond. */
  score: number
  /** Extra numbers for the result card, e.g. { distance, pickups, smashed, laps }. */
  stats: Record<string, number>
}

export interface ArcadeGame {
  id: string
  name: string
  icon: string
  /** One sentence on how to play, shown before the race. */
  how: string
  /** Keys shown as hints, e.g. ["↑ ↓ change lane", "Space dash"]. */
  controls: string[]
  /**
   * Start a race on this canvas (logical size 960×540; the page scales it with CSS).
   * `done` resolves when the clock ends. `stop()` ends it early and removes every listener.
   * The game draws its own touch buttons on the canvas and handles pointer events on them.
   */
  play(canvas: HTMLCanvasElement, opts: GameOptions): { done: Promise<GameResult>; stop: () => void }
}
