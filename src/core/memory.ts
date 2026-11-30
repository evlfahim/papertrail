/**
 * Memory mode: flash-then-hide corridor pattern.
 * Pure, dependency-free state machine.
 *
 * Phases:
 *  - idle:     no flash active
 *  - flashing: pattern is visible for `durationMs`
 *  - hidden:   pattern hidden; player traces from memory
 */

export type MemoryPhase = 'idle' | 'flashing' | 'hidden'

export interface MemoryState {
  phase: MemoryPhase
  /** Timestamp (ms) when the current flash started (0 when idle). */
  flashStartAt: number
  /** Flash duration in ms (configurable). */
  durationMs: number
  /** Timestamp (ms) when the flash ended (0 when not hidden). */
  hiddenSince: number
  /** Total flashes completed. */
  flashCount: number
}

export const DEFAULT_FLASH_DURATION_MS = 3000

export function createMemory(durationMs: number = DEFAULT_FLASH_DURATION_MS): MemoryState {
  return { phase: 'idle', flashStartAt: 0, durationMs: Math.max(0, durationMs), hiddenSince: 0, flashCount: 0 }
}

/** Begin a flash. No-op if already flashing. */
export function startFlash(state: MemoryState, now: number): MemoryState {
  if (state.phase === 'flashing') return state
  return { ...state, phase: 'flashing', flashStartAt: now, hiddenSince: 0 }
}

export interface MemoryTickResult {
  state: MemoryState
  /** 'flash-end' when the flash just ended this tick, else null. */
  event: 'flash-end' | null
}

/** Advance the memory state machine to `now`. */
export function tickMemory(state: MemoryState, now: number): MemoryTickResult {
  if (state.phase !== 'flashing') return { state, event: null }
  if (now - state.flashStartAt >= state.durationMs) {
    return {
      state: {
        ...state,
        phase: 'hidden',
        hiddenSince: now,
        flashCount: state.flashCount + 1,
      },
      event: 'flash-end',
    }
  }
  return { state, event: null }
}

/** Reset to idle (e.g., on restart). */
export function resetMemory(state: MemoryState): MemoryState {
  return { ...state, phase: 'idle', flashStartAt: 0, hiddenSince: 0 }
}

/** True while the pattern is visible. */
export function isFlashing(state: MemoryState): boolean {
  return state.phase === 'flashing'
}
