/**
 * Scoring / memory logic: streaks, lives, and pattern-motif detection.
 * Pure, dependency-free.
 */
import { DIRECTION_DELTAS, cellKey, sameCell } from './types'
import type { Cell, Direction, Maze, Motif, Trail } from './types'

export interface ScoringState {
  streak: number
  bestStreak: number
  lives: number
  maxLives: number
}

export function createScoring(maxLives: number): ScoringState {
  return { streak: 0, bestStreak: 0, lives: maxLives, maxLives }
}

/** Record a completed trace: increments streak and best streak. */
export function recordTraceComplete(s: ScoringState): ScoringState {
  const streak = s.streak + 1
  return { ...s, streak, bestStreak: Math.max(s.bestStreak, streak) }
}

/**
 * Record a reshuffle miss: lose a life and reset the streak.
 * Returns the new state plus whether the game is over.
 */
export function recordReshuffleMiss(s: ScoringState): { state: ScoringState; gameOver: boolean } {
  const lives = Math.max(0, s.lives - 1)
  return {
    state: { ...s, lives, streak: 0 },
    gameOver: lives <= 0,
  }
}

/** Restore a life (e.g., on a perfect memory trace), capped at maxLives. */
export function restoreLife(s: ScoringState): ScoringState {
  return { ...s, lives: Math.min(s.maxLives, s.lives + 1) }
}

/** Reset scoring for a fresh run. */
export function resetScoring(maxLives: number): ScoringState {
  return createScoring(maxLives)
}

function directionBetween(a: Cell, b: Cell): Direction | null {
  for (const [dir, d] of Object.entries(DIRECTION_DELTAS) as [Direction, Cell][]) {
    if (b.x === a.x + d.x && b.y === a.y + d.y) return dir
  }
  return null
}

function isHorizontal(dir: Direction): boolean {
  return dir === 'left' || dir === 'right'
}

/** Count open passages (walls absent) for a cell. */
function openPassages(maze: Maze, cell: Cell): number {
  const w = maze.walls[cell.y * maze.width + cell.x]
  let n = 0
  if (!w.up) n++
  if (!w.down) n++
  if (!w.left) n++
  if (!w.right) n++
  return n
}

/**
 * Detect motifs in a trail:
 * - zigzag: last 3+ moves alternate horizontal/vertical
 * - loop: trail revisited a cell
 * - fork: trail visited a cell with 3+ open passages
 */
export function detectMotifs(trail: Trail, maze: Maze): Motif[] {
  const motifs: Motif[] = []
  const path = trail.path

  // zigzag
  if (path.length >= 4) {
    const dirs: Direction[] = []
    for (let i = 1; i < path.length; i++) {
      const d = directionBetween(path[i - 1], path[i])
      if (d) dirs.push(d)
    }
    const tail = dirs.slice(-3)
    if (tail.length === 3) {
      let alternating = true
      for (let i = 1; i < tail.length; i++) {
        if (isHorizontal(tail[i]) === isHorizontal(tail[i - 1])) alternating = false
      }
      if (alternating) motifs.push('zigzag')
    }
  }

  // loop
  const seen = new Set<string>()
  for (const c of path) {
    const k = cellKey(c)
    if (seen.has(k)) {
      motifs.push('loop')
      break
    }
    seen.add(k)
  }

  // fork
  for (const c of path) {
    if (openPassages(maze, c) >= 3) {
      motifs.push('fork')
      break
    }
  }

  return motifs
}

/** Bonus streak points awarded per detected motif. */
export const MOTIF_BONUS = 1

/** Apply motif bonuses to a streak. */
export function applyMotifBonus(s: ScoringState, motifs: Motif[]): ScoringState {
  if (motifs.length === 0) return s
  const streak = s.streak + motifs.length * MOTIF_BONUS
  return { ...s, streak, bestStreak: Math.max(s.bestStreak, streak) }
}

export { sameCell }
