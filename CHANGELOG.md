# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-11-30

First public-ish release: a fully offline-first browser idle/survival game with a pluggable pure-TypeScript core.

### Added
- Idle loop with timestamp-delta accrual (backgrounded tabs still progress).
- Survival mechanic: maze reshuffles on a timer; failing to follow the trail costs lives; game-over/restart flow.
- Memory mode: flash-then-hide corridor pattern with configurable duration.
- Pattern recognition: zigzag/loop/fork motifs award streak bonuses.
- Stats dashboard: traces completed, best memory streak, time-in-maze, reshuffle count.
- Accessibility: keyboard-only play, high-contrast theme, reduced-motion mode.
- Offline-first single-page app with localStorage persistence (in-memory fallback).
- Pure TypeScript core (`src/core/`) with zero DOM dependencies: maze generator (deterministic seed), trail tracker, scoring, idle, memory, motifs, survival, stats, persistence.
- CoreAPI (`createCore` / `init` / `step` / `move` / `restart` / `onEvent`) for plugin-style host integration.
- Vitest suite (deterministic, seeded, no network/filesystem).
