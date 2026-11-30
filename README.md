# PaperTrail

A browser idle/survival game where you trace a glowing paper trail through a maze that reshuffles as you play — memory and pattern recognition instead of passive number-ticking.

## Run it

```bash
npm install
npm run dev      # start the dev server (Vite)
npm test         # run the Vitest suite
npm run build    # type-check + production build
npm run lint:a11y  # validate index.html accessibility
```

No backend, no accounts, no paid services. Fully offline-first: single-page app with localStorage persistence.

## How it plays

- **Trace** the trail from the maze start to the goal with arrow keys / WASD.
- **Idle accrual**: progress accrues from wall-clock time (timestamps, not `setInterval` drift), so backgrounded tabs still progress.
- **Survival**: the maze reshuffles on a timer; failing to follow the trail costs lives. Game over at 0 lives — press **R** to restart.
- **Memory mode**: the maze briefly flashes a corridor pattern, then hides it; trace from memory.
- **Pattern recognition**: recurring motifs (zigzag, loop, fork) in your trail award streak bonuses.
- **Stats dashboard**: traces completed, best memory streak, time-in-maze, reshuffle count.
- **Accessibility**: keyboard-only play, high-contrast theme, reduced-motion mode (toggles in the HUD; `Ctrl/Cmd+Shift+H` / `Ctrl/Cmd+Shift+M`).

## Architecture

```
src/core/   Pure TypeScript engine — zero DOM dependencies
src/ui/     Thin browser shell (canvas renderer, HUD, controls, a11y)
```

The core is a dependency-free module you can import anywhere. The UI is a thin shell over it and can be swapped or omitted entirely.

### Core modules

| Module | Purpose |
| --- | --- |
| `types.ts` | `Maze`, `Trail`, `GameState`, `GameEvent`, `CoreAPI`, `InitOptions` |
| `core.ts` | `createCore` — the CoreAPI implementation composing all modules |
| `maze.ts` | Recursive-backtracker generator with deterministic seed support (`generateMaze`, `isFullyConnected`, `countOpenPassages`) |
| `trail.ts` | Trail tracker (`createTrail`, `moveTrail`, `canMove`, `isAtGoal`, `hasLoop`, `isStale`, `resetTrail`) |
| `scoring.ts` | Streaks, lives, motif detection (`createScoring`, `recordTraceComplete`, `recordReshuffleMiss`, `applyMotifBonus`) |
| `idle.ts` | Timestamp-delta idle accrual (`createIdle`, `tickIdle`, `progressFor`) |
| `memory.ts` | Flash-then-hide state machine (`createMemory`, `startFlash`, `tickMemory`, `resetMemory`, `isFlashing`) |
| `motifs.ts` | Zigzag/loop/fork detection with positions (`detectMotifsDetailed`, `motifTypes`) |
| `survival.ts` | Reshuffle timer, lives, game-over/restart (`createSurvival`, `tickSurvival`, `restartSurvival`, `noteTraceComplete`) |
| `stats.ts` | Event folding into stats (`createStats`, `addTimeInMaze`, `applyEvent`, `applyEvents`) |
| `persistence.ts` | localStorage adapter with in-memory fallback (`createPersistence`, `MemoryStorage`, `LocalStorageAdapter`) |

## Plugin section: using `src/core` as a library

The core has no DOM, no globals, and no runtime dependencies — import it from any host (Electron, Obsidian, VS Code webview, a game shell, a test runner).

### API surface

The public contract (see `src/core/types.ts`):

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

The core ships a single `createCore` factory that composes maze, trail, scoring, survival, memory, idle, stats and persistence. The host drives it with `init`/`step`/`move`/`restart` and subscribes to events via `onEvent`:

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
