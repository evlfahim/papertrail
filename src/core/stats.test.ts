import { describe, it, expect } from 'vitest'
import { createStats, addTimeInMaze, applyEvent, applyEvents } from './stats'
import type { GameEvent } from './types'

describe('stats aggregation', () => {
  it('starts at zero', () => {
    expect(createStats()).toEqual({ tracesCompleted: 0, bestStreak: 0, reshuffles: 0, timeInMazeMs: 0 })
  })

  it('counts trace completions and tracks best streak', () => {
    let s = createStats()
    s = applyEvent(s, { type: 'trace-complete', steps: 10, streak: 2 })
    s = applyEvent(s, { type: 'trace-complete', steps: 8, streak: 1 })
    expect(s.tracesCompleted).toBe(2)
    expect(s.bestStreak).toBe(2)
  })

  it('updates best streak on streak-increment', () => {
    let s = createStats()
    s = applyEvent(s, { type: 'streak-increment', streak: 5 })
    s = applyEvent(s, { type: 'streak-increment', streak: 3 })
    expect(s.bestStreak).toBe(5)
  })

  it('counts reshuffles', () => {
    let s = createStats()
    s = applyEvent(s, { type: 'reshuffle', mazeId: 2, reason: 'timer' })
    s = applyEvent(s, { type: 'reshuffle', mazeId: 3, reason: 'miss' })
    expect(s.reshuffles).toBe(2)
  })

  it('resets on restart', () => {
    let s = createStats()
    s = applyEvent(s, { type: 'trace-complete', steps: 5, streak: 4 })
    s = applyEvent(s, { type: 'restart' })
    expect(s).toEqual(createStats())
  })

  it('adds time-in-maze and ignores non-positive deltas', () => {
    let s = createStats()
    s = addTimeInMaze(s, 1000)
    s = addTimeInMaze(s, -50)
    s = addTimeInMaze(s, 250)
    expect(s.timeInMazeMs).toBe(1250)
  })

  it('ignores unrelated events', () => {
    const s = createStats()
    const e: GameEvent = { type: 'trail-step', cell: { x: 0, y: 0 }, steps: 1 }
    expect(applyEvent(s, e)).toBe(s)
  })

  it('applies event batches in order', () => {
    const events: GameEvent[] = [
      { type: 'trace-complete', steps: 3, streak: 1 },
      { type: 'reshuffle', mazeId: 2, reason: 'timer' },
      { type: 'trace-complete', steps: 4, streak: 3 },
    ]
    const s = applyEvents(createStats(), events)
    expect(s.tracesCompleted).toBe(2)
    expect(s.bestStreak).toBe(3)
    expect(s.reshuffles).toBe(1)
  })
})
