import { DoubleSide } from 'three'
import { COLOURS as C } from './colours'
import { Box, Cyl, Rounded, type PaintedSize, type SizeCm } from './parts'

function Legs({ w, d, h, leg, color }: SizeCm & { leg: number; color: string }) {
  return (
    <>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => <Box key={`${sx}${sz}`} size={[leg, h, leg]} at={[(sx * (w - leg)) / 2, h / 2, (sz * (d - leg)) / 2]} color={color} />),
      )}
    </>
  )
}

/** A top on four legs, joined by a rail under it. */
export function Table({ w, d, h, color = C.oak }: PaintedSize) {
  const top = Math.min(3.5, h * 0.1)
  const leg = Math.min(6, w * 0.08, d * 0.12)
  const rail = Math.min(7, h * 0.12)
  return (
    <group>
      <Rounded size={[w, top, d]} at={[0, h - top / 2, 0]} color={color} r={0.8} />
      <Box size={[w - 4 * leg, rail, d - 4 * leg]} at={[0, h - top - rail / 2, 0]} color={color} />
      <Legs w={w - leg} d={d - leg} h={h - top} leg={leg} color={color} />
    </group>
  )
}

/** A round top on a single post with a wide foot. */
export function RoundTable({ w, d, h, color = C.oak }: PaintedSize) {
  const top = Math.min(3.5, h * 0.1)
  const foot = Math.min(3, h * 0.06)
  return (
    <group scale={[1, 1, d / w]}>
      <Cyl r={w / 2} h={top} at={[0, h - top / 2, 0]} color={color} seg={48} />
      <Cyl r={w * 0.06} h={h - top - foot} at={[0, foot + (h - top - foot) / 2, 0]} color={color} />
      <Cyl r={w * 0.25} h={foot} at={[0, foot / 2, 0]} color={color} seg={32} />
    </group>
  )
}

/** A seat at half the height, with a backrest between two posts. */
export function DiningChair({ w, d, h, color = C.walnut }: PaintedSize) {
  const seat = h / 2
  const leg = Math.min(3.5, w * 0.1)
  return (
    <group>
      <Legs w={w} d={d} h={seat - 2} leg={leg} color={color} />
      <Rounded size={[w, 4, d]} at={[0, seat - 2, 0]} color={color} r={1.5} />
      {[-1, 1].map((sx) => (
        <Box key={sx} size={[leg, h - seat, leg]} at={[(sx * (w - leg)) / 2, seat + (h - seat) / 2, -d / 2 + leg / 2]} color={color} />
      ))}
      <Rounded size={[w, (h - seat) * 0.55, 2.5]} at={[0, h - (h - seat) * 0.275, -d / 2 + leg / 2]} color={color} r={1} />
    </group>
  )
}

/** A weighted foot, a thin pole and a lit fabric shade. */
export function FloorLamp({ w, d, h, color = C.linen }: PaintedSize) {
  const r = Math.min(w, d) / 2
  const shade = Math.min(28, h * 0.25)
  return (
    <group>
      <Cyl r={r * 0.7} h={2.5} at={[0, 1.25, 0]} color={C.black} seg={32} />
      <Cyl r={0.9} h={h - shade / 2} at={[0, (h - shade / 2) / 2, 0]} color={C.black} seg={12} />
      <mesh position={[0, h - shade / 2, 0]}>
        <cylinderGeometry args={[r * 0.6, r, shade, 32, 1, true]} />
        <meshStandardMaterial color={color} emissive={color === C.linen ? C.lamplight : color} emissiveIntensity={0.35} side={DoubleSide} />
      </mesh>
    </group>
  )
}
