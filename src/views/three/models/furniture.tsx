import { Instance, Instances } from '@react-three/drei'
import { useMemo } from 'react'
import { COLOURS as C } from './colours'
import { BOOK_HEIGHTS, bookRow, drawerCount, pillowCount, shelfCount, wardrobeDoors } from './geometry'
import { Box, Cyl, Rounded, type PaintedSize } from './parts'

/** How far a bed's headboard rises above the mattress, which is the top of the bed's box. */
export const HEADBOARD_RISE = 30
/** Fronts sit this far back from the box's front face, so handles stay inside the box. */
const HANDLE_OUT = 1.2
const FRONT = 1.8

/** Frame, mattress, a duvet over the front two thirds and pillows at the head (the back, −z). */
export function Bed({ w, d, h, color = C.duvet }: PaintedSize) {
  const frame = h * 0.45
  const mattress = h - frame - 2
  const pillows = pillowCount(w)
  const pw = (w - 10 - (pillows - 1) * 4) / pillows
  return (
    <group>
      <Box size={[w, frame, d]} at={[0, frame / 2, 0]} color={C.walnut} />
      <Box size={[w, h + HEADBOARD_RISE, 5]} at={[0, (h + HEADBOARD_RISE) / 2, -d / 2 + 2.5]} color={C.walnut} />
      <Rounded size={[w - 4, mattress, d - 8]} at={[0, frame + mattress / 2, 1.5]} color={C.linen} r={3} />
      <Rounded size={[w - 2, 4, d * 0.66]} at={[0, h - 2, d / 2 - d * 0.33 - 1]} color={color} r={1.5} />
      {Array.from({ length: pillows }, (_, i) => (
        <Rounded key={i} size={[pw, 9, 32]} at={[-w / 2 + 5 + pw / 2 + i * (pw + 4), h + 2.5, -d / 2 + 26]} color={C.linen} r={4} />
      ))}
    </group>
  )
}

function Carcass({ w, d, h, color = C.white }: PaintedSize) {
  const depth = d - FRONT - HANDLE_OUT
  return <Box size={[w, h, depth]} at={[0, h / 2, -d / 2 + depth / 2]} color={color} />
}

const frontZ = (d: number): number => d / 2 - HANDLE_OUT - FRONT / 2

/** A carcass behind one or two full-height doors with long handles, over a plinth. */
export function Wardrobe({ w, d, h, color }: PaintedSize) {
  const plinth = Math.min(8, h * 0.05)
  const doors = wardrobeDoors(w)
  const dw = (w - 1) / doors - 0.5
  const dh = h - plinth - 1.5
  const handle = Math.min(30, dh * 0.15)
  return (
    <group>
      <Carcass w={w} d={d} h={h} color={color} />
      {Array.from({ length: doors }, (_, i) => {
        const x = -w / 2 + 0.5 + dw / 2 + i * (dw + 0.5)
        const inner = doors === 2 && i === 1 ? -1 : 1
        return (
          <group key={i}>
            <Box size={[dw, dh, FRONT]} at={[x, plinth + dh / 2, frontZ(d)]} color={color ?? C.door} />
            <Box size={[1.2, handle, HANDLE_OUT]} at={[x + inner * (dw / 2 - 4), plinth + dh / 2, d / 2 - HANDLE_OUT / 2]} color={C.steel} />
          </group>
        )
      })}
    </group>
  )
}

function DrawerFronts({ w, d, from, to, color }: { w: number; d: number; from: number; to: number; color: string | undefined }) {
  const n = drawerCount(to - from)
  const gap = 0.6
  const fh = (to - from - (n + 1) * gap) / n
  const hw = Math.min(12, w * 0.3)
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const y = to - gap - fh / 2 - i * (fh + gap)
        return (
          <group key={i}>
            <Box size={[w - 2 * gap, fh, FRONT]} at={[0, y, frontZ(d)]} color={color ?? C.door} />
            <Box size={[hw, 1.2, HANDLE_OUT]} at={[0, y + fh * 0.25, d / 2 - HANDLE_OUT / 2]} color={C.steel} />
          </group>
        )
      })}
    </>
  )
}

/** A carcass whose whole front is drawers, one about every 18 cm of height. */
export function DrawerUnit({ w, d, h, color }: PaintedSize) {
  return (
    <group>
      <Carcass w={w} d={d} h={h} color={color} />
      <DrawerFronts w={w} d={d} from={1} to={h - 1} color={color} />
    </group>
  )
}

/** Four short legs, a drawer at the top and an open shelf below it. */
export function Nightstand({ w, d, h, color }: PaintedSize) {
  const wood = color ?? C.walnut
  const legs = Math.min(10, h * 0.15)
  const body = h - legs
  const drawer = Math.min(18, body * 0.4)
  return (
    <group>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => <Box key={`${sx}${sz}`} size={[3, legs, 3]} at={[(sx * (w - 3)) / 2, legs / 2, (sz * (d - 3)) / 2]} color={wood} />),
      )}
      <Box size={[w, 2, d]} at={[0, h - 1, 0]} color={wood} />
      <Box size={[w, 2, d]} at={[0, legs + 1, 0]} color={wood} />
      {[-1, 1].map((sx) => (
        <Box key={sx} size={[2, body - 4, d]} at={[(sx * (w - 2)) / 2, legs + body / 2, 0]} color={wood} />
      ))}
      <Box size={[w - 4, body - 4, 1]} at={[0, legs + body / 2, -d / 2 + 0.5]} color={wood} />
      <Box size={[w - 4, 1.6, d - 1]} at={[0, h - 2 - drawer - 0.8, 0.5]} color={wood} />
      <DrawerFronts w={w - 4} d={d} from={h - 2 - drawer} to={h - 2} color={color} />
    </group>
  )
}

interface BookSpec {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  color: string
}

/** Sides, top, back and shelves about every 35 cm, each filled with a row of books in one draw call. */
export function Bookshelf({ w, d, h, color = C.oak }: PaintedSize) {
  const side = Math.min(2, w / 10)
  const board = Math.min(2, h / 20)
  const plinth = Math.min(8, h * 0.08)
  const inner = w - 2 * side
  const span = h - plinth - board
  const n = shelfCount(span)
  const gap = (span - (n - 1) * board) / n
  const books = useMemo<BookSpec[]>(() => {
    const out: BookSpec[] = []
    for (let s = 0; s < n; s++) {
      const floor = plinth + s * (gap + board)
      bookRow(inner - 2).forEach((b, i) => {
        const bh = gap * 0.85 * (BOOK_HEIGHTS[(i + s * 3) % BOOK_HEIGHTS.length] ?? 1)
        out.push({ x: -inner / 2 + 1 + b.x + b.w / 2, y: floor + bh / 2, z: 0, w: b.w - 0.2, h: bh, d: d * 0.75, color: C.books[(i + s) % C.books.length] ?? C.white })
      })
    }
    return out
  }, [n, gap, board, plinth, inner, d])
  return (
    <group>
      {[-1, 1].map((sx) => (
        <Box key={sx} size={[side, h, d]} at={[(sx * (w - side)) / 2, h / 2, 0]} color={color} />
      ))}
      <Box size={[inner, board, d]} at={[0, h - board / 2, 0]} color={color} />
      <Box size={[inner, plinth, d]} at={[0, plinth / 2, 0]} color={color} />
      <Box size={[inner, h - plinth - board, 1]} at={[0, plinth + (h - plinth - board) / 2, -d / 2 + 0.5]} color={color} />
      {Array.from({ length: n - 1 }, (_, i) => (
        <Box key={i} size={[inner, board, d - 1]} at={[0, plinth + (i + 1) * gap + i * board + board / 2, 0.5]} color={color} />
      ))}
      {books.length > 0 && (
        <Instances limit={books.length}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial />
          {books.map((b, i) => (
            <Instance key={i} position={[b.x, b.y, b.z]} scale={[b.w, b.h, b.d]} color={b.color} />
          ))}
        </Instances>
      )}
    </group>
  )
}

/** A round weighted base, a pole and a caged head facing the front, with three blades. */
export function FloorFan({ w, d, h, color = C.white }: PaintedSize) {
  const r = Math.min(w, h / 2) / 2 - 1
  const head = h - r - 1
  const base = Math.min(w, d) / 2 - 1
  return (
    <group>
      <Cyl r={base} h={3} at={[0, 1.5, 0]} color={color} seg={32} />
      <Cyl r={1.4} h={head - 3} at={[0, 3 + (head - 3) / 2, -2]} color={C.alu} seg={12} />
      <Cyl r={r * 0.3} h={10} at={[0, head, -d / 2 + 6]} color={color} rot={[Math.PI / 2, 0, 0]} />
      {[1, 0.66, 0.33].map((f) => (
        <mesh key={f} position={[0, head, 4]}>
          <torusGeometry args={[r * f, 0.4, 6, 40]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, head, 1]} rotation={[0, 0, (i * 2 * Math.PI) / 3]}>
          <Box size={[r * 0.32, r * 0.85, 0.5]} at={[0, r * 0.45, 0]} color={C.accent} rot={[0, 0.35, 0]} />
        </group>
      ))}
      <Cyl r={r * 0.15} h={3} at={[0, head, 2]} color={color} rot={[Math.PI / 2, 0, 0]} />
    </group>
  )
}

const LEAVES = [
  { at: [0, 0.95, 0], s: 0.42 },
  { at: [-0.45, 0.75, 0.1], s: 0.38 },
  { at: [0.45, 0.78, -0.1], s: 0.36 },
  { at: [0.1, 0.7, 0.45], s: 0.34 },
  { at: [-0.1, 0.72, -0.45], s: 0.34 },
  { at: [0.3, 0.58, 0.3], s: 0.3 },
  { at: [-0.3, 0.6, -0.25], s: 0.3 },
] as const

/** A tapered pot of soil with a bushy crown of leaves filling the rest of the box. */
export function Plant({ w, d, h, color = C.pot }: PaintedSize) {
  const r = Math.min(w, d) / 2
  const pot = Math.min(h * 0.32, r * 2)
  const crown = h - pot
  return (
    <group>
      <mesh position={[0, pot / 2, 0]}>
        <cylinderGeometry args={[r * 0.62, r * 0.48, pot, 24]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Cyl r={r * 0.58} h={0.5} at={[0, pot - 1, 0]} color={C.soil} />
      <Cyl r={0.8} h={crown * 0.6} at={[0, pot + crown * 0.3, 0]} color={C.leafDark} seg={8} />
      {LEAVES.map((l, i) => {
        const size = Math.min(crown, 2 * r) * l.s
        return (
          <mesh key={i} position={[l.at[0] * (r - size / 2), pot + l.at[1] * crown - size / 2, l.at[2] * (r - size / 2)]} scale={[1, 0.8, 1]}>
            <icosahedronGeometry args={[size / 2, 1]} />
            <meshStandardMaterial color={i % 2 === 0 ? C.leaf : C.leafDark} flatShading />
          </mesh>
        )
      })}
    </group>
  )
}

/** A flat rug with a light border band around a coloured field. */
export function Rug({ w, d, h, color = C.rug }: PaintedSize) {
  const band = Math.min(8, w / 8, d / 8)
  return (
    <group>
      <Box size={[w, h * 0.9, d]} at={[0, (h * 0.9) / 2, 0]} color={C.rugBorder} />
      <Box size={[w - 2 * band, h, d - 2 * band]} at={[0, h / 2, 0]} color={color} />
    </group>
  )
}
