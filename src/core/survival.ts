/**
 * Survival loop: reshuffle timer, lives, game-over / restart flow.
 * Pure, dependency-free. Built on the scoring primitives.
 */
import { createScoring, recordReshuffleMiss, resetScoring } from './scoring'
import type { ScoringState } from './scoring'

export interface SurvivalState {
  scoring: ScoringState
  /** Number of reshuffles performed. */
  reshuffles: number
  /** Timestamp (ms) of the last reshuffle. */
  lastReshuffleAt: number
  /** Timestamp (ms) when the current maze was generated. */
  mazeGeneratedAt: number
  /** True when lives hit zero. */
  gameOver: boolean
}

export function createSurvival(maxLives: number, now: number): SurvivalState {
  return {
    scoring: createScoring(maxLives),
    reshuffles: 0,
    lastReshuffleAt: now,
    mazeGeneratedAt: now,
    gameOver: false,
  }
}

export interface SurvivalTickResult {
  state: SurvivalState
  /** True when a reshuffle was triggered this tick. */
  reshuffled: boolean
}

/**
 * Advance the survival clock. If the reshuffle interval has elapsed,
 * a reshuffle is triggered: a life is lost and the streak resets.
 * Returns the (possibly unchanged) state.
 */
export function tickSurvival(
  state: SurvivalState,
  now: number,
  reshuffleMs: number,
): SurvivalTickResult {
  if (state.gameOver) return { state, reshuffled: false }
  if (now - state.lastReshuffleAt < reshuffleMs) return { state, reshuffled: false }
  const miss = recordReshuffleMiss(state.scoring)
  return {
    state: {
      ...state,
      scoring: miss.state,
      reshuffles: state.reshuffles + 1,
      lastReshuffleAt: now,
      mazeGeneratedAt: now,
      gameOver: miss.gameOver,
    },
    reshuffled: true,
  }
}

/** Restart a fresh run (game-over or manual). */
export function restartSurvival(maxLives: number, now: number): SurvivalState {
  return {
    scoring: resetScoring(maxLives),
    reshuffles: 0,
    lastReshuffleAt: now,
    mazeGeneratedAt: now,
    gameOver: false,
  }
}

/** Mark a trace completion (no life change, just bookkeeping). */
export function noteTraceComplete(state: SurvivalState): SurvivalState {
  return { ...state }
}
