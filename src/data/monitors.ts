import type { Monitor, MonitorSpec } from '../domain/model'
import data from './monitors.json'

export type CatalogueMonitor = MonitorSpec & { id: string; brand: string; model: string; source: string; checked: string; note?: string }

export const MONITORS = data as CatalogueMonitor[]

export function monitorById(id: string): CatalogueMonitor | undefined {
  return MONITORS.find((m) => m.id === id)
}

export function resolveMonitorSpec(m: Monitor): MonitorSpec | null {
  if (m.catalogueId) {
    return monitorById(m.catalogueId) ?? null
  }
  return m.custom ?? null
}
