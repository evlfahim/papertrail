# PaperTrail

A browser idle/survival game where you trace a glowing paper trail through a maze that reshuffles as you play — memory and pattern recognition instead of passive number-ticking.

> Status: early (v0.1.0). Fully offline-first: single-page app, no accounts, no paid services, localStorage persistence.

## Why PaperTrail

Most idle games are passive number-tickers. PaperTrail adds an active loop: the maze reshuffles on a timer, the pattern flashes and hides, and you have to *remember* and *recognize* — not just watch counters climb.

| | PaperTrail | IdleFantasy | idle_master | Naios/idle | roseman/idle |
| --- | --- | --- | --- | --- | --- |
| Active memory / pattern recognition | ✅ flash-then-hide memory mode, motif streaks | ❌ passive skilling | ❌ passive | ❌ passive | ❌ passive |
| Offline, self-contained | ✅ no backend | ✅ | ✅ | ✅ | ✅ |
| Modular, testable core | ✅ pure TS, zero DOM deps | partial | partial | ✅ hot-reloadable | ✅ clean codebase |
| Idle accrual via timestamps | ✅ | ❌ | ❌ | ❌ | ❌ |
| Survival (reshuffle + lives) | ✅ | ❌ | ❌ | ❌ | ❌ |

## Features

- **Idle loop** — progress accrues from wall-clock time (timestamps, not `setInterval` drift), so backgrounded tabs still progress.
- **Survival** — the maze reshuffles on a timer; failing to follow the trail costs lives. Game over at 0 lives — press **R** to restart.
- **Memory mode** — the maze briefly flashes a corridor pattern, then hides it; trace from memory.
- **Pattern recognition** — recurring motifs (zigzag, loop, fork) in your trail award streak bonuses.
- **Stats dashboard** — traces completed, best memory streak, time-in-maze, reshuffle count.
- **Accessibility** — keyboard-only play, high-contrast theme, reduced-motion mode (toggles in the HUD; `Ctrl/Cmd+Shift+H` / `Ctrl/Cmd+Shift+M`).
- **Offline-first** — single-page app, no accounts, no paid services, localStorage persistence.
- **Pluggable core** — pure TypeScript engine (maze, trail, scoring, persistence) with zero DOM dependencies.

## Install and run

```bash
npm install
npm run dev      # start the dev server (Vite)
npm test         # run the Vitest suite
npm run build    # type-check + production build
npm run lint:a11y  # validate index.html accessibility
```

## How it plays

- **Trace** the trail from the maze start to the goal with arrow keys / WASD.
- **R** restarts after game over.
- HUD shows lives, streak, progress, and stats; high-contrast and reduced-motion toggles live in the header.

## Architecture

```
src/core/   Pure TypeScript engine — zero DOM dependencies
src/ui/     Thin browser shell (canvas renderer, HUD, controls, a11y)
```

| Module | Purpose |
| --- | --- |
| `types.ts` | `Maze`, `Trail`, `GameState`, `GameEvent`, `CoreAPI`, `InitOptions` |
| `core.ts` | `createCore` — the CoreAPI implementation composing all modules |
| `maze.ts` | Recursive-backtracker generator with deterministic seed support |
| `trail.ts` | Trail tracker (current cell, visited set, reshuffle detection) |
| `scoring.ts` | Streaks, lives, motif detection |
| `idle.ts` | Timestamp-delta idle accrual |
| `memory.ts` | Flash-then-hide state machine |
| `motifs.ts` | Zigzag/loop/fork detection |
| `survival.ts` | Reshuffle timer, lives, game-over/restart |
| `stats.ts` | Event folding into stats |
| `persistence.ts` | localStorage adapter with in-memory fallback |

## Plugin section: using `src/core` as a library

The core has no DOM, no globals, and no runtime dependencies — import it from any host (Electron, Obsidian, VS Code webview, a game shell, a test runner).

### API surface

```ts
interface CoreAPI {
  init(options?: InitOptions): GameState
  step(now: number): GameState
  move(dir: Direction): GameState
  restart(): GameState
  onEvent(handler: EventHandler): () => void   // returns an unsubscribe fn
}

interface InitOptions {
  seed?: number
  width?: number
  height?: number
  maxLives?: number
  memoryMode?: boolean
  now?: number
}
```

`step(now)` advances the engine to timestamp `now` (ms). Events are emitted through `onEvent` handlers — `trail-step`, `trace-complete`, `reshuffle`, `life-lost`, `streak-increment`, `memory-flash-start`, `memory-flash-end`, `game-over`, `restart`. `render` is intentionally left to the host: the core returns plain data (`GameState`), and the host draws it however it likes.

### Example host integration

```ts
import { createCore } from 'papertrail/core/core'
import type { GameEvent } from 'papertrail/core/types'

const core = createCore({
  seed: 42,
  width: 12,
  height: 12,
  maxLives: 3,
  memoryMode: true,
  reshuffleMs: 45_000,
})

// 1. subscribe to events (returns an unsubscribe fn)
const unsubscribe = core.onEvent((event: GameEvent) => {
  switch (event.type) {
    case 'trace-complete': console.log('trace done', event.steps, 'streak', event.streak); break
    case 'life-lost':      console.log('life lost', event.lives); break
    case 'game-over':      console.log('run over', event.stats); break
    case 'memory-flash-start': console.log('memorize', event.durationMs, 'ms'); break
  }
})

// 2. init
let state = core.init({ now: Date.now() })

// 3. step on a timer / input
function tick() {
  state = core.step(Date.now())
  // draw `state.maze` + `state.trail` yourself (canvas, SVG, DOM, terminal…)
}

// 4. move / restart
core.move('down')
core.restart()

// 5. teardown
unsubscribe()
```

The core persists state automatically via its `persistence` option (defaults to localStorage with an in-memory fallback). To persist manually, call `persistence.save(state)` with the `GameState` returned by `init`/`step`/`move`/`restart` — e.g. `const persistence = createPersistence(); persistence.save(state)`.

For a full-featured host, compose the modules directly — e.g. `tickIdle` for idle accrual, `tickMemory` for memory mode, `detectMotifsDetailed` for motif bonuses, `createPersistence` for save/load — and keep the UI layer thin.

## Testing

`npm test` runs the Vitest suite (`src/core/*.test.ts`). Tests are pure and deterministic (seeded mazes, injected timestamps) and do not touch the network or the filesystem.

## Screenshots

No screenshots yet — `docs/screenshots/` is empty. Drop PNGs there and reference them here (e.g. `![gameplay](docs/screenshots/gameplay.png)`).
