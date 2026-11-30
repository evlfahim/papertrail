/**
 * Browser shell: wires the pure core (CoreAPI) to canvas rendering, HUD,
 * keyboard controls and a11y toggles. Thin — all game logic lives in src/core.
 */
import { createCore } from '../core/core'
import { createIdle, tickIdle } from '../core/idle'
import type { IdleState } from '../core/idle'
import type { CoreOptions } from '../core/core'
import type { GameEvent } from '../core/types'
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

  let progress = 0
  let lastMotifs: string[] = []
  let idle: IdleState = createIdle(now())

  const coreOptions: CoreOptions = {
    width: MAZE_W,
    height: MAZE_H,
    maxLives: MAX_LIVES,
    reshuffleMs: RESHUFFLE_MS,
    memoryMode: true,
    now,
  }
  const core = createCore(coreOptions)

  const unsubscribe = core.onEvent((event: GameEvent) => {
    if (event.type === 'trace-complete') {
      progress = 0
      lastMotifs = []
    }
    if (event.type === 'streak-increment' && event.motif) {
      lastMotifs = [event.motif]
    }
    if (event.type === 'memory-flash-start') {
      lastMotifs = []
    }
    if (event.type === 'memory-flash-end') {
      // pattern hidden — nothing extra to do; HUD/renderer read phase each frame
    }
  })

  let state = core.init({ now: now() })

  const detachControls = attachControls({
    onMove: (dir) => { state = core.move(dir) },
    onRestart: () => { state = core.restart() },
    enabled: () => true,
  })

  const fitCanvas = () => {
    const wrap = canvas.parentElement!
    const size = Math.min(wrap.clientWidth, 560)
    resizeCanvas(canvas, size, size)
  }
  fitCanvas()
  window.addEventListener('resize', fitCanvas)

  let raf = 0
  const loop = () => {
    const t = now()
    state = core.step(t)
    const tick = tickIdle(idle, t)
    idle = tick.state
    if (state.phase === 'playing' || state.phase === 'memory-flash') progress += tick.progress
    updateHud(hud, state, progress, state.stats, lastMotifs)
    drawMaze(canvas, state.maze, state.trail, {
      highContrast: a11y.isHighContrast(),
      reducedMotion: a11y.isReducedMotion(),
      flash: state.memoryMode ? state.phase === 'memory-flash' : undefined,
    })
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  return () => {
    cancelAnimationFrame(raf)
    detachControls()
    unsubscribe()
    a11y.destroy()
    window.removeEventListener('resize', fitCanvas)
  }
}
