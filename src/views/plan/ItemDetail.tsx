import type { ReactNode } from 'react'
import { quadCentre, quadSize, type Quad } from '../../domain/geometry/shape'
import { sofaSeats } from '../three/models/geometry'
import type { SymbolName } from './symbolFor'

/** Every symbol keeps this far inside its box, so the selection outline is never covered. */
export const INSET = 1
export const MIN_DETAIL_CM = 4
/** Below this many screen px per cm the symbols smear, so the plan hides them. */
export const DETAIL_MIN_PX_PER_CM = 0.6
const TWO_PILLOWS_FROM = 120
const OPEN_LAPTOP_MIN_W = 10
const BOOK_WIDTHS = [3, 4.5, 2.5, 3.5, 5, 2.5, 4, 3]
const BOOK_DEPTHS = [0.8, 0.95, 0.7, 0.85, 1, 0.75, 0.9]
const SOFA_ARM = 18
const PLANT_LEAVES = 7

/** The drawable area of a w × d box, INSET in from each edge; front is +y. */
interface Area {
  w: number
  d: number
  l: number
  r: number
  t: number
  b: number
  iw: number
  id: number
}

function areaOf(w: number, d: number): Area {
  return { w, d, l: INSET, r: w - INSET, t: INSET, b: d - INSET, iw: w - 2 * INSET, id: d - 2 * INSET }
}

const round = (n: number): number => Math.round(n * 100) / 100

function hline(key: string, y: number, x1: number, x2: number): ReactNode {
  return <line key={key} x1={x1} y1={y} x2={x2} y2={y} />
}

function inset(a: Area, most: number): ReactNode {
  const k = Math.max(INSET, Math.min(most, a.w / 4, a.d / 4))
  return <rect x={k} y={k} width={a.w - 2 * k} height={a.d - 2 * k} />
}

function frontBand(a: Area): number {
  return Math.min(4, a.id * 0.15)
}

function ticks(from: number, to: number, spacing: number): number[] {
  const n = Math.max(2, Math.round((to - from) / spacing))
  const xs: number[] = []
  for (let k = 1; k < n; k++) {
    xs.push(from + ((to - from) * k) / n)
  }
  return xs
}

/** Book thicknesses repeat in this order along the shelf, cut to fit at the end. */
function books(from: number, to: number): { x: number; w: number }[] {
  const out: { x: number; w: number }[] = []
  let x = from
  for (let i = 0; to - x >= 1; i++) {
    const w = Math.min(BOOK_WIDTHS[i % BOOK_WIDTHS.length] ?? 3, to - x)
    out.push({ x, w })
    x += w
  }
  return out
}

const DRAW: Record<SymbolName, (a: Area) => ReactNode> = {
  'desk-top': (a) => inset(a, 2.5),
  leg: (a) => (
    <>
      <line x1={a.l} y1={a.t} x2={a.r} y2={a.b} />
      <line x1={a.r} y1={a.t} x2={a.l} y2={a.b} />
    </>
  ),
  tower: (a) => {
    const fb = frontBand(a)
    return (
      <>
        {hline('front', a.b - fb, a.l, a.r)}
        <circle cx={a.w / 2} cy={a.b - fb / 2} r={Math.min(1.2, fb / 2, a.iw / 2)} />
        {[1, 2, 3].map((i) => hline(`vent${i}`, a.t + (a.id * 0.5 * i) / 4, a.l + a.iw * 0.25, a.r - a.iw * 0.25))}
      </>
    )
  },
  mini: (a) => (
    <>
      {[1, 2, 3].map((i) => hline(`vent${i}`, a.t + (a.id * i) / 4, a.l + a.iw * 0.2, a.l + a.iw * 0.6))}
      <circle cx={a.l + a.iw * 0.8} cy={a.t + a.id / 2} r={Math.min(1.2, a.iw * 0.1, a.id * 0.25)} />
    </>
  ),
  laptop: (a) => {
    if (a.w < OPEN_LAPTOP_MIN_W) {
      return null
    }
    return (
      <>
        {hline('hinge', a.t + a.id * 0.08, a.l, a.r)}
        <g className="sym-keys">{[0.2, 0.32, 0.44].map((f) => hline(`keys${f}`, a.t + a.id * f, a.l + a.iw * 0.1, a.r - a.iw * 0.1))}</g>
        <rect x={a.w / 2 - a.iw * 0.15} y={a.t + a.id * 0.6} width={a.iw * 0.3} height={a.id * 0.28} />
      </>
    )
  },
  'monitor-panel': (a) => hline('screen', a.b, a.l, a.r),
  'monitor-stand': (a) => <rect x={a.l} y={a.t} width={a.iw} height={a.id} rx={Math.min(2, a.iw / 4, a.id / 4)} />,
  chair: (a) => (
    <>
      <rect x={a.l + a.iw * 0.1} y={a.t + a.id * 0.05} width={a.iw * 0.8} height={a.id * 0.65} rx={Math.min(4, a.iw * 0.15)} />
      <path
        className="sym-back"
        d={`M ${round(a.l + a.iw * 0.1)} ${round(a.b - a.id * 0.2)} Q ${round(a.w / 2)} ${round(a.b)} ${round(a.r - a.iw * 0.1)} ${round(a.b - a.id * 0.2)}`}
      />
    </>
  ),
  'under-desk': (a) => inset(a, 2),
  bookshelf: (a) => {
    const back = a.t + Math.min(2, a.id * 0.15)
    const reach = a.b - a.id * 0.05 - back
    return (
      <>
        {hline('back', back, a.l, a.r)}
        {books(a.l, a.r).map((bk, i) => (
          <rect key={i} className="sym-book" x={bk.x} y={back} width={bk.w} height={reach * (BOOK_DEPTHS[i % BOOK_DEPTHS.length] ?? 1)} />
        ))}
      </>
    )
  },
  'drawer-unit': (a) => {
    const fb = frontBand(a)
    const half = Math.min(5, a.iw * 0.15)
    const bar = fb * 0.5
    return (
      <>
        {hline('front', a.b - fb, a.l, a.r)}
        <rect className="sym-handle" x={a.w / 2 - half} y={a.b - fb / 2 - bar / 2} width={2 * half} height={bar} />
      </>
    )
  },
  wardrobe: (a) => {
    const mid = a.t + a.id / 2
    const reach = a.id * 0.35
    const xs = ticks(a.l + a.iw * 0.05, a.r - a.iw * 0.05, 8)
    const lean = Math.min(1.5, (xs.length > 1 ? (xs[1] ?? 0) - (xs[0] ?? 0) : a.iw) / 2)
    return (
      <>
        {hline('rail', mid, a.l + a.iw * 0.05, a.r - a.iw * 0.05)}
        {xs.map((x) => (
          <line key={x} x1={x - lean} y1={mid - reach} x2={x + lean} y2={mid + reach} />
        ))}
        {hline('door', a.b, a.l, a.r)}
      </>
    )
  },
  armchair: (a) => {
    const back = a.id * 0.22
    const arm = a.iw * 0.18
    const gap = Math.min(1.5, a.iw * 0.03)
    return (
      <>
        <rect x={a.l} y={a.t} width={a.iw} height={back} />
        <rect x={a.l} y={a.t + back} width={arm} height={a.id - back} />
        <rect x={a.r - arm} y={a.t + back} width={arm} height={a.id - back} />
        <rect
          x={a.l + arm + gap}
          y={a.t + back + gap}
          width={a.iw - 2 * arm - 2 * gap}
          height={a.id - back - 2 * gap}
          rx={Math.min(3, a.iw * 0.05)}
        />
      </>
    )
  },
  bed: (a) => {
    const count = a.w >= TWO_PILLOWS_FROM ? 2 : 1
    const gap = Math.min(4, a.iw * 0.04, a.id * 0.03)
    const ph = Math.min(35, a.id * 0.15)
    const pw = (a.iw - (count + 1) * gap) / count
    return (
      <>
        {Array.from({ length: count }, (_, i) => (
          <rect key={i} className="sym-pillow" x={a.l + gap + i * (pw + gap)} y={a.t + gap} width={pw} height={ph} rx={Math.min(4, ph / 4)} />
        ))}
        {hline('fold', a.t + a.id * 0.3, a.l, a.r)}
      </>
    )
  },
  keyboard: (a) => (
    <g className="sym-keys">
      {[0.2, 0.4, 0.6].map((f) => hline(`row${f}`, a.t + a.id * f, a.l + a.iw * 0.04, a.r - a.iw * 0.04))}
      {hline('space', a.t + a.id * 0.8, a.l + a.iw * 0.3, a.r - a.iw * 0.3)}
    </g>
  ),
  mouse: (a) => {
    const x = a.l + a.iw * 0.1
    const w = a.iw * 0.8
    return (
      <>
        <rect className="sym-mouse" x={x} y={a.t} width={w} height={a.id} rx={Math.min(w * 0.45, a.id * 0.4)} />
        <line x1={a.w / 2} y1={a.t} x2={a.w / 2} y2={a.t + a.id * 0.35} />
      </>
    )
  },
  sofa: (a) => {
    const arm = Math.min(SOFA_ARM, a.w / 6)
    const back = a.id * 0.22
    const gap = Math.min(1.5, a.iw * 0.03)
    const seats = sofaSeats(a.w - 2 * arm)
    const cw = (a.w - 2 * arm - (seats + 1) * gap) / seats
    return (
      <>
        <rect x={a.l} y={a.t} width={a.iw} height={back} />
        <rect x={a.l} y={a.t + back} width={arm - INSET} height={a.id - back} />
        <rect x={a.w - arm} y={a.t + back} width={arm - INSET} height={a.id - back} />
        {Array.from({ length: seats }, (_, i) => (
          <rect
            key={i}
            className="sym-cushion"
            x={arm + gap + i * (cw + gap)}
            y={a.t + back + gap}
            width={cw}
            height={a.id - back - 2 * gap}
            rx={Math.min(3, cw * 0.1)}
          />
        ))}
      </>
    )
  },
  plant: (a) => {
    const cx = a.w / 2
    const cy = a.d / 2
    const r = Math.min(a.iw, a.id) / 2
    const at = (ang: number, dist: number): string => `${round(cx + Math.cos(ang) * dist)} ${round(cy + Math.sin(ang) * dist)}`
    return (
      <>
        <circle className="sym-pot" cx={cx} cy={cy} r={r * 0.35} />
        {Array.from({ length: PLANT_LEAVES }, (_, i) => {
          const ang = (i / PLANT_LEAVES) * 2 * Math.PI + 0.3
          return <path key={i} className="sym-leaf" d={`M ${at(ang, 0)} Q ${at(ang - 0.4, r * 0.6)} ${at(ang, r)} Q ${at(ang + 0.4, r * 0.6)} ${at(ang, 0)} Z`} />
        })}
      </>
    )
  },
}

interface ItemDetailProps {
  name: SymbolName
  shape: Quad
  angle: number
}

/** A schematic symbol inside an item's turned box; it turns with the item and clips to the box. */
export function ItemDetail({ name, shape, angle }: ItemDetailProps) {
  const { w, d } = quadSize(shape)
  if (Math.min(w, d) < MIN_DETAIL_CM) {
    return null
  }
  const drawing = DRAW[name](areaOf(w, d))
  if (drawing === null) {
    return null
  }
  const c = quadCentre(shape)
  return (
    <g className="plan-detail" aria-hidden="true" data-export-show="" transform={`rotate(${angle} ${c.x} ${c.y})`}>
      <svg x={c.x - w / 2} y={c.y - d / 2} width={w} height={d} data-symbol={name}>
        {drawing}
      </svg>
    </g>
  )
}
