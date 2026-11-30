/** Keyboard controls: arrows/WASD move the trail, R restarts. */
import type { Direction } from '../core/types'

export type MoveHandler = (dir: Direction) => void
export type RestartHandler = () => void

const KEY_MAP: Record<string, Direction> = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
}

export function attachControls(opts: {
  onMove: MoveHandler
  onRestart: RestartHandler
  enabled?: () => boolean
}): () => void {
  const handler = (e: KeyboardEvent) => {
    if (opts.enabled && !opts.enabled()) return
    const dir = KEY_MAP[e.key]
    if (dir) {
      e.preventDefault()
      opts.onMove(dir)
      return
    }
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault()
      opts.onRestart()
    }
  }
  window.addEventListener('keydown', handler)
  return () => window.removeEventListener('keydown', handler)
}
