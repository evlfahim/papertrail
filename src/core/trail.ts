/**
 * Trail tracker: current cell, visited set, reshuffle detection.
 * Pure, dependency-free.
 */
import { DIRECTION_DELTAS, cellKey, sameCell } from './types'
import type { Cell, Direction, Maze, Trail } from './types'

/** Create a fresh trail starting at the maze start. */
export function createTrail(maze: Maze): Trail {
  return {
    path: [{ ...maze.start }],
    current: { ...maze.start },
    visited: new Set([cellKey(maze.start)]),
    steps: 0,
  }
}

/** Check whether a move in `dir` is legal (wall open and in bounds). */
export function canMove(maze: Maze, cell: Cell, dir: Direction): boolean {
  const { width, height, walls } = maze
  const w = walls[cell.y * width + cell.x]
  if (w[dir]) return false
  const d = DIRECTION_DELTAS[dir]
  const nx = cell.x + d.x
  const ny = cell.y + d.y
  return nx >= 0 && ny >= 0 && nx < width && ny < height
}

/**
 * Attempt to move the trail in `dir`. Returns the (possibly unchanged) trail.
 * Mutates a copy-on-write style: returns a new Trail object.
 */
export function moveTrail(trail: Trail, maze: Maze, dir: Direction): Trail {
  if (!canMove(maze, trail.current, dir)) return trail
  const d = DIRECTION_DELTAS[dir]
  const next = { x: trail.current.x + d.x, y: trail.current.y + d.y }
  const visited = new Set(trail.visited)
  visited.add(cellKey(next))
  return {
    path: [...trail.path, next],
    current: next,
    visited,
    steps: trail.steps + 1,
  }
}

/** True when the trail head is on the maze goal. */
export function isAtGoal(trail: Trail, maze: Maze): boolean {
  return sameCell(trail.current, maze.goal)
}

/** True when the trail has revisited a cell (loop). */
export function hasLoop(trail: Trail): boolean {
  return trail.path.length > trail.visited.size
}

/**
 * Detect whether the trail is stale relative to a (possibly reshuffled) maze.
 * Stale when the maze id changed or the trail head is no longer in bounds.
 */
export function isStale(trail: Trail, maze: Maze, trailMazeId: number): boolean {
  if (trailMazeId !== maze.id) return true
  const { width, height } = maze
  return trail.current.x < 0 || trail.current.y < 0 || trail.current.x >= width || trail.current.y >= height
}

/** Reset the trail for a (new) maze. */
export function resetTrail(maze: Maze): Trail {
  return createTrail(maze)
}
