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

(Imports shown as `papertrail/core/*`; in-repo, use the relative paths `./src/core/*`.)

```ts
import { generateMaze } from 'papertrail/core/maze'
import { createTrail, moveTrail, isAtGoal } from 'papertrail/core/trail'
import { createSurvival, tickSurvival } from 'papertrail/core/survival'
import { createStats, applyEvent } from 'papertrail/core/stats'
import { createPersistence } from 'papertrail/core/persistence'

// 1. init
const maze = generateMaze(12, 12, 42, 1)
let trail = createTrail(maze)
let survival = createSurvival(3, Date.now())
let stats = createStats()
const persistence = createPersistence()

// 2. subscribe to events
const unsubscribe = (event) => {
  stats = applyEvent(stats, event)
  if (event.type === 'game-over') console.log('run over', event.stats)
}

// 3. step on a timer / input
function step(now: number) {
  const result = tickSurvival(survival, now, 45_000)
  survival = result.state
  if (result.reshuffled) { /* regenerate maze, reset trail */ }
}

// 4. render: draw `maze` + `trail` yourself (canvas, SVG, DOM, terminal…)

// 5. persist on unload
persistence.save(/* serializable GameState */)
```

For a full-featured host, compose the modules directly — e.g. `tickIdle` for idle accrual, `tickMemory` for memory mode, `detectMotifsDetailed` for motif bonuses, `createPersistence` for save/load — and keep the UI layer thin.

## Testing

`npm test` runs the Vitest suite (`src/core/*.test.ts`). Tests are pure and deterministic (seeded mazes, injected timestamps) and do not touch the network or the filesystem.
