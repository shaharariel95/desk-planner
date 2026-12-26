import type { ReactNode } from 'react'
import { INSET, MIN_DETAIL_CM } from '../plan/ItemDetail'
import { COAT_HOOKS, COATS, drawerCount, panelHoles, radiatorColumns, shelfCount, sofaSeats, wardrobeDoors } from '../three/models/geometry'
import type { ElevationSymbol } from './elevationSymbolFor'

const OPEN_LAPTOP_MIN_W = 10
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

function path(points: [number, number][]): string {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${round(x)} ${round(y)}`).join(' ') + ' Z'
}

/** Seat on a gas lift over a five-star base with casters; side-on, a back post rises from the rear edge. */
function chairBody(a: Area, side: boolean): ReactNode {
  const seat = Math.min(7, a.ih * 0.16)
  const caster = Math.min(2, a.ih * 0.05, a.iw * 0.06)
  const baseY = a.b - 2 * caster - Math.min(2.5, a.ih * 0.06)
  const lift = Math.min(5, a.iw * 0.1)
  const seatX = side ? a.l + a.iw * 0.08 : a.l + a.iw * 0.05
  return (
    <>
      <rect x={seatX} y={a.t} width={a.r - a.iw * 0.05 - seatX} height={seat} rx={Math.min(2.5, seat / 2)} />
      <rect className="sym-lift" x={a.w / 2 - lift / 2} y={a.t + seat} width={lift} height={baseY - a.t - seat} />
      <rect className="sym-base" x={a.l + a.iw * 0.05} y={baseY} width={a.iw * 0.9} height={a.b - 2 * caster - baseY} />
      {[0.08, 0.5, 0.92].map((f) => (
        <circle key={f} cx={a.l + a.iw * f} cy={a.b - caster} r={caster} />
      ))}
      {side && <rect className="sym-back-post" x={a.l} y={a.t} width={Math.min(2.5, a.iw * 0.06)} height={seat * 1.5} />}
    </>
  )
}

/** A sofa or armchair from the side, back on the left and front on the right. */
function sofaProfile(a: Area): ReactNode {
  const back = Math.min(22, a.iw / 3)
  const feet = Math.min(8, a.ih / 8)
  const armTop = a.t + a.ih * 0.27
  return (
    <>
      <rect className="sym-solid" x={a.l} y={a.t} width={back} height={a.b - feet - a.t} rx={Math.min(5, back / 3)} />
      <rect className="sym-solid" x={a.l} y={armTop} width={a.iw} height={a.b - feet - armTop} rx={Math.min(6, a.ih * 0.08)} />
      {[a.l + 3, a.r - 3].map((x) => (
        <rect key={x} x={x - 1.5} y={a.b - feet} width={3} height={feet} />
      ))}
    </>
  )
}

/** Five-sided pot narrowing to its foot, with a stem and a crown of leaf clusters. */
function plantDrawing(a: Area): ReactNode {
  const pot = a.ih * 0.32
  const cx = a.w / 2
  const r = Math.min(a.iw / 2, (a.ih - pot) / 2)
  const crown = a.t + r
  return (
    <>
      <path className="sym-pot" d={path([[cx - r * 0.62, a.b - pot], [cx + r * 0.62, a.b - pot], [cx + r * 0.48, a.b], [cx - r * 0.48, a.b]])} />
      <line x1={cx} y1={a.b - pot} x2={cx} y2={crown} />
      {[
        [0, 0, 0.55],
        [-0.45, 0.35, 0.45],
        [0.45, 0.3, 0.45],
        [-0.2, 0.75, 0.35],
        [0.25, 0.8, 0.35],
      ].map(([dx = 0, dy = 0, s = 0], i) => (
        <circle key={i} className="sym-leaf" cx={cx + dx * r} cy={crown + dy * r} r={s * r} />
      ))}
    </>
  )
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
  chair: (a) => chairBody(a, false),
  'under-desk': (a) => carcass(a).node,
  'monitor-stand': (a) => {
    const k = Math.min(INSET, a.h / 4)
    const foot = Math.min(1.5, (a.h - 2 * k) * 0.3)
    const neck = Math.min(6, a.iw * 0.25)
    return (
      <>
        <rect className="sym-neck" x={a.w / 2 - neck / 2} y={k} width={neck} height={a.h - 2 * k - foot} />
        <rect className="sym-foot" x={a.l} y={a.h - k - foot} width={a.iw} height={foot} />
      </>
    )
  },
  bookshelf: (a) => {
    const { k } = carcass(a)
    const span = plinthY(a) - k
    const n = shelfCount(span)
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
    const n = drawerCount(a.ih)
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
    const n = wardrobeDoors(a.w)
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
  bed: (a) => {
    const frame = a.b - a.ih * 0.45
    return (
      <>
        <rect x={a.l} y={frame} width={a.iw} height={a.b - frame} />
        <rect x={a.l + a.iw * 0.02} y={a.t + a.ih * 0.04} width={a.iw * 0.96} height={frame - a.t - a.ih * 0.04} rx={Math.min(3, a.ih * 0.08)} />
        <rect className="sym-duvet" x={a.l} y={a.t} width={a.iw} height={a.ih * 0.32} rx={Math.min(2, a.ih * 0.06)} />
      </>
    )
  },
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
  nightstand: (a) => {
    const legs = a.ih * 0.15
    const top = Math.min(2, a.ih * 0.05)
    const drawer = Math.min(18, (a.ih - legs) * 0.4)
    const body = a.b - legs
    return (
      <>
        <rect x={a.l} y={a.t} width={a.iw} height={top} />
        <rect x={a.l} y={a.t + top} width={a.iw} height={body - a.t - top} />
        <rect className="sym-drawer" x={a.l + 1.5} y={a.t + top + 0.8} width={a.iw - 3} height={drawer} />
        <circle className="sym-handle" cx={a.w / 2} cy={a.t + top + 0.8 + drawer / 2} r={Math.min(1, drawer / 6)} />
        {[a.l + 1, a.r - 3].map((x) => (
          <rect key={x} x={x} y={body} width={2} height={legs} />
        ))}
      </>
    )
  },
  'nightstand-side': (a) => {
    const legs = a.ih * 0.15
    return (
      <>
        <rect x={a.l} y={a.t} width={a.iw} height={a.b - legs - a.t} />
        {[a.l + 1, a.r - 3].map((x) => (
          <rect key={x} x={x} y={a.b - legs} width={2} height={legs} />
        ))}
      </>
    )
  },
  'floor-fan': (a) => {
    const r = Math.min(a.iw, a.ih / 2) / 2
    const cx = a.w / 2
    const cy = a.t + r
    const base = Math.min(3, a.ih * 0.05)
    return (
      <>
        <rect className="sym-base" x={a.l + a.iw * 0.1} y={a.b - base} width={a.iw * 0.8} height={base} rx={base / 2} />
        <rect x={cx - 1} y={cy + r} width={2} height={a.b - base - cy - r} />
        {[1, 0.66, 0.33].map((f) => (
          <circle key={f} cx={cx} cy={cy} r={r * f} />
        ))}
        {[0, 1, 2].map((i) => {
          const ang = (i * 2 * Math.PI) / 3 - Math.PI / 2
          const at = (t: number, off: number): [number, number] => [cx + Math.cos(ang + off) * r * t, cy + Math.sin(ang + off) * r * t]
          return <path key={i} className="sym-blade" d={path([at(0.15, 0), at(0.85, -0.25), at(0.85, 0.25)])} />
        })}
      </>
    )
  },
  'floor-fan-side': (a) => {
    const r = Math.min(a.iw, a.ih / 2) / 2
    const head = Math.min(r, a.iw / 2)
    const cy = a.t + head
    const cage = Math.min(8, a.iw * 0.35)
    const base = Math.min(3, a.ih * 0.05)
    return (
      <>
        <rect className="sym-base" x={a.l + a.iw * 0.1} y={a.b - base} width={a.iw * 0.8} height={base} rx={base / 2} />
        <rect x={a.w / 2 - 1} y={cy} width={2} height={a.b - base - cy} />
        <rect x={a.r - cage} y={a.t} width={cage} height={2 * head} rx={cage / 2} />
        <rect x={a.l + a.iw * 0.15} y={cy - head * 0.3} width={a.r - cage - a.l - a.iw * 0.15} height={head * 0.6} rx={head * 0.2} />
      </>
    )
  },
  plant: plantDrawing,
  table: (a) => {
    const top = Math.min(4, a.ih * 0.1)
    const leg = Math.min(5, a.iw * 0.08)
    return (
      <>
        <rect className="sym-solid" x={a.l} y={a.t} width={a.iw} height={top} />
        {[a.l + leg / 2, a.r - leg * 1.5].map((x) => (
          <rect key={x} className="sym-solid" x={x} y={a.t + top} width={leg} height={a.ih - top} />
        ))}
      </>
    )
  },
  'round-table': (a) => {
    const top = Math.min(4, a.ih * 0.1)
    const post = Math.min(8, a.iw * 0.12)
    const foot = Math.min(3, a.ih * 0.06)
    return (
      <>
        <rect className="sym-solid" x={a.l} y={a.t} width={a.iw} height={top} rx={top / 3} />
        <rect className="sym-solid" x={a.w / 2 - post / 2} y={a.t + top} width={post} height={a.ih - top - foot} />
        <rect className="sym-solid" x={a.w / 2 - a.iw * 0.25} y={a.b - foot} width={a.iw * 0.5} height={foot} rx={foot / 3} />
      </>
    )
  },
  'dining-chair': (a) => {
    const seat = a.t + a.ih / 2
    const leg = Math.min(3.5, a.iw * 0.1)
    return (
      <>
        <rect className="sym-solid" x={a.l + leg / 2} y={a.t} width={a.iw - leg} height={a.ih * 0.32} rx={Math.min(3, a.iw * 0.08)} />
        {[a.l, a.r - leg].map((x) => (
          <rect key={x} className="sym-solid" x={x} y={seat} width={leg} height={a.b - seat} />
        ))}
        {[a.l + leg / 2, a.r - leg * 1.5].map((x) => (
          <rect key={`post${x}`} className="sym-solid" x={x} y={a.t + a.ih * 0.32} width={leg} height={a.ih * 0.18} />
        ))}
        <rect className="sym-solid" x={a.l} y={seat} width={a.iw} height={Math.min(4, a.ih * 0.06)} />
      </>
    )
  },
  'dining-chair-side': (a) => {
    const seat = a.t + a.ih / 2
    const leg = Math.min(3.5, a.iw * 0.1)
    return (
      <>
        <rect className="sym-solid" x={a.l} y={a.t} width={leg} height={a.ih} />
        <rect className="sym-solid" x={a.r - leg} y={seat} width={leg} height={a.b - seat} />
        <rect className="sym-solid" x={a.l} y={seat} width={a.iw} height={Math.min(4, a.ih * 0.06)} />
      </>
    )
  },
  'floor-lamp': (a) => {
    const shade = Math.min(28, a.ih * 0.25)
    const foot = Math.min(3, a.ih * 0.05)
    const cx = a.w / 2
    return (
      <>
        <rect className="sym-base" x={cx - 0.75} y={a.t + shade} width={1.5} height={a.ih - shade - foot} />
        <path className="sym-solid" d={path([[cx - a.iw * 0.3, a.t], [cx + a.iw * 0.3, a.t], [a.r, a.t + shade], [a.l, a.t + shade]])} />
        <rect className="sym-base" x={cx - a.iw * 0.35} y={a.b - foot} width={a.iw * 0.7} height={foot} />
      </>
    )
  },
  picture: (a) => {
    const mount = Math.min(5, a.iw / 8, a.ih / 8)
    const art = { x: a.l + mount, y: a.t + mount, w: a.iw - 2 * mount, h: a.ih - 2 * mount }
    return (
      <>
        <rect className="sym-mount" x={a.l} y={a.t} width={a.iw} height={a.ih} />
        <rect className="sym-sky" x={art.x} y={art.y} width={art.w} height={art.h * 0.55} />
        <rect className="sym-land" x={art.x} y={art.y + art.h * 0.55} width={art.w} height={art.h * 0.45} />
      </>
    )
  },
  tv: (a) => inner(a, Math.min(1, a.iw * 0.02, a.ih * 0.04)),
  socket: (a) => {
    const outlets = Math.max(1, Math.floor(a.w / a.h))
    const step = a.iw / outlets
    const face = Math.min(step, a.ih) * 0.32
    const pin = Math.min(0.5, a.ih / 16)
    return (
      <>
        <rect className="sym-plate" x={a.l} y={a.t} width={a.iw} height={a.ih} rx={Math.min(1, a.ih / 6)} />
        {Array.from({ length: outlets }, (_, i) => {
          const cx = a.l + step * (i + 0.5)
          return (
            <g key={i}>
              <circle cx={cx} cy={a.h / 2} r={face} />
              {[-1, 1].map((sx) => (
                <circle key={sx} className="sym-pin" cx={cx + sx * face * 0.42} cy={a.h / 2} r={pin} />
              ))}
            </g>
          )
        })}
      </>
    )
  },
  switch: (a) => (
    <>
      <rect className="sym-plate" x={a.l} y={a.t} width={a.iw} height={a.ih} rx={Math.min(1, a.ih / 6)} />
      <rect x={a.w / 2 - a.iw * 0.22} y={a.h / 2 - a.ih * 0.3} width={a.iw * 0.44} height={a.ih * 0.6} rx={Math.min(0.5, a.iw * 0.05)} />
    </>
  ),
  radiator: (a) => {
    const header = Math.min(4, a.ih / 8)
    const columns = radiatorColumns(a.w)
    const step = a.iw / columns
    return (
      <>
        {hline('top', a.t + header, a.l, a.r)}
        {hline('bottom', a.b - header, a.l, a.r)}
        {Array.from({ length: columns }, (_, i) => (
          <rect key={i} x={a.l + step * i + step * 0.15} y={a.t} width={step * 0.7} height={a.ih} rx={Math.min(1.5, step * 0.3)} />
        ))}
      </>
    )
  },
  pipe: (a) => {
    const upright = a.h >= a.w
    const clip = Math.min(2, (upright ? a.ih : a.iw) / 10)
    return (
      <>
        {[0.1, 0.9].map((f) =>
          upright ? (
            <rect key={f} className="sym-clip" x={a.l} y={a.t + a.ih * f - clip / 2} width={a.iw} height={clip} />
          ) : (
            <rect key={f} className="sym-clip" x={a.l + a.iw * f - clip / 2} y={a.t} width={clip} height={a.ih} />
          ),
        )}
        {upright ? <line x1={a.w / 2} y1={a.t} x2={a.w / 2} y2={a.b} /> : hline('axis', a.h / 2, a.l, a.r)}
      </>
    )
  },
  'bed-side': (a) => {
    const board = Math.min(5, a.iw * 0.03)
    const frame = a.b - a.ih * 0.45
    const mattress = a.t + a.ih * 0.04
    return (
      <>
        <rect x={a.l} y={a.t} width={board} height={a.ih} />
        <rect x={a.l + board} y={frame} width={a.iw - board} height={a.b - frame} />
        <rect x={a.l + board} y={mattress} width={a.iw - board} height={frame - mattress} rx={Math.min(3, a.ih * 0.08)} />
        <rect className="sym-pillow" x={a.l + board + 2} y={a.t} width={Math.min(32, a.iw * 0.18)} height={a.ih * 0.2} rx={Math.min(4, a.ih * 0.08)} />
        <rect className="sym-duvet" x={a.l + a.iw * 0.33} y={a.t} width={a.iw * 0.67} height={a.ih * 0.32} rx={Math.min(2, a.ih * 0.06)} />
      </>
    )
  },
  'sofa-side': sofaProfile,
  'armchair-side': sofaProfile,
  'sofa-back': (a) => {
    const arm = Math.min(SOFA_ARM, a.w / 6)
    const feet = Math.min(8, a.ih / 8)
    return (
      <>
        <rect x={a.l} y={a.t} width={a.iw} height={a.b - feet - a.t} rx={Math.min(5, a.ih * 0.06)} />
        {[a.l, a.w - arm].map((x) => (
          <rect key={x} x={x} y={a.t + a.ih * 0.27} width={arm - INSET} height={a.b - feet - a.t - a.ih * 0.27} />
        ))}
        {[a.l + 3, a.r - 3].map((x) => (
          <rect key={x} x={x - 1.5} y={a.b - feet} width={3} height={feet} />
        ))}
      </>
    )
  },
  'cabinet-side': (a) => <>{withPlinth(a)}</>,
  'chair-side': (a) => chairBody(a, true),
  'chair-back': (a) => chairBody(a, false),
  'monitor-side': (a) => {
    const bezel = Math.min(1.8, a.iw * 0.4)
    return (
      <>
        <rect className="sym-bezel" x={a.r - bezel} y={a.t} width={bezel} height={a.ih} />
        <rect x={a.l} y={a.t + a.ih * 0.25} width={a.iw - bezel} height={a.ih * 0.5} rx={Math.min(1, a.iw * 0.2)} />
      </>
    )
  },
  'monitor-back': (a) => {
    const hw = a.iw * 0.45
    const hh = a.ih * 0.5
    const vesa = Math.min(10, hw * 0.6, hh * 0.6)
    return (
      <>
        <rect x={a.w / 2 - hw / 2} y={a.h / 2 - hh / 2} width={hw} height={hh} rx={Math.min(2, hh * 0.1)} />
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) => <circle key={`${sx}${sy}`} cx={a.w / 2 + (sx * vesa) / 2} cy={a.h / 2 + (sy * vesa) / 2} r={Math.min(0.6, vesa / 8)} />),
        )}
      </>
    )
  },
  'tower-side': (a) => {
    const { k, node } = carcass(a)
    const win = Math.min(4, a.iw * 0.12)
    return (
      <>
        {node}
        <rect className="sym-window" x={k + win} y={k + win} width={a.w - 2 * k - 2 * win} height={a.h - 2 * k - 2 * win} rx={Math.min(1.5, win / 2)} />
      </>
    )
  },
  'laptop-side': (a) => (
    <>
      <rect x={a.l} y={a.t} width={a.iw} height={a.ih} rx={Math.min(1, a.iw / 4)} />
      <line x1={a.l} y1={a.b - a.ih * 0.08} x2={a.r} y2={a.b - a.ih * 0.08} />
    </>
  ),
  'leg-holes': (a) =>
    panelHoles(a.w, a.h).map((hole, i) => <circle key={i} className="sym-hole" cx={a.w / 2 + hole.x} cy={a.h - hole.y} r={hole.r} />),
}

interface FaceDetailProps {
  name: ElevationSymbol
  x: number
  y: number
  w: number
  h: number
  /** Mirror the drawing, for a side profile whose front points left. */
  flip?: boolean
}

/** A stand's neck is worth drawing however short it is, since the screen sits just above the desk. */
function bigEnough(name: ElevationSymbol, w: number, h: number): boolean {
  if (name === 'monitor-stand') {
    return w >= MIN_DETAIL_CM && h >= 1
  }
  return Math.min(w, h) >= MIN_DETAIL_CM
}

/** A schematic view drawn on an elevation face, clipped to it. */
export function FaceDetail({ name, x, y, w, h, flip = false }: FaceDetailProps) {
  if (!bigEnough(name, w, h)) {
    return null
  }
  const drawing = DRAW[name](areaOf(w, h))
  if (drawing === null) {
    return null
  }
  return (
    <g className="el-detail" aria-hidden="true" data-export-show="">
      <svg x={x} y={y} width={w} height={h} data-symbol={name}>
        {flip ? <g transform={`translate(${w} 0) scale(-1 1)`}>{drawing}</g> : drawing}
      </svg>
    </g>
  )
}
