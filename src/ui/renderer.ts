/**
 * Canvas renderer for the maze + trail. Pure DOM/canvas, no core imports
 * beyond types.
 */
import type { Maze, Trail } from '../core/types'


export interface RenderOptions {
  cellSize?: number
  highContrast?: boolean
  reducedMotion?: boolean
  flash?: boolean
}

export function drawMaze(canvas: HTMLCanvasElement, maze: Maze, trail: Trail, opts: RenderOptions = {}): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const cell = opts.cellSize ?? Math.floor(Math.min(canvas.width / maze.width, canvas.height / maze.height))
  const originX = Math.floor((canvas.width - cell * maze.width) / 2)
  const originY = Math.floor((canvas.height - cell * maze.height) / 2)

  const bg = opts.highContrast ? '#000000' : '#0d0b1e'
  const wall = opts.highContrast ? '#ffffff' : '#3a3550'
  const trailColor = opts.highContrast ? '#ffe600' : '#7ef0c8'
  const startColor = opts.highContrast ? '#00ff88' : '#4ade80'
  const goalColor = opts.highContrast ? '#ff4fd8' : '#f472b6'

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Maze walls — dimmed while the pattern is hidden (memory mode)
  const hidden = opts.flash === false
  ctx.strokeStyle = wall
  ctx.globalAlpha = hidden ? 0.18 : 1
  ctx.lineWidth = Math.max(1, cell * 0.08)
  ctx.beginPath()
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const w = maze.walls[y * maze.width + x]
      const px = originX + x * cell
      const py = originY + y * cell
      if (w.up) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py) }
      if (w.left) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell) }
      if (w.down && y === maze.height - 1) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell) }
      if (w.right && x === maze.width - 1) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell) }
    }
  }
  // Interior edges: draw down/right walls where the neighbor doesn't draw them
  ctx.beginPath()
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const w = maze.walls[y * maze.width + x]
      const px = originX + x * cell
      const py = originY + y * cell
      if (w.down && y < maze.height - 1) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell) }
      if (w.right && x < maze.width - 1) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell) }
    }
  }
  ctx.stroke()
  ctx.globalAlpha = 1

  // Start / goal markers
  const drawMarker = (cx: number, cy: number, color: string, r: number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(originX + (cx + 0.5) * cell, originY + (cy + 0.5) * cell, r, 0, Math.PI * 2)
    ctx.fill()
  }
  drawMarker(maze.start.x, maze.start.y, startColor, cell * 0.22)
  drawMarker(maze.goal.x, maze.goal.y, goalColor, cell * 0.22)

  // Flash glow while the pattern is visible
  if (opts.flash) {
    ctx.save()
    ctx.strokeStyle = opts.highContrast ? '#ffe600' : '#7ef0c8'
    ctx.globalAlpha = 0.35
    ctx.lineWidth = Math.max(1, cell * 0.06)
    ctx.strokeRect(originX - 2, originY - 2, cell * maze.width + 4, cell * maze.height + 4)
    ctx.restore()
  }

  // Trail
  if (trail.path.length > 0) {
    ctx.strokeStyle = trailColor
    ctx.lineWidth = Math.max(2, cell * 0.28)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.shadowColor = trailColor
    ctx.shadowBlur = opts.reducedMotion ? 0 : cell * 0.5
    ctx.beginPath()
    trail.path.forEach((c, i) => {
      const px = originX + (c.x + 0.5) * cell
      const py = originY + (c.y + 0.5) * cell
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.stroke()
    ctx.shadowBlur = 0

    // Head marker
    const head = trail.current
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(originX + (head.x + 0.5) * cell, originY + (head.y + 0.5) * cell, cell * 0.16, 0, Math.PI * 2)
    ctx.fill()
  }

  // Visited-cell tint (subtle)
  ctx.fillStyle = opts.highContrast ? 'rgba(255,230,0,0.18)' : 'rgba(126,240,200,0.12)'
  for (const key of trail.visited) {
    const [x, y] = key.split(',').map(Number)
    ctx.fillRect(originX + x * cell + 1, originY + y * cell + 1, cell - 2, cell - 2)
  }
}

export function resizeCanvas(canvas: HTMLCanvasElement, width: number, height: number): void {
  const dpr = window.devicePixelRatio || 1
  canvas.width = width * dpr
  canvas.height = height * dpr
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const ctx = canvas.getContext('2d')
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}
