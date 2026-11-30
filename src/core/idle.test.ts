import { describe, it, expect } from 'vitest'
import { createIdle, tickIdle, progressFor, DEFAULT_PROGRESS_PER_SEC } from './idle'

describe('idle tick', () => {
  it('accrues progress across a simulated background gap', () => {
    let s = createIdle(1000)
    // simulate 60s gap (tab backgrounded)
    const r = tickIdle(s, 61_000)
    expect(r.elapsedMs).toBe(60_000)
    expect(r.progress).toBeCloseTo(60 * DEFAULT_PROGRESS_PER_SEC)
    expect(r.state.totalElapsedMs).toBe(60_000)
    expect(r.state.totalProgress).toBeCloseTo(60)
  })

  it('accumulates across multiple ticks', () => {
    let s = createIdle(0)
    s = tickIdle(s, 1000).state
    s = tickIdle(s, 3000).state
    s = tickIdle(s, 10_000).state
    expect(s.totalElapsedMs).toBe(10_000)
    expect(s.totalProgress).toBeCloseTo(10)
  })

  it('clamps negative elapsed (clock skew) to zero', () => {
    const s = createIdle(5000)
    const r = tickIdle(s, 4000)
    expect(r.elapsedMs).toBe(0)
    expect(r.progress).toBe(0)
    expect(r.state.lastTickAt).toBe(4000)
  })

  it('respects custom progress rate', () => {
    const s = createIdle(0)
    const r = tickIdle(s, 2000, 2.5)
    expect(r.progress).toBeCloseTo(5)
  })

  it('progressFor is pure and clamps negatives', () => {
    expect(progressFor(1500, 2)).toBeCloseTo(3)
    expect(progressFor(-100)).toBe(0)
  })

  it('does not mutate the input state', () => {
    const s = createIdle(0)
    tickIdle(s, 1000)
    expect(s.totalElapsedMs).toBe(0)
    expect(s.lastTickAt).toBe(0)
  })
})
