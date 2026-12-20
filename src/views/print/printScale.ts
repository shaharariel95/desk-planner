import { ELEVATION_MARGIN, PRINT_PLAN_MARGIN } from '../margins'

export interface SizeMm {
  width: number
  height: number
}

export const PRINTABLE_MM: SizeMm = { width: 180, height: 249 }
export const ELEVATION_CELL_MM: SizeMm = { width: 88, height: 110 }
export const SCALES = [20, 25, 50]

export type PrintScale = { scale: number; toScale: true } | { scale: number; toScale: false }

export function mmFor(cm: number, scale: number): number {
  return (cm * 10) / scale
}

export function printScale(drawingCm: SizeMm, area: SizeMm = PRINTABLE_MM): PrintScale {
  for (const scale of SCALES) {
    if (mmFor(drawingCm.width, scale) <= area.width && mmFor(drawingCm.height, scale) <= area.height) {
      return { scale, toScale: true }
    }
  }
  const fit = Math.max((drawingCm.width * 10) / area.width, (drawingCm.height * 10) / area.height)
  return { scale: Math.ceil(fit), toScale: false }
}

export function planDrawingCm(room: { width: number; depth: number }): SizeMm {
  return { width: room.width + 2 * PRINT_PLAN_MARGIN, height: room.depth + 2 * PRINT_PLAN_MARGIN }
}

export function elevationDrawingCm(length: number, height: number): SizeMm {
  return { width: length + ELEVATION_MARGIN * 1.5, height: height + ELEVATION_MARGIN * 1.5 }
}

export function sizeAt(drawingCm: SizeMm, scale: number): { width: string; height: string } {
  return { width: `${mmFor(drawingCm.width, scale)}mm`, height: `${mmFor(drawingCm.height, scale)}mm` }
}
