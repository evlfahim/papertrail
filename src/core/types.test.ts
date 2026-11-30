import { describe, it, expect } from 'vitest'
import {
  DIRECTIONS, DIRECTION_DELTAS, cellKey, sameCell,
  type Maze, type Trail, type GameState, type GameEvent, type Motif, type Phase,
} from './types'

describe('core types', () => {
  it('exports direction tables with matching keys', () => {
    expect(DIRECTIONS).toHaveLength(4)
    for (const d of DIRECTIONS) {
      expect(DIRECTION_DELTAS[d]).toBeDefined()
    }
  })

  it('cellKey and sameCell work', () => {
    expect(cellKey({ x: 1, y: 2 })).toBe('1,2')
    expect(sameCell({ x: 1, y: 2 }, { x: 1, y: 2 })).toBe(true)
    expect(sameCell({ x: 1, y: 2 }, { x: 2, y: 1 })).toBe(false)
  })

  it('Maze/Trail/GameState/GameEvent are usable as types', () => {
    const maze: Maze = {
      width: 5, height: 5, seed: 42, id: 1,
      walls: Array.from({ length: 25 }, () => ({ up: true, down: true, left: true, right: true })),
      start: { x: 0, y: 0 }, goal: { x: 4, y: 4 },
    }
    const trail: Trail = { path: [{ x: 0, y: 0 }], current: { x: 0, y: 0 }, visited: new Set(['0,0']), steps: 0 }
    const state: GameState = {
      maze, trail, phase: 'playing', lives: 3, maxLives: 3, streak: 0,
      reshuffleCount: 0, memoryMode: false, lastReshuffleAt: 0, mazeGeneratedAt: 0,
      stats: { tracesCompleted: 0, bestStreak: 0, reshuffles: 0, timeInMazeMs: 0 },
    }
    const event: GameEvent = { type: 'trail-step', cell: { x: 0, y: 0 }, steps: 0 }
    const motif: Motif = 'zigzag'
    const phase: Phase = 'playing'
    expect(state.maze.id).toBe(1)
    expect(event.type).toBe('trail-step')
    expect(motif).toBe('zigzag')
    expect(phase).toBe('playing')
  })
})
