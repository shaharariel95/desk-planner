import type { ReactNode } from 'react'
import { INSET, MIN_DETAIL_CM } from '../plan/ItemDetail'
import { COAT_HOOKS, COATS, sofaSeats } from '../three/models/geometry'
import type { ElevationSymbol } from './elevationSymbolFor'

const OPEN_LAPTOP_MIN_W = 10
const SHELF_PITCH = 35
const DRAWER_PITCH = 18
const TWO_DOORS_FROM = 60
const SOFA_ARM = 18
const COAT_BAR = 12

const round = (n: number): number => Math.round(n * 100) / 100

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

function plinthY(a: Area): number {
  return a.h - carcass(a).k - Math.min(8, a.ih * 0.08)
}

function withPlinth(a: Area): ReactNode[] {
  const { k, node } = carcass(a)
  return [node, hline('plinth', plinthY(a), k, a.w - k)]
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
  'monitor-stand': (a) => {
    const foot = Math.min(1.5, a.ih * 0.3)
    const neck = Math.min(6, a.iw * 0.25)
    return (
      <>
        <rect className="sym-neck" x={a.w / 2 - neck / 2} y={a.t} width={neck} height={a.ih - foot} />
        <rect className="sym-foot" x={a.l} y={a.b - foot} width={a.iw} height={foot} />
      </>
    )
  },
  bookshelf: (a) => {
    const { k } = carcass(a)
    const span = plinthY(a) - k
    const n = Math.max(1, Math.round(span / SHELF_PITCH))
    return (
      <>
        {withPlinth(a)}
        {Array.from({ length: n - 1 }, (_, i) => (
          <line key={i} className="sym-shelf" x1={k} y1={k + ((i + 1) * span) / n} x2={a.w - k} y2={k + ((i + 1) * span) / n} />
        ))}
      </>
    )
  },
  'drawer-unit': (a) => {
    const { k, node } = carcass(a)
    const n = Math.max(1, Math.round(a.ih / DRAWER_PITCH))
    const gap = Math.min(0.6, a.ih * 0.02)
    const fh = (a.h - 2 * k - (n + 1) * gap) / n
    const hw = Math.min(10, a.iw * 0.3)
    return (
      <>
        {node}
        {Array.from({ length: n }, (_, i) => {
          const y = k + gap + i * (fh + gap)
          return (
            <g key={i}>
              <rect className="sym-drawer" x={k + gap} y={y} width={a.w - 2 * k - 2 * gap} height={fh} />
              <rect className="sym-handle" x={a.w / 2 - hw / 2} y={y + fh * 0.25} width={hw} height={Math.min(1, fh * 0.15)} />
            </g>
          )
        })}
      </>
    )
  },
  wardrobe: (a) => {
    const { k } = carcass(a)
    const top = k + Math.min(6, a.ih * 0.05)
    const bottom = plinthY(a)
    const n = a.w >= TWO_DOORS_FROM ? 2 : 1
    const gap = Math.min(0.6, a.iw * 0.02)
    const dw = (a.w - 2 * k - (n + 1) * gap) / n
    const hh = Math.min(20, (bottom - top) * 0.15)
    const hw = Math.min(1, dw * 0.1)
    return (
      <>
        {withPlinth(a)}
        {hline('top', top, k, a.w - k)}
        {Array.from({ length: n }, (_, i) => {
          const x = k + gap + i * (dw + gap)
          const hx = n === 2 && i === 1 ? x + hw : x + dw - 2 * hw
          return (
            <g key={i}>
              <rect className="sym-door" x={x} y={top + gap} width={dw} height={bottom - top - 2 * gap} />
              <rect className="sym-handle" x={hx} y={(top + bottom) / 2 - hh / 2} width={hw} height={hh} />
            </g>
          )
        })}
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
  sofa: (a) => {
    const arm = Math.min(SOFA_ARM, a.w / 6)
    const seats = sofaSeats(a.w - 2 * arm)
    const gap = Math.min(1, a.iw * 0.02)
    const cw = (a.w - 2 * arm - (seats + 1) * gap) / seats
    const seatTop = a.t + a.ih * 0.5
    const seatBottom = a.t + a.ih * 0.75
    return (
      <>
        <rect x={a.l} y={a.t + a.ih * 0.27} width={arm - INSET} height={a.ih * 0.63} />
        <rect x={a.w - arm} y={a.t + a.ih * 0.27} width={arm - INSET} height={a.ih * 0.63} />
        {Array.from({ length: seats }, (_, i) => {
          const x = arm + gap + i * (cw + gap)
          return (
            <g key={i}>
              <rect x={x} y={a.t} width={cw} height={seatTop - gap - a.t} rx={Math.min(3, cw * 0.1)} />
              <rect className="sym-cushion" x={x} y={seatTop} width={cw} height={seatBottom - seatTop} rx={Math.min(2, cw * 0.1)} />
            </g>
          )
        })}
        {hline('base', a.t + a.ih * 0.9, a.l, a.r)}
      </>
    )
  },
  'coat-rack': (a) => {
    const bar = Math.min(COAT_BAR, a.ih / 4)
    const cw = Math.min(30, a.iw / 3)
    const step = (a.iw - cw) / (COAT_HOOKS - 1)
    const hang = a.t + bar + Math.min(4, a.ih * 0.05)
    return (
      <>
        <rect className="sym-rail" x={a.l} y={a.t} width={a.iw} height={bar} />
        {COATS.map((c) => {
          const x = a.l + cw / 2 + c.hook * step
          const hem = Math.min(a.b, hang + c.length)
          return (
            <path
              key={c.hook}
              className="sym-coat"
              d={`M ${round(x - cw * 0.33)} ${round(hang)} L ${round(x + cw * 0.33)} ${round(hang)} L ${round(x + cw / 2)} ${round(hem)} L ${round(x - cw / 2)} ${round(hem)} Z`}
            />
          )
        })}
      </>
    )
  },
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
