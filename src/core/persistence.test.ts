import { describe, it, expect } from 'vitest'
import { createPersistence, MemoryStorage, serializeState, deserializeState, DEFAULT_STORAGE_KEY } from './persistence'
import type { GameState } from './types'

function sampleState(): GameState {
  return {
    maze: {
      width: 5, height: 5, seed: 42, id: 7,
      walls: Array.from({ length: 25 }, () => ({ up: true, down: true, left: true, right: true })),
      start: { x: 0, y: 0 }, goal: { x: 4, y: 4 },
    },
    trail: {
      path: [{ x: 0, y: 0 }, { x: 1, y: 0 }],
      current: { x: 1, y: 0 },
      visited: new Set(['0,0', '1,0']),
      steps: 1,
    },
    phase: 'playing',
    lives: 3,
    maxLives: 3,
    streak: 2,
    reshuffleCount: 1,
    memoryMode: false,
    lastReshuffleAt: 1000,
    mazeGeneratedAt: 500,
    stats: { tracesCompleted: 1, bestStreak: 2, reshuffles: 1, timeInMazeMs: 250 },
  }
}

describe('persistence', () => {
  it('round-trips a GameState through save/load', () => {
    const p = createPersistence(new MemoryStorage())
    const state = sampleState()
    expect(p.save(state)).toBe(true)
    const loaded = p.load()
    expect(loaded).not.toBeNull()
    expect(loaded!.maze.id).toBe(7)
    expect(loaded!.trail.current).toEqual({ x: 1, y: 0 })
    expect(loaded!.trail.visited).toBeInstanceOf(Set)
    expect(loaded!.trail.visited.has('0,0')).toBe(true)
    expect(loaded!.trail.visited.has('1,0')).toBe(true)
    expect(loaded!.stats.tracesCompleted).toBe(1)
    expect(loaded!.phase).toBe('playing')
  })

  it('returns null when nothing is stored', () => {
    const p = createPersistence(new MemoryStorage())
    expect(p.load()).toBeNull()
  })

  it('returns null on corrupted JSON', () => {
    const storage = new MemoryStorage()
    storage.setItem(DEFAULT_STORAGE_KEY, '{not json')
    const p = createPersistence(storage)
    expect(p.load()).toBeNull()
  })

  it('returns null on structurally invalid payload', () => {
    const storage = new MemoryStorage()
    storage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify({ nope: true }))
    const p = createPersistence(storage)
    expect(p.load()).toBeNull()
  })

  it('clear removes the save', () => {
    const p = createPersistence(new MemoryStorage())
    p.save(sampleState())
    p.clear()
    expect(p.load()).toBeNull()
  })

  it('supports custom keys', () => {
    const p = createPersistence(new MemoryStorage())
    p.save(sampleState(), 'custom-key')
    expect(p.load('custom-key')).not.toBeNull()
    expect(p.load(DEFAULT_STORAGE_KEY)).toBeNull()
  })

  it('serialize/deserialize round-trips visited Set', () => {
    const state = sampleState()
    const restored = deserializeState(serializeState(state))
    expect(restored.trail.visited).toBeInstanceOf(Set)
    expect(restored.trail.visited.size).toBe(2)
  })

  it('save returns false when storage throws', () => {
    const throwing = {
      getItem: () => null,
      setItem: () => { throw new Error('quota') },
      removeItem: () => {},
    }
    const p = createPersistence(throwing)
    expect(p.save(sampleState())).toBe(false)
  })
})
