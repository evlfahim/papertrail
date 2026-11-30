/**
 * CoreAPI implementation: createCore/init/step/move/restart/onEvent.
 * Composes the pure core modules into a single engine the UI (or any
 * host) can drive. Zero DOM dependencies.
 */
import { generateMaze } from './maze'
import { createTrail, moveTrail, isAtGoal } from './trail'
import { recordTraceComplete, applyMotifBonus } from './scoring'
import { detectMotifsDetailed, motifTypes } from './motifs'
import { createIdle, tickIdle } from './idle'
import { createMemory, startFlash, tickMemory, resetMemory } from './memory'
import { createSurvival, tickSurvival, restartSurvival } from './survival'
import { createStats, applyEvent, addTimeInMaze } from './stats'
import { createPersistence } from './persistence'
import type { Persistence } from './persistence'
import type {
  CoreAPI, Direction, EventHandler, GameEvent, GameState, InitOptions, Maze, Stats, Trail,
} from './types'

export interface CoreOptions {
  seed?: number
  width?: number
  height?: number
  maxLives?: number
  memoryMode?: boolean
  /** Reshuffle interval in ms (default 45_000). */
  reshuffleMs?: number
  /** Memory flash duration in ms (default 3000). */
  memoryFlashMs?: number
  /** Idle progress points per second (default 1). */
  progressPerSec?: number
  /** Persistence backend (defaults to localStorage with in-memory fallback). */
  persistence?: Persistence
  /** Clock (defaults to Date.now). */
  now?: () => number
}

const DEFAULT_RESHUFFLE_MS = 45_000
const DEFAULT_FLASH_MS = 3000

export function createCore(options: CoreOptions = {}): CoreAPI {
  const nowFn = options.now ?? (() => Date.now())
  const persistence = options.persistence ?? createPersistence()
  const reshuffleMs = options.reshuffleMs ?? DEFAULT_RESHUFFLE_MS
  const memoryFlashMs = options.memoryFlashMs ?? DEFAULT_FLASH_MS
  const progressPerSec = options.progressPerSec ?? 1

  let listeners = new Set<EventHandler>()
  let maze: Maze
  let trail: Trail
  let survival = createSurvival(options.maxLives ?? 3, nowFn())
  let idle = createIdle(nowFn())
  let memory = createMemory(memoryFlashMs)
  let stats: Stats = createStats()
  let progress = 0
  let mazeId = 0
  let memoryMode = options.memoryMode ?? false
  let initialized = false

  const emit = (event: GameEvent) => {
    for (const h of [...listeners]) {
      try { h(event) } catch { /* listener errors are non-fatal */ }
    }
  }

  /** Emit an event to listeners and fold it into the stats summary. */
  const emitAndFold = (event: GameEvent) => {
    stats = applyEvent(stats, event)
    emit(event)
  }

  const buildState = (): GameState => ({
    maze,
    trail,
    phase: survival.gameOver ? 'game-over' : memory.phase === 'flashing' ? 'memory-flash' : 'playing',
    lives: survival.scoring.lives,
    maxLives: survival.scoring.maxLives,
    streak: survival.scoring.streak,
    reshuffleCount: survival.reshuffles,
    memoryMode,
    lastReshuffleAt: survival.lastReshuffleAt,
    mazeGeneratedAt: survival.mazeGeneratedAt,
    stats: { ...stats },
  })

  const save = () => {
    try { persistence.save(buildState()) } catch { /* non-fatal */ }
  }

  const newMaze = (now: number) => {
    mazeId += 1
    const seed = options.seed !== undefined ? options.seed + mazeId : Math.floor(Math.random() * 1e9)
    maze = generateMaze(options.width ?? 12, options.height ?? 12, seed, mazeId)
    trail = createTrail(maze)
    if (memoryMode) {
      memory = startFlash(memory, now)
      emitAndFold({ type: 'memory-flash-start', durationMs: memory.durationMs })
    }
  }

  const init = (opts: InitOptions = {}): GameState => {
    const now = opts.now ?? nowFn()
    const hasOverrides = opts.seed !== undefined || opts.width !== undefined || opts.height !== undefined
      || opts.maxLives !== undefined || opts.memoryMode !== undefined

    // Restore a saved run when no explicit options are given.
    if (!hasOverrides) {
      const saved = persistence.load()
      if (saved) {
        maze = saved.maze
        trail = saved.trail
        memoryMode = saved.memoryMode
        mazeId = saved.maze.id
        survival = {
          scoring: {
            streak: saved.streak,
            bestStreak: saved.stats.bestStreak,
            lives: saved.lives,
            maxLives: saved.maxLives,
          },
          reshuffles: saved.reshuffleCount,
          lastReshuffleAt: saved.lastReshuffleAt,
          mazeGeneratedAt: saved.mazeGeneratedAt,
          gameOver: saved.phase === 'game-over',
        }
        stats = { ...saved.stats }
        progress = 0
        idle = createIdle(now)
        memory = createMemory(memoryFlashMs)
        if (saved.phase === 'memory-flash') memory = startFlash(memory, now)
        initialized = true
        save()
        return buildState()
      }
    }

    if (opts.seed !== undefined) options.seed = opts.seed
    if (opts.width !== undefined) options.width = opts.width
    if (opts.height !== undefined) options.height = opts.height
    if (opts.maxLives !== undefined) {
      survival = createSurvival(opts.maxLives, now)
    }
    if (opts.memoryMode !== undefined) memoryMode = opts.memoryMode
    mazeId = 0
    stats = createStats()
    progress = 0
    idle = createIdle(now)
    memory = createMemory(memoryFlashMs)
    newMaze(now)
    initialized = true
    save()
    return buildState()
  }

  const step = (now: number): GameState => {
    if (!initialized) init({ now })
    const phase = buildState().phase
    const tick = tickIdle(idle, now, progressPerSec)
    idle = tick.state
    if (phase === 'playing') {
      progress += tick.progress
      stats = addTimeInMaze(stats, tick.elapsedMs)
    }

    // Memory flash/hide
    const mem = tickMemory(memory, now)
    if (mem.event === 'flash-end') {
      memory = mem.state
      emitAndFold({ type: 'memory-flash-end' })
    } else {
      memory = mem.state
    }

    // Survival / reshuffle
    const surv = tickSurvival(survival, now, reshuffleMs)
    if (surv.reshuffled) {
      const wasGameOver = surv.state.gameOver
      const lostLife = surv.state.scoring.lives < survival.scoring.lives
      survival = surv.state
      if (lostLife) emitAndFold({ type: 'life-lost', lives: survival.scoring.lives, reason: 'reshuffle-miss' })
      emitAndFold({ type: 'reshuffle', mazeId, reason: 'timer' })
      newMaze(now)
      if (wasGameOver) {
        emit({ type: 'game-over', stats: { ...stats } })
      }
      save()
    }

    save()
    return buildState()
  }

  const move = (dir: Direction): GameState => {
    if (!initialized) init({ now: nowFn() })
    const phase = buildState().phase
    if (phase === 'game-over') return buildState()
    const next = moveTrail(trail, maze, dir)
    if (next === trail) return buildState()
    trail = next
    emitAndFold({ type: 'trail-step', cell: { ...trail.current }, steps: trail.steps })

    if (isAtGoal(trail, maze)) {
      const matches = detectMotifsDetailed(trail, maze)
      const motifs = motifTypes(matches)
      survival = { ...survival, scoring: recordTraceComplete(survival.scoring) }
      survival = { ...survival, scoring: applyMotifBonus(survival.scoring, motifs) }
      emitAndFold({ type: 'streak-increment', streak: survival.scoring.streak, motif: motifs[0] })
      emitAndFold({ type: 'trace-complete', steps: trail.steps, streak: survival.scoring.streak })
      const now = nowFn()
      survival = { ...survival, mazeGeneratedAt: now }
      newMaze(now)
      save()
    }
    return buildState()
  }

  const restart = (): GameState => {
    const now = nowFn()
    survival = restartSurvival(survival.scoring.maxLives, now)
    idle = createIdle(now)
    memory = resetMemory(memory)
    progress = 0
    emitAndFold({ type: 'restart' })
    newMaze(now)
    save()
    return buildState()
  }

  const onEvent = (handler: EventHandler): (() => void) => {
    listeners.add(handler)
    return () => { listeners.delete(handler) }
  }

  return { init, step, move, restart, onEvent }
}
