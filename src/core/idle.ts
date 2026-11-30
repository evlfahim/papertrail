/**
 * Idle tick: accrues trail progress from elapsed wall-clock time,
 * not frame count, so backgrounded tabs still progress.
 * Pure, dependency-free.
 */

export interface IdleState {
  /** Timestamp (ms) of the last tick. */
  lastTickAt: number
  /** Total milliseconds accumulated across all ticks. */
  totalElapsedMs: number
  /** Total progress points accrued. */
  totalProgress: number
}

export interface IdleTickResult {
  state: IdleState
  /** Milliseconds elapsed since the last tick (clamped to >= 0). */
  elapsedMs: number
  /** Progress points earned this tick. */
  progress: number
}

/** Default progress per second of elapsed time. */
export const DEFAULT_PROGRESS_PER_SEC = 1

export function createIdle(now: number): IdleState {
  return { lastTickAt: now, totalElapsedMs: 0, totalProgress: 0 }
}

/**
 * Advance the idle clock to `now`. Elapsed time is clamped to >= 0
 * (clock skew / backwards jumps are ignored).
 */
export function tickIdle(
  state: IdleState,
  now: number,
  progressPerSec: number = DEFAULT_PROGRESS_PER_SEC,
): IdleTickResult {
  const elapsedMs = Math.max(0, now - state.lastTickAt)
  const progress = (elapsedMs / 1000) * progressPerSec
  return {
    state: {
      lastTickAt: now,
      totalElapsedMs: state.totalElapsedMs + elapsedMs,
      totalProgress: state.totalProgress + progress,
    },
    elapsedMs,
    progress,
  }
}

/** Progress earned for a raw elapsed duration (pure helper). */
export function progressFor(elapsedMs: number, progressPerSec: number = DEFAULT_PROGRESS_PER_SEC): number {
  return (Math.max(0, elapsedMs) / 1000) * progressPerSec
}
