import { describe, it, expect } from 'vitest'
import { detectMotifsDetailed, motifTypes } from './motifs'
import type { Maze, Trail, Walls } from './types'

function mazeWith(width: number, height: number, walls: Walls[]): Maze {
  return { width, height, walls, seed: 1, id: 1, start: { x: 0, y: 0 }, goal: { x: width - 1, y: height - 1 } }
}

const open: Walls = { up: false, down: false, left: false, right: false }
const closed: Walls = { up: true, down: true, left: true, right: true }

function trail(path: { x: number; y: number }[]): Trail {
  return {
    path,
    current: path[path.length - 1],
    visited: new Set(path.map((c) => `${c.x},${c.y}`)),
    steps: path.length - 1,
  }
}

describe('detectMotifsDetailed', () => {
  it('detects zigzag with position and length', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 16; i++) walls.push({ ...open })
    const maze = mazeWith(4, 4, walls)
    const t = trail([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }])
    const matches = detectMotifsDetailed(t, maze)
    const zz = matches.find((m) => m.motif === 'zigzag')
    expect(zz).toBeDefined()
    expect(zz!.length).toBe(4)
    expect(zz!.index).toBe(0)
  })

  it('reports longest zigzag run, not a shorter one', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 25; i++) walls.push({ ...open })
    const maze = mazeWith(5, 5, walls)
    // straight, then zigzag
    const t = trail([
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 },
      { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 4, y: 2 },
    ])
    const matches = detectMotifsDetailed(t, maze)
    const zz = matches.find((m) => m.motif === 'zigzag')
    expect(zz).toBeDefined()
    expect(zz!.length).toBe(5) // right,down,right,down,right (dirs[1..5])
    expect(zz!.index).toBe(1)
  })

  it('detects loop with revisit index', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 9; i++) walls.push({ ...open })
    const maze = mazeWith(3, 3, walls)
    const t = trail([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 }])
    const matches = detectMotifsDetailed(t, maze)
    const loop = matches.find((m) => m.motif === 'loop')
    expect(loop).toBeDefined()
    expect(loop!.index).toBe(4)
    expect(loop!.length).toBe(4)
  })

  it('detects fork with cell index', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 9; i++) walls.push({ ...closed })
    walls[0] = { up: false, down: false, left: false, right: false }
    const maze = mazeWith(3, 3, walls)
    const t = trail([{ x: 0, y: 0 }, { x: 1, y: 0 }])
    const matches = detectMotifsDetailed(t, maze)
    const fork = matches.find((m) => m.motif === 'fork')
    expect(fork).toBeDefined()
    expect(fork!.index).toBe(0)
  })

  it('returns empty for straight path with no forks', () => {
    const walls: Walls[] = []
    for (let i = 0; i < 9; i++) walls.push({ ...closed })
    walls[0] = { up: false, down: false, left: true, right: true }
    walls[1] = { up: false, down: false, left: true, right: true }
    walls[2] = { up: false, down: false, left: true, right: true }
    const maze = mazeWith(3, 3, walls)
    const t = trail([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }])
    expect(detectMotifsDetailed(t, maze)).toEqual([])
  })

  it('motifTypes dedupes', () => {
    const matches = [
      { motif: 'zigzag' as const, index: 0, length: 3 },
      { motif: 'loop' as const, index: 4, length: 4 },
      { motif: 'zigzag' as const, index: 0, length: 3 },
    ]
    expect(motifTypes(matches).sort()).toEqual(['loop', 'zigzag'])
  })
})
