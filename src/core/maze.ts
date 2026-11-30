/**
 * Maze generator: recursive backtracker with deterministic seed support.
 * Pure, dependency-free.
 */
import { DIRECTIONS, DIRECTION_DELTAS, cellKey } from './types'
import type { Cell, Direction, Maze, Walls } from './types'

/** mulberry32: small deterministic PRNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function idx(x: number, y: number, width: number): number {
  return y * width + x
}

function inBounds(x: number, y: number, width: number, height: number): boolean {
  return x >= 0 && y >= 0 && x < width && y < height
}

/** Generate a maze with a perfect (fully connected, no loops) recursive backtracker. */
export function generateMaze(width: number, height: number, seed: number, id = 1): Maze {
  if (width < 2 || height < 2) throw new Error('Maze must be at least 2x2')
  const rng = mulberry32(seed)
  const walls: Walls[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      walls.push({ up: true, down: true, left: true, right: true })
    }
  }

  const visited = new Array<boolean>(width * height).fill(false)
  const stack: Cell[] = [{ x: 0, y: 0 }]
  visited[idx(0, 0, width)] = true

  while (stack.length > 0) {
    const current = stack[stack.length - 1]
    const neighbors: { cell: Cell; dir: Direction }[] = []
    for (const dir of DIRECTIONS) {
      const d = DIRECTION_DELTAS[dir]
      const nx = current.x + d.x
      const ny = current.y + d.y
      if (inBounds(nx, ny, width, height) && !visited[idx(nx, ny, width)]) {
        neighbors.push({ cell: { x: nx, y: ny }, dir })
      }
    }
    if (neighbors.length === 0) {
      stack.pop()
      continue
    }
    const pick = neighbors[Math.floor(rng() * neighbors.length)]
    const cIdx = idx(current.x, current.y, width)
    const nIdx = idx(pick.cell.x, pick.cell.y, width)
    walls[cIdx][pick.dir] = false
    const opposite: Direction =
      pick.dir === 'up' ? 'down' : pick.dir === 'down' ? 'up' : pick.dir === 'left' ? 'right' : 'left'
    walls[nIdx][opposite] = false
    visited[nIdx] = true
    stack.push(pick.cell)
  }

  return {
    width,
    height,
    walls,
    seed,
    id,
    start: { x: 0, y: 0 },
    goal: { x: width - 1, y: height - 1 },
  }
}

/** Check that every cell is reachable from the start via open walls (BFS). */
export function isFullyConnected(maze: Maze): boolean {
  const { width, height, walls } = maze
  const seen = new Set<string>()
  const queue: Cell[] = [maze.start]
  seen.add(cellKey(maze.start))
  while (queue.length > 0) {
    const cur = queue.shift()!
    for (const dir of DIRECTIONS) {
      if (walls[idx(cur.x, cur.y, width)][dir]) continue
      const d = DIRECTION_DELTAS[dir]
      const nx = cur.x + d.x
      const ny = cur.y + d.y
      if (!inBounds(nx, ny, width, height)) continue
      const key = cellKey({ x: nx, y: ny })
      if (seen.has(key)) continue
      seen.add(key)
      queue.push({ x: nx, y: ny })
    }
  }
  return seen.size === width * height
}

/** Count open passages (for diagnostics). */
export function countOpenPassages(maze: Maze): number {
  const { width, height, walls } = maze
  let count = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const w = walls[idx(x, y, width)]
      if (!w.right && x + 1 < width) count++
      if (!w.down && y + 1 < height) count++
    }
  }
  return count
}
