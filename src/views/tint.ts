import type { CSSProperties } from 'react'

const PAPER = 0xfb
/** Share of the real colour, light enough for labels to stay readable even over black. */
const STRENGTH = 0.35

/** The light wash of a colour that the drawings use, so their lines and labels stay readable. */
export function washOf(hex: string): string {
  const mix = [1, 3, 5].map((at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * STRENGTH + PAPER * (1 - STRENGTH)))
  return `#${mix.map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

/** Sets `--tint`, which the drawings' stylesheets fill with in place of paper. */
export function tintStyle(hex: string | undefined): CSSProperties | undefined {
  return hex ? ({ '--tint': washOf(hex) } as CSSProperties) : undefined
}
