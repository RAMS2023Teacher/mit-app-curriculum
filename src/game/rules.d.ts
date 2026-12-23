import type { BugReport } from '../types'
import type { ArcadeFinish, FeedbackInput, GameEvent, GameOutcome, LessonFeedback, Manifest, Player } from './types'

export function newPlayer(uid: string): Player
export function levelOf(xp: number, m: Manifest): { n: number; title: string; min: number; next: number | null }
export function spendable(p: Player): number
export function hasBadge(p: Player, id: string): boolean
export function stats(p: Player): { steps: number; lessons: number; perfect: number; first: number; bonus: number; shipped: number; team: number }
export function applyEvent(p: Player, ev: GameEvent, m: Manifest, ctx: { now: number; passPercent?: number; team?: boolean; trusted?: boolean }): GameOutcome
export function unlocked(p: Player, key: string, m: Manifest): boolean
export function howToGet(key: string, m: Manifest): string
export function buy(p: Player, item: string, m: Manifest, now: number): { price: number; label: string }
export function defaultAvatar(m: Manifest): Record<string, string>
export function setAvatar(p: Player, avatar: Record<string, string>, m: Manifest): void
export function arcadeOf(p: Player): NonNullable<Player['arcade']>
export function setGoal(p: Player, item: string, m: Manifest): void
export function gameUnlocked(p: Player, gameId: string, m: Manifest): boolean
export function raceSeconds(p: Player, gameId: string, m: Manifest): number
export function creditGifts(p: Player, gifts: { at: number; secs: number }[] | undefined, m: Manifest): void
export function arcadeStart(p: Player, gameId: string, m: Manifest, ctx: { now: number; open: boolean; runId: string }): { runId: string; seconds: number; bank: number }
export function arcadeFinish(p: Player, runId: string, score: number, m: Manifest, ctx: { now: number; today: string }): ArcadeFinish
export const FLAG_REASONS: string[]
export function saveFeedback(p: Player, lesson: string, fb: FeedbackInput, m: Manifest, now: number): LessonFeedback
export function addBug(doc: { items: BugReport[] }, bug: Partial<BugReport>, now: number, id: string): { items: BugReport[] }
