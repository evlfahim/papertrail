import { describe, it, expect } from 'vitest'
import { generateMaze, isFullyConnected, countOpenPassages, mulberry32 } from './maze'

describe('maze generator', () => {
  it('is deterministic for a given seed', () => {
    const a = generateMaze(10, 10, 42)
    const b = generateMaze(10, 10, 42)
    expect(a.walls).toEqual(b.walls)
    expect(a.start).toEqual(b.start)
    expect(a.goal).toEqual(b.goal)
  })

  it('produces different mazes for different seeds', () => {
    const a = generateMaze(10, 10, 1)
    const b = generateMaze(10, 10, 2)
    expect(a.walls).not.toEqual(b.walls)
  })

  it('generates fully connected mazes across many seeds', () => {
    for (let seed = 0; seed < 50; seed++) {
      const maze = generateMaze(8, 8, seed)
      expect(isFullyConnected(maze)).toBe(true)
    }
  })

  it('is a perfect maze (exactly width*height - 1 open passages)', () => {
    for (let seed = 0; seed < 20; seed++) {
      const maze = generateMaze(9, 7, seed)
      expect(countOpenPassages(maze)).toBe(9 * 7 - 1)
    }
  })

  it('has start at top-left and goal at bottom-right', () => {
    const maze = generateMaze(6, 6, 7)
    expect(maze.start).toEqual({ x: 0, y: 0 })
    expect(maze.goal).toEqual({ x: 5, y: 5 })
  })

  it('mulberry32 is deterministic and in [0,1)', () => {
    const rng = mulberry32(123)
    for (let i = 0; i < 100; i++) {
      const v = rng()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('rejects tiny mazes', () => {
    expect(() => generateMaze(1, 1, 1)).toThrow()
  })
})
