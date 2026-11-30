import { describe, it, expect } from 'vitest'
import {
  createScoring, recordTraceComplete, recordReshuffleMiss, restoreLife,
  resetScoring, detectMotifs, applyMotifBonus, MOTIF_BONUS,
} from './scoring'
import type { Maze, Trail, Walls } from './types'

function mazeWith(width: number, height: number, walls: Walls[]): Maze {
  return { width, height, walls, seed: 1, id: 1, start: { x: 0, y: 0 }, goal: { x: width - 1, y: height - 1 } }
}

const open: Walls = { up: false, down: false, left: false, right: false }
const closed: Walls = { up: true, down: true, left: true, right: true }

describe('scoring', () => {
  it('recordTraceComplete increments streak and best streak', () => {
    let s = createScoring(3)
    s = recordTraceComplete(s)
    expect(s.streak).toBe(1)
    expect(s.bestStreak).toBe(1)
    s = recordTraceComplete(s)
    expect(s.streak).toBe(2)
    expect(s.bestStreak).toBe(2)
  })

  it('recordReshuffleMiss loses a life and resets streak', () => {
    let s = createScoring(3)
    s = recordTraceComplete(s)
    s = recordTraceComplete(s)
    const { state, gameOver } = recordReshuffleMiss(s)
    expect(state.lives).toBe(2)
    expect(state.streak).toBe(0)
    expect(state.bestStreak).toBe(2)
    expect(gameOver).toBe(false)
  })

  it('game over when lives reach zero', () => {
    let s = createScoring(1)
    const { state, gameOver } = recordReshuffleMiss(s)
    expect(state.lives).toBe(0)
    expect(gameOver).toBe(true)
  })

  it('restoreLife caps at maxLives', () => {
    let s = createScoring(2)
    s = recordReshuffleMiss(s).state
    s = restoreLife(s)
    expect(s.lives).toBe(2)
    s = restoreLife(s)
    expect(s.lives).toBe(2)
  })

  it('resetScoring returns fresh state', () => {
    const s = resetScoring(5)
    expect(s).toEqual({ streak: 0, bestStreak: 0, lives: 5, maxLives: 5 })
  })

  it('applyMotifBonus adds one per motif', () => {
    let s = createScoring(3)
    s = applyMotifBonus(s, ['zigzag', 'loop'])
    expect(s.streak).toBe(2 * MOTIF_BONUS)
    expect(s.bestStreak).toBe(2 * MOTIF_BONUS)
  })
})

describe('detectMotifs', () => {
  it('detects zigzag on alternating-axis moves', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 9; i++) walls.push({ ...open })
    const maze = mazeWith(3, 3, walls)
    const trail: Trail = {
      path: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
      current: { x: 2, y: 1 },
      visited: new Set(['0,0', '1,0', '1,1', '2,1']),
      steps: 3,
    }
    expect(detectMotifs(trail, maze)).toContain('zigzag')
  })

  it('detects loop on revisited cell', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 9; i++) walls.push({ ...open })
    const maze = mazeWith(3, 3, walls)
    const trail: Trail = {
      path: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 }],
      current: { x: 0, y: 0 },
      visited: new Set(['0,0', '1,0', '1,1', '0,1']),
      steps: 4,
    }
    expect(detectMotifs(trail, maze)).toContain('loop')
  })

  it('detects fork on cell with 3+ open passages', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 9; i++) walls.push({ ...closed })
    walls[0] = { up: false, down: false, left: false, right: false } // 4 open
    const maze = mazeWith(3, 3, walls)
    const trail: Trail = {
      path: [{ x: 0, y: 0 }],
      current: { x: 0, y: 0 },
      visited: new Set(['0,0']),
      steps: 0,
    }
    expect(detectMotifs(trail, maze)).toContain('fork')
  })

  it('returns empty for straight path with no forks', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 9; i++) walls.push({ ...closed })
    walls[0] = { up: false, down: false, left: true, right: true }
    walls[1] = { up: false, down: false, left: true, right: true }
    walls[2] = { up: false, down: false, left: true, right: true }
    const maze = mazeWith(3, 3, walls)
    const trail: Trail = {
      path: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
      current: { x: 2, y: 0 },
      visited: new Set(['0,0', '1,0', '2,0']),
      steps: 2,
    }
    expect(detectMotifs(trail, maze)).toEqual([])
  })
})
