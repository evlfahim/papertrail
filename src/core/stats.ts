/**
 * Stats aggregation: folds core events into a Stats summary.
 * Pure, dependency-free.
 */
import type { GameEvent, Stats } from './types'

export function createStats(): Stats {
  return { tracesCompleted: 0, bestStreak: 0, reshuffles: 0, timeInMazeMs: 0 }
}

/** Add elapsed time-in-maze (e.g., from the idle tick). */
export function addTimeInMaze(stats: Stats, ms: number): Stats {
  if (ms <= 0) return stats
  return { ...stats, timeInMazeMs: stats.timeInMazeMs + ms }
}

/** Fold a single core event into the stats. */
export function applyEvent(stats: Stats, event: GameEvent): Stats {
  switch (event.type) {
    case 'trace-complete':
      return {
        ...stats,
        tracesCompleted: stats.tracesCompleted + 1,
        bestStreak: Math.max(stats.bestStreak, event.streak),
      }
    case 'streak-increment':
      return { ...stats, bestStreak: Math.max(stats.bestStreak, event.streak) }
    case 'reshuffle':
      return { ...stats, reshuffles: stats.reshuffles + 1 }
    case 'restart':
      return createStats()
    default:
      return stats
  }
}

/** Apply a batch of events in order. */
export function applyEvents(stats: Stats, events: GameEvent[]): Stats {
  let s = stats
  for (const e of events) s = applyEvent(s, e)
  return s
}
