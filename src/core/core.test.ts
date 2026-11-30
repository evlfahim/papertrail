import { describe, it, expect } from 'vitest'
import { createCore } from './core'
import { MemoryStorage } from './persistence'
import { createPersistence } from './persistence'
import type { GameEvent } from './types'

const mk = (opts: any = {}) => {
  const storage = new MemoryStorage()
  const persistence = createPersistence(storage)
  return createCore({ seed: 7, width: 6, height: 6, maxLives: 3, now: () => 1000, persistence, ...opts })
}

describe('CoreAPI', () => {
  it('init returns a playing state and emits memory-flash-start in memory mode', () => {
    const events: GameEvent[] = []
    const core = mk({ memoryMode: true })
    core.onEvent((e) => events.push(e))
    const state = core.init({ now: 1000 })
    expect(state.phase).toBe('memory-flash')
    expect(state.maze.width).toBe(6)
    expect(events.some((e) => e.type === 'memory-flash-start')).toBe(true)
  })

  it('step accrues time and progress, and emits memory-flash-end after duration', () => {
    const events: GameEvent[] = []
    const core = mk({ memoryMode: true, memoryFlashMs: 100 })
    core.onEvent((e) => events.push(e))
    core.init({ now: 1000 })
    const s1 = core.step(1500)
    // flashing phase: no accrual
    expect(s1.stats.timeInMazeMs).toBe(0)
    const s2 = core.step(1200)
    expect(events.some((e) => e.type === 'memory-flash-end')).toBe(true)
    expect(s2.phase).toBe('playing')
    const s3 = core.step(1300)
    expect(s3.stats.timeInMazeMs).toBe(100)
  })

  it('emits reshuffle + life-lost on timer expiry', () => {
    const events: GameEvent[] = []
    const core = mk({ reshuffleMs: 100 })
    core.onEvent((e) => events.push(e))
    core.init({ now: 1000 })
    core.step(1200)
    expect(events.some((e) => e.type === 'reshuffle')).toBe(true)
    expect(events.some((e) => e.type === 'life-lost')).toBe(true)
  })

  it('emits trace-complete and streak-increment on goal reach', () => {
    const events: GameEvent[] = []
    const core = mk()
    core.onEvent((e) => events.push(e))
    const state = core.init({ now: 1000 })
    // BFS path from start to goal
    const { maze } = state
    const goal = maze.goal
    const key = (x: number, y: number) => `${x},${y}`
    const prev = new Map<string, { x: number; y: number; dir: 'up'|'down'|'left'|'right' }>()
    const seen = new Set([key(maze.start.x, maze.start.y)])
    const queue = [maze.start]
    const dirs: Array<['up'|'down'|'left'|'right', number, number]> = [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]]
    while (queue.length) {
      const cur = queue.shift()!
      if (cur.x === goal.x && cur.y === goal.y) break
      const w = maze.walls[cur.y * maze.width + cur.x]
      for (const [dir, dx, dy] of dirs) {
        if (w[dir]) continue
        const nx = cur.x + dx, ny = cur.y + dy
        const k = key(nx, ny)
        if (seen.has(k)) continue
        seen.add(k)
        prev.set(k, { x: cur.x, y: cur.y, dir })
        queue.push({ x: nx, y: ny })
      }
    }
    const path: Array<'up'|'down'|'left'|'right'> = []
    let cur = { x: goal.x, y: goal.y }
    while (!(cur.x === maze.start.x && cur.y === maze.start.y)) {
      const p = prev.get(key(cur.x, cur.y))!
      path.unshift(p.dir)
      cur = { x: p.x, y: p.y }
    }
    for (const dir of path) {
      core.move(dir)
    }
    expect(events.some((e) => e.type === 'trace-complete')).toBe(true)
    expect(events.some((e) => e.type === 'streak-increment')).toBe(true)
  })

  it('restart resets lives and stats', () => {
    const core = mk()
    core.init({ now: 1000 })
    core.step(2000)
    const s = core.restart()
    expect(s.lives).toBe(3)
    expect(s.stats.tracesCompleted).toBe(0)
  })

  it('persists state via persistence backend', () => {
    const storage = new MemoryStorage()
    const persistence = createPersistence(storage)
    const core = createCore({ seed: 1, width: 4, height: 4, now: () => 1000, persistence })
    core.init({ now: 1000 })
    const loaded = persistence.load()
    expect(loaded).not.toBeNull()
    expect(loaded!.maze.width).toBe(4)
  })
})

describe('event folding into stats', () => {
  it('trace-complete event carries the current streak and folds into stats', () => {
    const events: GameEvent[] = []
    const core = mk()
    core.onEvent((e) => events.push(e))
    const state = core.init({ now: 1000 })
    const { maze } = state
    const goal = maze.goal
    const key = (x: number, y: number) => `${x},${y}`
    const prev = new Map<string, { x: number; y: number; dir: 'up'|'down'|'left'|'right' }>()
    const seen = new Set([key(maze.start.x, maze.start.y)])
    const queue = [maze.start]
    const dirs: Array<['up'|'down'|'left'|'right', number, number]> = [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]]
    while (queue.length) {
      const cur = queue.shift()!
      if (cur.x === goal.x && cur.y === goal.y) break
      const w = maze.walls[cur.y * maze.width + cur.x]
      for (const [dir, dx, dy] of dirs) {
        if (w[dir]) continue
        const nx = cur.x + dx, ny = cur.y + dy
        const k = key(nx, ny)
        if (seen.has(k)) continue
        seen.add(k)
        prev.set(k, { x: cur.x, y: cur.y, dir })
        queue.push({ x: nx, y: ny })
      }
    }
    const path: Array<'up'|'down'|'left'|'right'> = []
    let cur = { x: goal.x, y: goal.y }
    while (!(cur.x === maze.start.x && cur.y === maze.start.y)) {
      const p = prev.get(key(cur.x, cur.y))!
      path.unshift(p.dir)
      cur = { x: p.x, y: p.y }
    }
    for (const dir of path) core.move(dir)
    const tc = events.find((e) => e.type === 'trace-complete') as any
    expect(tc).toBeDefined()
    expect(tc.streak).toBeGreaterThan(0)
    const s = core.step(1000)
    expect(s.stats.tracesCompleted).toBe(1)
    expect(s.stats.bestStreak).toBe(tc.streak)
  })

  it('memory-flash-start/end events are emitted and folded', () => {
    const events: GameEvent[] = []
    const core = mk({ memoryMode: true, memoryFlashMs: 100 })
    core.onEvent((e) => events.push(e))
    core.init({ now: 1000 })
    core.step(1200)
    expect(events.filter((e) => e.type === 'memory-flash-start').length).toBeGreaterThan(0)
    expect(events.some((e) => e.type === 'memory-flash-end')).toBe(true)
  })

  it('restart resets stats via the restart event', () => {
    const core = mk()
    core.init({ now: 1000 })
    core.step(2000)
    const s = core.restart()
    expect(s.stats.tracesCompleted).toBe(0)
    expect(s.stats.reshuffles).toBe(0)
  })
})

describe('step 18: phase-gated accrual and full restore', () => {
  it('does not accrue progress/time-in-maze during memory-flash or game-over', () => {
    const core = mk({ memoryMode: true, memoryFlashMs: 100 })
    core.init({ now: 1000 })
    const s1 = core.step(1500) // flashing
    expect(s1.stats.timeInMazeMs).toBe(0)
    core.step(1200) // flash ends
    const s2 = core.step(1300) // playing
    expect(s2.stats.timeInMazeMs).toBeGreaterThan(0)
  })

  it('restores full saved state on init with no overrides', () => {
    const storage = new MemoryStorage()
    const persistence = createPersistence(storage)
    const core = createCore({ seed: 7, width: 6, height: 6, maxLives: 3, now: () => 1000, persistence })
    core.init({ now: 1000 })
    core.step(2000)
    const s = core.step(3000)
    expect(s.lives).toBe(3)
    // simulate a fresh core loading the same persistence
    const core2 = createCore({ seed: 7, width: 6, height: 6, maxLives: 3, now: () => 4000, persistence })
    const restored = core2.init({ now: 4000 })
    expect(restored.lives).toBe(s.lives)
    expect(restored.streak).toBe(s.streak)
    expect(restored.reshuffleCount).toBe(s.reshuffleCount)
    expect(restored.stats.timeInMazeMs).toBe(s.stats.timeInMazeMs)
    expect(restored.stats.tracesCompleted).toBe(s.stats.tracesCompleted)
  })

  it('game-over phase does not accrue time-in-maze', () => {
    const core = mk({ maxLives: 1, reshuffleMs: 100 })
    core.init({ now: 1000 })
    core.step(1200) // reshuffle, lose life -> game over
    const s = core.step(5000)
    expect(s.phase).toBe('game-over')
    // 200ms accrued before the reshuffle/game-over; nothing after
    expect(s.stats.timeInMazeMs).toBe(200)
  })
})
