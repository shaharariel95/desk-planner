import { useSyncExternalStore } from 'react'

type ElevationModule = typeof import('./ElevationView')

let loaded: ElevationModule | null = null
let pending: Promise<ElevationModule> | null = null
const listeners = new Set<() => void>()

/** Starts loading the elevation drawings once; later calls share the same load. */
export function loadElevation(): Promise<ElevationModule> {
  if (!pending) {
    pending = import('./ElevationView').then(
      (m) => {
        loaded = m
        listeners.forEach((l) => l())
        return m
      },
      (error: unknown) => {
        pending = null
        throw error
      },
    )
  }
  return pending
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The module once loaded, or null; it never starts the load, so a print can draw synchronously after a preload. */
export function useElevationModule(): ElevationModule | null {
  return useSyncExternalStore(subscribe, () => loaded)
}
