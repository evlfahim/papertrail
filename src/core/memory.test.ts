import { describe, it, expect } from 'vitest'
import { createMemory, startFlash, tickMemory, resetMemory, isFlashing, DEFAULT_FLASH_DURATION_MS } from './memory'

describe('memory state machine', () => {
  it('starts idle with configurable duration', () => {
    const s = createMemory(5000)
    expect(s.phase).toBe('idle')
    expect(s.durationMs).toBe(5000)
    expect(createMemory().durationMs).toBe(DEFAULT_FLASH_DURATION_MS)
  })

  it('startFlash transitions idle -> flashing', () => {
    const s = startFlash(createMemory(1000), 100)
    expect(s.phase).toBe('flashing')
    expect(s.flashStartAt).toBe(100)
    expect(isFlashing(s)).toBe(true)
  })

  it('startFlash is a no-op while already flashing', () => {
    const s1 = startFlash(createMemory(1000), 100)
    const s2 = startFlash(s1, 500)
    expect(s2.flashStartAt).toBe(100)
  })

  it('tick hides the pattern after the duration elapses', () => {
    const s1 = startFlash(createMemory(1000), 100)
    const r = tickMemory(s1, 1100)
    expect(r.event).toBe('flash-end')
    expect(r.state.phase).toBe('hidden')
    expect(r.state.hiddenSince).toBe(1100)
    expect(r.state.flashCount).toBe(1)
    expect(isFlashing(r.state)).toBe(false)
  })

  it('tick before duration keeps flashing', () => {
    const s1 = startFlash(createMemory(1000), 100)
    const r = tickMemory(s1, 1099)
    expect(r.event).toBeNull()
    expect(r.state.phase).toBe('flashing')
  })

  it('hidden state is stable across ticks', () => {
    const s1 = startFlash(createMemory(100), 0)
    const r1 = tickMemory(s1, 100)
    const r2 = tickMemory(r1.state, 500)
    expect(r2.event).toBeNull()
    expect(r2.state.phase).toBe('hidden')
    expect(r2.state.flashCount).toBe(1)
  })

  it('resetMemory returns to idle', () => {
    const s1 = startFlash(createMemory(100), 0)
    const r = tickMemory(s1, 100)
    const reset = resetMemory(r.state)
    expect(reset.phase).toBe('idle')
    expect(reset.flashCount).toBe(1)
  })

  it('clamps negative duration to zero', () => {
    const s = createMemory(-50)
    expect(s.durationMs).toBe(0)
    const r = tickMemory(startFlash(s, 10), 10)
    expect(r.event).toBe('flash-end')
  })
})
