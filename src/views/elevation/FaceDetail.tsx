import type { ReactNode } from 'react'
import { INSET, MIN_DETAIL_CM } from '../plan/ItemDetail'
import type { ElevationSymbol } from './elevationSymbolFor'

const OPEN_LAPTOP_MIN_W = 10

/** The drawable area of a w × h face, INSET in from each edge; y runs down from the top. */
interface Area {
  w: number
  h: number
  l: number
  r: number
  t: number
  b: number
  iw: number
  ih: number
}

function areaOf(w: number, h: number): Area {
  return { w, h, l: INSET, r: w - INSET, t: INSET, b: h - INSET, iw: w - 2 * INSET, ih: h - 2 * INSET }
}

function carcass(a: Area): { k: number; node: ReactNode } {
  const k = Math.max(INSET, Math.min(2, a.w / 4, a.h / 4))
  return { k, node: <rect key="carcass" x={k} y={k} width={a.w - 2 * k} height={a.h - 2 * k} /> }
}

function hline(key: string, y: number, x1: number, x2: number): ReactNode {
  return <line key={key} x1={x1} y1={y} x2={x2} y2={y} />
}

function withPlinth(a: Area): ReactNode[] {
  const { k, node } = carcass(a)
  return [node, hline('plinth', a.h - k - Math.min(8, a.ih * 0.08), k, a.w - k)]
}

function inner(a: Area, bezel: number): ReactNode {
  return <rect x={a.l + bezel} y={a.t + bezel} width={a.iw - 2 * bezel} height={a.ih - 2 * bezel} />
}

const DRAW: Record<ElevationSymbol, (a: Area) => ReactNode> = {
  tower: (a) => {
    const r = Math.min(1.2, a.iw * 0.1, a.ih * 0.08)
    return (
      <>
        {carcass(a).node}
        <circle cx={a.w / 2} cy={a.t + Math.max(r, Math.min(5, a.ih * 0.1))} r={r} />
      </>
    )
  },
  mini: (a) => (
    <>
      {[0.15, 0.25, 0.35].map((f) => (
        <line key={f} x1={a.l + a.iw * f} y1={a.t + a.ih * 0.25} x2={a.l + a.iw * f} y2={a.b - a.ih * 0.25} />
      ))}
      <circle cx={a.l + a.iw * 0.8} cy={a.t + a.ih / 2} r={Math.min(1, a.iw * 0.08, a.ih * 0.2)} />
    </>
  ),
  laptop: (a) => {
    if (a.w < OPEN_LAPTOP_MIN_W) {
      return null
    }
    const base = a.b - Math.min(2, a.ih * 0.1)
    const gap = Math.min(1, a.ih * 0.05)
    const lid = { x: a.l + a.iw * 0.05, y: a.t, width: a.iw * 0.9, height: base - gap - a.t }
    const bezel = Math.min(1.5, lid.width * 0.05, lid.height * 0.05)
    return (
      <>
        <rect {...lid} />
        <rect x={lid.x + bezel} y={lid.y + bezel} width={lid.width - 2 * bezel} height={lid.height - 2 * bezel} />
        {hline('base', base, a.l, a.r)}
      </>
    )
  },
  'monitor-panel': (a) => inner(a, Math.min(1.5, a.iw * 0.05, a.ih * 0.08)),
  chair: (a) => <rect x={a.l} y={a.t} width={a.iw} height={Math.min(6, a.ih * 0.15)} rx={Math.min(2, a.ih * 0.05)} />,
  'under-desk': (a) => carcass(a).node,
  bookshelf: (a) => <>{withPlinth(a)}</>,
  'drawer-unit': (a) => <>{withPlinth(a)}</>,
  wardrobe: (a) => {
    const { k } = carcass(a)
    return (
      <>
        {withPlinth(a)}
        {hline('top', k + Math.min(6, a.ih * 0.05), k, a.w - k)}
      </>
    )
  },
  armchair: (a) => {
    const arm = a.iw * 0.15
    const gap = Math.min(1, a.iw * 0.02)
    return (
      <>
        <rect x={a.l} y={a.t + a.ih * 0.3} width={arm} height={a.ih * 0.7} />
        <rect x={a.r - arm} y={a.t + a.ih * 0.3} width={arm} height={a.ih * 0.7} />
        <rect x={a.l + arm + gap} y={a.t} width={a.iw - 2 * arm - 2 * gap} height={a.ih * 0.45} />
        {hline('seat', a.t + a.ih * 0.6, a.l + arm, a.r - arm)}
      </>
    )
  },
  bed: (a) => hline('duvet', a.t + a.ih * 0.35, a.l, a.r),
}

interface FaceDetailProps {
  name: ElevationSymbol
  x: number
  y: number
  w: number
  h: number
}

/** A schematic front view drawn on an elevation face, clipped to it. */
export function FaceDetail({ name, x, y, w, h }: FaceDetailProps) {
  if (Math.min(w, h) < MIN_DETAIL_CM) {
    return null
  }
  const drawing = DRAW[name](areaOf(w, h))
  if (drawing === null) {
    return null
  }
  return (
    <g className="el-detail" aria-hidden="true" data-export-show="">
      <svg x={x} y={y} width={w} height={h} data-symbol={name}>
        {drawing}
      </svg>
    </g>
  )
}
