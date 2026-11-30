/**
 * PaperTrail core types.
 * Pure, dependency-free definitions shared by the engine and the UI shell.
 */

/** A cell coordinate in the maze grid. */
export interface Cell {
  x: number
  y: number
}

/** Cardinal directions. */
export type Direction = 'up' | 'down' | 'left' | 'right'

export const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right']

export const DIRECTION_DELTAS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

/** Walls present on a cell (edges between cells). */
export interface Walls {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
}

/** A generated maze. */
export interface Maze {
  width: number
  height: number
  /** Per-cell walls, indexed [y * width + x]. */
  walls: Walls[]
  /** Deterministic seed used to generate the maze. */
  seed: number
  /** Unique id for this reshuffled maze instance. */
  id: number
  start: Cell
  goal: Cell
}

/** The player's traced trail through the maze. */
export interface Trail {
  /** Ordered list of cells visited, starting at the maze start. */
  path: Cell[]
  /** Current head cell. */
  current: Cell
  /** Set of visited cell keys ("x,y") for O(1) membership. */
  visited: Set<string>
  /** Number of steps taken since the maze was generated/reshuffled. */
  steps: number
}

/** Motifs detected in a trail sequence. */
export type Motif = 'zigzag' | 'loop' | 'fork'

/** Game phase. */
export type Phase = 'playing' | 'memory-flash' | 'game-over'

/** Stats accumulated over the run. */
export interface Stats {
  tracesCompleted: number
  bestStreak: number
  reshuffles: number
  timeInMazeMs: number
}

/** Full game state, serializable (minus non-serializable sets). */
export interface GameState {
  maze: Maze
  trail: Trail
  phase: Phase
  lives: number
  maxLives: number
  streak: number
  reshuffleCount: number
  memoryMode: boolean
  /** Timestamp (ms) of the last reshuffle. */
  lastReshuffleAt: number
  /** Timestamp (ms) when the current maze was generated. */
  mazeGeneratedAt: number
  stats: Stats
}

/** Events emitted by the core engine; the UI subscribes via onEvent. */
export type GameEvent =
  | { type: 'trail-step'; cell: Cell; steps: number }
  | { type: 'trace-complete'; steps: number; streak: number }
  | { type: 'reshuffle'; mazeId: number; reason: 'timer' | 'miss' }
  | { type: 'life-lost'; lives: number; reason: 'reshuffle-miss' | 'timeout' }
  | { type: 'streak-increment'; streak: number; motif?: Motif }
  | { type: 'memory-flash-start'; durationMs: number }
  | { type: 'memory-flash-end' }
  | { type: 'game-over'; stats: Stats }
  | { type: 'restart' }

export type EventHandler = (event: GameEvent) => void

/** Public API surface of the core engine (init/step/render/onEvent). */
export interface CoreAPI {
  init(options?: InitOptions): GameState
  step(now: number): GameState
  /** Attempt a move in `dir` (no-op when game over or move illegal). */
  move(dir: Direction): GameState
  /** Restart a fresh run. */
  restart(): GameState
  onEvent(handler: EventHandler): () => void
}

export interface InitOptions {
  seed?: number
  width?: number
  height?: number
  maxLives?: number
  memoryMode?: boolean
  now?: number
}

export function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y
}
