/**
 * Pattern-recognition motifs: zigzag / loop / fork detection with positions.
 * Pure, dependency-free. Built on top of the trail and maze.
 */
import { DIRECTION_DELTAS, cellKey } from './types'
import type { Cell, Direction, Maze, Motif, Trail } from './types'

export interface MotifMatch {
  motif: Motif
  /** Index into trail.path where the motif starts (or the cell index for fork/loop). */
  index: number
  /** Number of moves/cells the motif spans. */
  length: number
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

function openPassages(maze: Maze, cell: Cell): number {
  const w = maze.walls[cell.y * maze.width + cell.x]
  let n = 0
  if (!w.up) n++
  if (!w.down) n++
  if (!w.left) n++
  if (!w.right) n++
  return n
}

/** Find the longest run of alternating-axis moves ending at index i. */
function zigzagRunEndingAt(dirs: Direction[], i: number): number {
  let len = 1
  for (let j = i - 1; j >= 0; j--) {
    if (isHorizontal(dirs[j]) === isHorizontal(dirs[j + 1])) break
    len++
  }
  return len
}

/**
 * Detect motifs in a trail with positional detail.
 * - zigzag: run of 3+ alternating-axis moves (reported once, longest run)
 * - loop: first cell revisited
 * - fork: first cell on the path with 3+ open passages
 */
export function detectMotifsDetailed(trail: Trail, maze: Maze): MotifMatch[] {
  const matches: MotifMatch[] = []
  const path = trail.path
  if (path.length < 2) return matches

  const dirs: Direction[] = []
  for (let i = 1; i < path.length; i++) {
    const d = directionBetween(path[i - 1], path[i])
    if (d) dirs.push(d)
  }

  // zigzag: longest alternating run
  let bestLen = 0
  let bestEnd = -1
  for (let i = 2; i < dirs.length; i++) {
    const len = zigzagRunEndingAt(dirs, i)
    if (len > bestLen) {
      bestLen = len
      bestEnd = i
    }
  }
  if (bestLen >= 3) {
    matches.push({ motif: 'zigzag', index: bestEnd - bestLen + 1, length: bestLen })
  }

  // loop: first revisited cell
  const seen = new Set<string>()
  for (let i = 0; i < path.length; i++) {
    const k = cellKey(path[i])
    if (seen.has(k)) {
      matches.push({ motif: 'loop', index: i, length: i - path.findIndex((c) => cellKey(c) === k) })
      break
    }
    seen.add(k)
  }

  // fork: first cell with 3+ open passages
  for (let i = 0; i < path.length; i++) {
    if (openPassages(maze, path[i]) >= 3) {
      matches.push({ motif: 'fork', index: i, length: 1 })
      break
    }
  }

  return matches
}

/** Unique motif types present in a trail. */
export function motifTypes(matches: MotifMatch[]): Motif[] {
  const set = new Set<Motif>()
  for (const m of matches) set.add(m.motif)
  return [...set]
}
