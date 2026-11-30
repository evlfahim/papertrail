import { describe, it, expect } from 'vitest'
import { createSurvival, tickSurvival, restartSurvival } from './survival'

describe('survival loop', () => {
  it('starts with full lives and zero reshuffles', () => {
    const s = createSurvival(3, 1000)
    expect(s.scoring.lives).toBe(3)
    expect(s.reshuffles).toBe(0)
    expect(s.gameOver).toBe(false)
  })

  it('does not reshuffle before the interval elapses', () => {
    const s = createSurvival(3, 0)
    const r = tickSurvival(s, 1000, 5000)
    expect(r.reshuffled).toBe(false)
    expect(r.state.reshuffles).toBe(0)
    expect(r.state.scoring.lives).toBe(3)
  })

  it('reshuffles on interval and decrements lives', () => {
    const s = createSurvival(3, 0)
    const r = tickSurvival(s, 5000, 5000)
    expect(r.reshuffled).toBe(true)
    expect(r.state.reshuffles).toBe(1)
    expect(r.state.scoring.lives).toBe(2)
    expect(r.state.scoring.streak).toBe(0)
  })

  it('loses a life per reshuffle and ends game at zero lives', () => {
    let s = createSurvival(2, 0)
    s = tickSurvival(s, 5000, 5000).state
    expect(s.scoring.lives).toBe(1)
    expect(s.gameOver).toBe(false)
    s = tickSurvival(s, 10000, 5000).state
    expect(s.scoring.lives).toBe(0)
    expect(s.gameOver).toBe(true)
  })

  it('does not reshuffle after game over', () => {
    let s = createSurvival(1, 0)
    s = tickSurvival(s, 5000, 5000).state
    expect(s.gameOver).toBe(true)
    const r = tickSurvival(s, 10000, 5000)
    expect(r.reshuffled).toBe(false)
    expect(r.state.reshuffles).toBe(1)
  })

  it('restart resets lives, reshuffles, and game-over flag', () => {
    let s = createSurvival(3, 0)
    s = tickSurvival(s, 5000, 5000).state
    s = tickSurvival(s, 10000, 5000).state
    const r = restartSurvival(3, 20000)
    expect(r.scoring.lives).toBe(3)
    expect(r.reshuffles).toBe(0)
    expect(r.gameOver).toBe(false)
    expect(r.lastReshuffleAt).toBe(20000)
    expect(r.mazeGeneratedAt).toBe(20000)
  })

  it('does not mutate the input state', () => {
    const s = createSurvival(3, 0)
    tickSurvival(s, 5000, 5000)
    expect(s.reshuffles).toBe(0)
    expect(s.scoring.lives).toBe(3)
  })
})
