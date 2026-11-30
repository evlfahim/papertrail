# PaperTrail

> PaperTrail is a browser idle/survival game where you trace a glowing paper trail through a maze that reshuffles as you play, forcing memory and pattern recognition instead of passive number-ticking.

Task: PaperTrail: browser idle/survival where you trace a paper trail through a shifting maze; better than generic idle games by adding memory and pattern recognition #game #web _(idea from Jarvis)_

## Why it is better than what exists
- tristinbaker/IdleFantasy (554 stars): adds active memory/pattern-recognition loops instead of pure passive skilling
- jshackles/idle_master (1564 stars): self-contained, no external service dependencies, runs fully offline
- Naios/idle (213 stars): hot-reloadable, modular core logic separated from UI
- roseman/idle (53 stars): modern, clean, testable codebase instead of a snapshot of WIP UI

## Features
- Idle loop: trail progress accrues over time even when tab is backgrounded (via timestamps, not setInterval drift)
- Survival mechanic: maze reshuffles on a timer; failing to follow the trail costs lives
- Memory mode: maze briefly flashes a pattern of corridors, then hides it; player must trace from memory
- Pattern recognition: recurring corridor motifs (zigzag, loop, fork) reward streaks and unlock cosmetic trail styles
- Offline-first: single-page app, no accounts, no paid services, localStorage persistence
- Pluggable core: pure TypeScript game engine (maze gen, trail logic, scoring) with zero DOM dependencies
- Accessibility: keyboard-only play, high-contrast trail, reduced-motion mode
- Stats dashboard: traces completed, best memory streak, time-in-maze, reshuffle count

## Stack
TypeScript + Vite + plain Canvas/DOM rendering, Vitest for tests, no backend

## Becoming a plugin
Core engine lives in src/core/ as a dependency-free module (maze, trail, scoring, persistence); the browser UI is a thin shell over it. To wrap as a plugin, import the core and expose a small API (init/step/render/onEvent) to any host (Electron, Obsidian, VS Code webview, or a game shell); the UI layer can be swapped or omitted entirely.

## Steps
- [x] 1. Scaffold project: npm create vite@latest papertrail -- --template vanilla-ts; add vitest and typescript; run npm test to confirm the harness passes
- [x] 2. Define core types in src/core/types.ts (Maze, Trail, GameState, Events) and export them; add a smoke test importing them
- [x] 3. Implement maze generator in src/core/maze.ts (recursive backtracker) with deterministic seed support; test that generated mazes are fully connected
- [x] 4. Implement trail tracker in src/core/trail.ts (current cell, visited set, reshuffle detection); test trail progression and reset-on-reshuffle
- [x] 5. Implement scoring/memory logic in src/core/scoring.ts (streaks, pattern motifs, lives); test streak increments and life loss on reshuffle miss
- [x] 6. Implement idle tick in src/core/idle.ts using timestamp delta (not frame count); test that elapsed time accrues progress across simulated background gaps
- [x] 7. Add localStorage persistence adapter in src/core/persistence.ts with an in-memory fallback; test save/load round-trip
- [x] 8. Build the browser shell in src/ui/ (canvas maze renderer, trail overlay, HUD, keyboard controls) consuming the core; verify it runs with npm run dev
- [x] 9. Add memory mode: flash-then-hide corridor pattern with configurable duration; test the flash/hide state machine in core
- [x] 10. Add pattern-recognition motifs: detect zigzag/loop/fork sequences in the trail and award streak bonuses; test motif detection on known sequences
- [x] 11. Add survival loop: reshuffle timer, lives, game-over/restart flow; test lives decrement and restart reset
- [x] 12. Add stats dashboard (traces, best streak, reshuffles, time-in-maze) fed by core events; test the aggregation logic
- [x] 13. Add accessibility pass: keyboard-only play, high-contrast theme, reduced-motion toggle; verify via manual checklist and a11y lint
- [x] 14. Write README with run instructions (npm install, npm run dev, npm test) and plugin section: how to import src/core, the init/step/render/onEvent API, and an example host integration
- [x] 15. Implement the CoreAPI (createCore/init/step/onEvent) in src/core and wire the UI to it; fix the README example (onEvent call, persistence.save argument)
- [ ] 16. Instantiate memory mode in src/ui/app.ts (flash/hide phase, HUD branch, memory-flash events)
- [ ] 17. Emit real events (streak-increment, life-lost, memory-flash-*, trace-complete with current streak) and fold them into stats
- [ ] 18. Gate idle/time-in-maze accrual on phase==='playing' and restore full saved state (lives, streak, reshuffleCount, time-in-maze) on load
