import { Keys } from './keys'
import { COLOURS as C } from './colours'
import { Box, Cyl, Rounded, type SizeCm } from './parts'

const GLASS = 0.3
const VENT_PITCH = 2.2

/** A hollow case with a glass side, showing the board, graphics card, cooler and front fans inside. */
export function Tower({ w, d, h }: SizeCm) {
  const foot = Math.min(1.5, h / 10)
  const body = h - foot
  const wall = Math.min(1.5, w / 8, body / 8)
  const panel = Math.min(1, d / 10)
  const inner = { x: -w / 2 + wall, w: w - 2 * wall, d: d - wall - panel }
  const fanR = Math.max(0.1, Math.min(inner.w, body) * 0.28)
  const vents = Math.max(0, Math.floor((body - 16) / VENT_PITCH))
  return (
    <group>
      <Rounded size={[wall, body, d]} at={[-w / 2 + wall / 2, foot + body / 2, 0]} color={C.graphite} r={0.8} />
      <Box size={[w, wall, d]} at={[0, h - wall / 2, 0]} color={C.graphite} />
      <Box size={[w, wall, d]} at={[0, foot + wall / 2, 0]} color={C.graphite} />
      <Box size={[w, body, wall]} at={[0, foot + body / 2, -d / 2 + wall / 2]} color={C.graphite} />
      <Box size={[inner.w * 0.85, body * 0.2, inner.d * 0.9]} at={[0, foot + wall + body * 0.1, 0]} color={C.black} />
      <Box size={[0.6, body * 0.62, inner.d * 0.62]} at={[inner.x + 0.6, foot + body * 0.58, -d * 0.1]} color={C.board} />
      <Box size={[inner.w * 0.6, 3.5, inner.d * 0.58]} at={[inner.x + inner.w * 0.35, foot + body * 0.45, -d * 0.08]} color={C.steel} />
      <Box size={[inner.w * 0.6, 0.3, inner.d * 0.5]} at={[inner.x + inner.w * 0.35, foot + body * 0.45 - 1.9, -d * 0.08]} color={C.accent} />
      <Rounded size={[inner.w * 0.4, inner.w * 0.4, inner.w * 0.4]} at={[inner.x + inner.w * 0.3, foot + body * 0.72, -d * 0.1]} color={C.steel} r={1} />
      {[0.3, 0.7].map((f) => (
        <mesh key={f} position={[0, foot + body * f, d / 2 - panel - 1.5]}>
          <torusGeometry args={[fanR, 0.6, 8, 32]} />
          <meshStandardMaterial color={C.accent} emissive={C.accent} emissiveIntensity={0.6} />
        </mesh>
      ))}
      <mesh position={[w / 2 - GLASS / 2, foot + body / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[Math.max(0.1, d - 3), Math.max(0.1, body - 3)]} />
        <meshStandardMaterial color={C.glass} transparent opacity={0.28} metalness={0.5} roughness={0.05} />
      </mesh>
      <Box size={[w - 1, body - 2, panel]} at={[0, foot + body / 2, d / 2 - panel / 2]} color={C.black} />
      {Array.from({ length: vents }, (_, i) => (
        <Box key={i} size={[w - 7, 0.5, 0.1]} at={[0, foot + 6 + i * VENT_PITCH, d / 2 - 0.05]} color={C.graphite} />
      ))}
      <Cyl r={0.9} h={0.2} at={[0, foot + body - 5, d / 2 - 0.1]} rot={[Math.PI / 2, 0, 0]} color={C.alu} />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => <Box key={`${sx}${sz}`} size={[3, foot, 4]} at={[(sx * (w - 4)) / 2, foot / 2, (sz * (d - 6)) / 2]} color={C.graphite} />),
      )}
    </group>
  )
}

export function MiniPc({ w, d, h }: SizeCm) {
  const top = Math.min(0.2, h / 10)
  return (
    <group>
      <Rounded size={[w, h - top, d]} at={[0, (h - top) / 2, 0]} color={C.alu} r={1.5} />
      <Box size={[w - 2, top, d - 2]} at={[0, h - top / 2, 0]} color={C.graphite} />
      <Cyl r={0.5} h={0.2} at={[w / 2 - 2, h * 0.5, d / 2 - 0.1]} rot={[Math.PI / 2, 0, 0]} color={C.accent} />
    </group>
  )
}

const LAPTOP_BASE = 1.6
const LAPTOP_LID = 0.6
const LAPTOP_OPEN = (110 * Math.PI) / 180

/** Base with keys and touchpad, the lid hinged at the back edge and opened to 110°. */
export function OpenLaptop({ w, d, h }: SizeCm) {
  const base = Math.min(LAPTOP_BASE, h)
  return (
    <group>
      <Rounded size={[w, base, d]} at={[0, base / 2, 0]} color={C.alu} r={0.6} />
      <Keys w={w * 0.86} d={d * 0.42} cols={14} rows={5} y={base} height={0.15} color={C.black} />
      <Box size={[w * 0.32, 0.1, d * 0.26]} at={[0, base + 0.02, d / 2 - d * 0.18]} color={C.steel} />
      <group position={[0, base, -d / 2]} rotation={[Math.PI - LAPTOP_OPEN, 0, 0]}>
        <Rounded size={[w, LAPTOP_LID, d]} at={[0, -LAPTOP_LID / 2, -d / 2]} color={C.alu} r={0.3} />
        <Box size={[w - 1.6, 0.1, d - 2]} at={[0, 0.03, -d / 2]} color={C.screen} />
      </group>
    </group>
  )
}

/** Shut and stood on its edge: a slab filling the box, with the hinge along the top. */
export function ClosedLaptop({ w, d, h }: SizeCm) {
  const hinge = Math.min(0.8, w / 2)
  return (
    <group>
      <Rounded size={[w, h, d]} at={[0, h / 2, 0]} color={C.alu} r={0.5} />
      <Cyl r={hinge / 2} h={d * 0.6} at={[0, h - hinge / 2, 0]} rot={[Math.PI / 2, 0, 0]} color={C.steel} />
    </group>
  )
}

export function Keyboard({ w, d, h }: SizeCm) {
  const body = h * 0.6
  return (
    <group>
      <Rounded size={[w, body, d]} at={[0, body / 2, 0]} color={C.graphite} r={0.5} />
      <Keys w={w * 0.94} d={d * 0.85} cols={15} rows={5} y={body} height={h - body} color={C.black} />
    </group>
  )
}

export function Mouse({ w, d, h }: SizeCm) {
  return (
    <group>
      <mesh scale={[w / 2, h, d / 2]}>
        <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={C.graphite} />
      </mesh>
      <Box size={[0.15, h * 0.4, d * 0.35]} at={[0, h * 0.75, d * 0.2]} color={C.black} />
    </group>
  )
}
