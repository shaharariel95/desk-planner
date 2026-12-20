import type { Monitor, MonitorSpec } from '../domain/model'
import data from './monitors.json'

export type CatalogueMonitor = MonitorSpec & { id: string; brand: string; model: string; source: string; checked: string; note?: string }

export const MONITORS = data as CatalogueMonitor[]
export const MAX_MONITORS = 4

/** A starting point for a custom entry: a common 24″ 1080p panel, with no stand figures (so the stand is flagged as assumed). */
export const CUSTOM_MONITOR: MonitorSpec = {
  label: 'Custom monitor',
  diagonalIn: 24,
  width: 54,
  panelHeight: 32,
  depthNoStand: 5,
  weightNoStand: 3.5,
  inputs: ['hdmi'],
  resolution: [1920, 1080],
  maxRefresh: 60,
  typicalWatts: 20,
}

export function monitorById(id: string): CatalogueMonitor | undefined {
  return MONITORS.find((m) => m.id === id)
}

export function resolveMonitorSpec(m: Monitor): MonitorSpec | null {
  if (m.catalogueId) {
    return monitorById(m.catalogueId) ?? null
  }
  return m.custom ?? null
}
