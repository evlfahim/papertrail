/** HUD: lives, streak, progress, stats. DOM-based, no core imports. */
import type { GameState, Stats } from '../core/types'

export interface HudElements {
  lives: HTMLElement
  streak: HTMLElement
  progress: HTMLElement
  traces: HTMLElement
  bestStreak: HTMLElement
  reshuffles: HTMLElement
  timeInMaze: HTMLElement
  status: HTMLElement
  motifs: HTMLElement
}

export function createHud(root: HTMLElement): HudElements {
  root.innerHTML = `
    <div class="hud-grid">
      <div class="hud-card"><span class="hud-label">Lives</span><span class="hud-value" id="hud-lives"></span></div>
      <div class="hud-card"><span class="hud-label">Streak</span><span class="hud-value" id="hud-streak"></span></div>
      <div class="hud-card"><span class="hud-label">Progress</span><span class="hud-value" id="hud-progress"></span></div>
    </div>
    <div class="hud-status" id="hud-status" role="status" aria-live="polite"></div>
    <div class="hud-motifs" id="hud-motifs" aria-label="Detected motifs"></div>
    <div class="hud-stats">
      <span>Traces <b id="hud-traces">0</b></span>
      <span>Best streak <b id="hud-best">0</b></span>
      <span>Reshuffles <b id="hud-reshuffles">0</b></span>
      <span>Time in maze <b id="hud-time">0:00</b></span>
    </div>
  `
  const q = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!
  return {
    lives: q('hud-lives'),
    streak: q('hud-streak'),
    progress: q('hud-progress'),
    traces: q('hud-traces'),
    bestStreak: q('hud-best'),
    reshuffles: q('hud-reshuffles'),
    timeInMaze: q('hud-time'),
    status: q('hud-status'),
    motifs: q('hud-motifs'),
  }
}

function fmtTime(ms: number): string {
  const s = Math.floor(ms / 1000)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r.toString().padStart(2, '0')}`
}

export function updateHud(els: HudElements, state: GameState, progress: number, stats: Stats, motifs: string[] = []): void {
  els.motifs.innerHTML = motifs.map((m) => `<span class="motif-badge">${m}</span>`).join('')
  els.lives.textContent = `${state.lives}/${state.maxLives}`
  els.streak.textContent = String(state.streak)
  els.progress.textContent = progress.toFixed(1)
  els.traces.textContent = String(stats.tracesCompleted)
  els.bestStreak.textContent = String(stats.bestStreak)
  els.reshuffles.textContent = String(stats.reshuffles)
  els.timeInMaze.textContent = fmtTime(stats.timeInMazeMs)
  els.status.textContent =
    state.phase === 'game-over' ? 'Game over — press R to restart'
    : state.phase === 'memory-flash' ? 'Memorize the maze…'
    : state.memoryMode ? 'Trace from memory'
    : 'Trace the trail to the goal'
}
