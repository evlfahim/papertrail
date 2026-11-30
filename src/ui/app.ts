/**
 * Browser shell: wires the pure core engine to canvas + DOM.
 * Keyboard-only play, localStorage persistence, idle accrual via timestamps.
 */
import { generateMaze } from '../core/maze'
import { createTrail, moveTrail, isAtGoal } from '../core/trail'
import {
  recordTraceComplete, applyMotifBonus,
} from '../core/scoring'
import { detectMotifsDetailed, motifTypes } from '../core/motifs'
import type { ScoringState } from '../core/scoring'
import { createIdle, tickIdle } from '../core/idle'
import { createSurvival, tickSurvival, restartSurvival } from '../core/survival'
import type { SurvivalState } from '../core/survival'
import type { IdleState } from '../core/idle'
import { createPersistence } from '../core/persistence'
import { createStats, applyEvent, addTimeInMaze } from '../core/stats'
import type { GameState, Stats, Direction, Maze, Trail } from '../core/types'
import { drawMaze, resizeCanvas } from './renderer'
import { createHud, updateHud } from './hud'
import { attachControls } from './controls'
import { createA11yControls } from './a11y'

const MAZE_W = 12
const MAZE_H = 12
const MAX_LIVES = 3
const RESHUFFLE_MS = 45_000

export interface AppOptions {
  root: HTMLElement
  now?: () => number
}

export function startApp(opts: AppOptions): () => void {
  const now = opts.now ?? (() => Date.now())
  const persistence = createPersistence()

  // DOM scaffold
  opts.root.innerHTML = `
    <main class="app">
      <header class="app-header">
        <h1>PaperTrail</h1>
        <p class="tagline">Trace the glowing trail. Don't get lost.</p>
        <div class="a11y-slot"></div>
      </header>
      <section class="game-area">
        <div class="canvas-wrap"><canvas id="maze-canvas" aria-label="Maze" role="img"></canvas></div>
        <aside class="side">
          <div id="hud"></div>
          <div class="controls-help">
            <p><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move</p>
            <p><kbd>R</kbd> restart</p>
          </div>
        </aside>
      </section>
    </main>
  `
  const canvas = opts.root.querySelector<HTMLCanvasElement>('#maze-canvas')!
  const hudRoot = opts.root.querySelector<HTMLElement>('#hud')!
  const hud = createHud(hudRoot)
  const a11ySlot = opts.root.querySelector<HTMLElement>('.a11y-slot')!
  const a11y = createA11yControls({ root: a11ySlot })

  // Game state
  let maze: Maze = generateMaze(MAZE_W, MAZE_H, Math.floor(Math.random() * 1e9), 1)
  let trail: Trail = createTrail(maze)
  let survival: SurvivalState = createSurvival(MAX_LIVES, now())
  let scoring: ScoringState = survival.scoring
  let idle: IdleState = createIdle(now())
  let stats: Stats = createStats()
  let phase: GameState['phase'] = 'playing'
  let mazeId = 1
  let progress = 0
  let lastMotifs: string[] = []

  const buildState = (): GameState => ({
    maze, trail, phase,
    lives: scoring.lives, maxLives: scoring.maxLives,
    streak: scoring.streak,
    reshuffleCount: stats.reshuffles,
    memoryMode: false,
    lastReshuffleAt: survival.lastReshuffleAt, mazeGeneratedAt: survival.mazeGeneratedAt,
    stats: { ...stats },
  })

  const save = () => persistence.save(buildState())

  const reshuffle = () => {
    mazeId += 1
    maze = generateMaze(MAZE_W, MAZE_H, Math.floor(Math.random() * 1e9), mazeId)
    trail = createTrail(maze)
    const r = tickSurvival(survival, now(), RESHUFFLE_MS)
    survival = r.state
    scoring = survival.scoring
    stats = applyEvent(stats, { type: 'reshuffle', mazeId, reason: 'timer' })
    if (survival.gameOver) phase = 'game-over'
    save()
  }

  const restart = () => {
    mazeId += 1
    maze = generateMaze(MAZE_W, MAZE_H, Math.floor(Math.random() * 1e9), mazeId)
    trail = createTrail(maze)
    survival = restartSurvival(MAX_LIVES, now())
    scoring = survival.scoring
    stats = applyEvent(stats, { type: 'restart' })
    phase = 'playing'
    idle = createIdle(now())
    progress = 0
    save()
  }

  const move = (dir: Direction) => {
    if (phase !== 'playing') return
    const next = moveTrail(trail, maze, dir)
    if (next === trail) return
    trail = next
    if (isAtGoal(trail, maze)) {
      const motifMatches = detectMotifsDetailed(trail, maze)
      const motifs = motifTypes(motifMatches)
      lastMotifs = motifs
      scoring = recordTraceComplete(scoring)
      scoring = applyMotifBonus(scoring, motifs)
      survival = { ...survival, scoring }
      stats = applyEvent(stats, { type: 'trace-complete', steps: trail.steps, streak: scoring.bestStreak })
      // New maze after a completed trace
      mazeId += 1
      maze = generateMaze(MAZE_W, MAZE_H, Math.floor(Math.random() * 1e9), mazeId)
      trail = createTrail(maze)
      survival = { ...survival, mazeGeneratedAt: now() }
      save()
    }
  }

  const detachControls = attachControls({
    onMove: move,
    onRestart: restart,
    enabled: () => true,
  })

  // Canvas sizing
  const fitCanvas = () => {
    const wrap = canvas.parentElement!
    const size = Math.min(wrap.clientWidth, 560)
    resizeCanvas(canvas, size, size)
  }
  fitCanvas()
  window.addEventListener('resize', fitCanvas)

  // Main loop (timestamp-driven; idle accrual uses wall-clock delta)
  let raf = 0
  const loop = () => {
    const t = now()
    const tick = tickIdle(idle, t)
    idle = tick.state
    progress += tick.progress
    stats = addTimeInMaze(stats, tick.elapsedMs)
    if (phase === 'playing' && t - survival.lastReshuffleAt >= RESHUFFLE_MS) reshuffle()
    const state = buildState()
    updateHud(hud, state, progress, stats, lastMotifs)
    drawMaze(canvas, maze, trail, { highContrast: a11y.isHighContrast(), reducedMotion: a11y.isReducedMotion() })
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  // Restore persisted stats (best streak) on load
  const saved = persistence.load()
  if (saved && saved.stats) {
    stats = { ...stats, bestStreak: Math.max(stats.bestStreak, saved.stats.bestStreak) }
  }

  return () => {
    cancelAnimationFrame(raf)
    detachControls()
    a11y.destroy()
    window.removeEventListener('resize', fitCanvas)
    save()
  }
}
