/**
 * Persistence adapter: save/load GameState via a Storage-like backend.
 * Falls back to an in-memory store when localStorage is unavailable
 * (SSR, private mode, tests). Pure, dependency-free.
 */

import type { GameState, Trail } from './types'

/** Minimal storage contract (matches the Web Storage API subset we use). */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const DEFAULT_STORAGE_KEY = 'papertrail:save'

/** Serializable shape of a Trail (Set -> array). */
export interface SerializedTrail extends Omit<Trail, 'visited'> {
  visited: string[]
}

export interface SerializedGameState extends Omit<GameState, 'trail'> {
  trail: SerializedTrail
}

export function serializeState(state: GameState): SerializedGameState {
  return {
    ...state,
    trail: {
      ...state.trail,
      visited: Array.from(state.trail.visited),
    },
  }
}

export function deserializeState(raw: SerializedGameState): GameState {
  return {
    ...raw,
    trail: {
      ...raw.trail,
      visited: new Set(raw.trail.visited),
    },
  }
}

/** In-memory fallback adapter. */
export class MemoryStorage implements StorageLike {
  private store = new Map<string, string>()
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value)
  }
  removeItem(key: string): void {
    this.store.delete(key)
  }
}

/** localStorage adapter with graceful fallback. */
export class LocalStorageAdapter implements StorageLike {
  private storage: StorageLike | null
  constructor(storage: StorageLike | null) {
    this.storage = storage
  }

  static detect(): StorageLike {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        // Probe: some environments expose localStorage but throw on use.
        const probe = '__papertrail_probe__'
        localStorage.setItem(probe, '1')
        localStorage.removeItem(probe)
        return localStorage
      }
    } catch {
      // fall through
    }
    return new MemoryStorage()
  }

  getItem(key: string): string | null {
    try {
      return this.storage ? this.storage.getItem(key) : null
    } catch {
      return null
    }
  }
  setItem(key: string, value: string): void {
    try {
      this.storage?.setItem(key, value)
    } catch {
      // quota / privacy errors are non-fatal
    }
  }
  removeItem(key: string): void {
    try {
      this.storage?.removeItem(key)
    } catch {
      // non-fatal
    }
  }
}

export interface Persistence {
  save(state: GameState, key?: string): boolean
  load(key?: string): GameState | null
  clear(key?: string): void
}

export function createPersistence(storage?: StorageLike, key: string = DEFAULT_STORAGE_KEY): Persistence {
  const backend = storage ?? new LocalStorageAdapter(LocalStorageAdapter.detect())
  return {
    save(state, k = key) {
      try {
        backend.setItem(k, JSON.stringify(serializeState(state)))
        return true
      } catch {
        return false
      }
    },
    load(k = key) {
      try {
        const raw = backend.getItem(k)
        if (!raw) return null
        const parsed = JSON.parse(raw) as SerializedGameState
        if (!parsed || !parsed.trail || !Array.isArray(parsed.trail.visited)) return null
        return deserializeState(parsed)
      } catch {
        return null
      }
    },
    clear(k = key) {
      try {
        backend.removeItem(k)
      } catch {
        // non-fatal
      }
    },
  }
}
