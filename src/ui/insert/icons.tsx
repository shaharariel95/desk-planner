import type { ReactNode } from 'react'
import type { InsertGroup } from './catalogue'

/** Each menu's icon is its own plan symbol, drawn as the plan draws it. */
const PATHS: Record<InsertGroup['id'], ReactNode> = {
  furniture: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1" />
      <rect x="7.5" y="5" width="9" height="4" rx="1" />
      <path d="M5 11.5h14" />
    </>
  ),
  openings: (
    <>
      <path d="M2 20h3M19 20h3" />
      <path d="M5 20V6" />
      <path d="M5 6a14 14 0 0 1 14 14" strokeDasharray="2 2" />
    </>
  ),
  services: (
    <>
      <path d="M4 20h16" />
      <path d="M6 20a6 6 0 0 1 12 0" />
      <path d="M10 14.5v-3M14 14.5v-3" />
    </>
  ),
  wall: (
    <>
      <rect x="3" y="4" width="18" height="16" />
      <rect x="7" y="8" width="10" height="8" />
    </>
  ),
  desk: (
    <>
      <rect x="3" y="8" width="18" height="11" rx="0.5" />
      <path d="M7 10.75h10" strokeWidth="2.5" />
      <circle cx="12" cy="21.5" r="1.5" />
    </>
  ),
}

export function InsertIcon({ group }: { group: InsertGroup['id'] }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="insert-icon">
      {PATHS[group]}
    </svg>
  )
}
