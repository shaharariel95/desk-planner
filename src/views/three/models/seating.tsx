import { DoubleSide } from 'three'
import { COLOURS as C } from './colours'
import { sofaSeats } from './geometry'
import { Box, Cyl, Rounded, type PaintedSize, type SizeCm } from './parts'

/** How far the backrest rises above the chair's box, which ends at the seat. */
export const CHAIR_BACK = 50
const STAR_ARMS = 5

/** An office chair whose seat top is the top of its box; the backrest rises above it. */
export function Chair({ w, d, h }: SizeCm) {
  const reach = Math.max(1, Math.min(w, d) / 2 - 2)
  const caster = Math.min(2.5, reach / 3, h / 6)
  const base = Math.min(7, h / 3)
  const cushion = Math.min(7, h / 4)
  const lift = h - cushion - 3 - base
  const shell = w * 0.6
  return (
    <group>
      {Array.from({ length: STAR_ARMS }, (_, i) => (i * 2 * Math.PI) / STAR_ARMS).map((a) => (
        <group key={a} rotation={[0, a, 0]}>
          <Box size={[3, 2.5, reach]} at={[0, base - 1.25, reach / 2]} color={C.black} />
          <mesh position={[0, caster, reach - caster]}>
            <sphereGeometry args={[caster, 16, 12]} />
            <meshStandardMaterial color={C.graphite} />
          </mesh>
        </group>
      ))}
      {lift > 0 && <Cyl r={2.4} h={lift} at={[0, base + lift / 2, 0]} color={C.alu} />}
      <Box size={[16, 3, 16]} at={[0, h - cushion - 1.5, 0]} color={C.black} />
      <Rounded size={[w * 0.9, cushion, d * 0.78]} at={[0, h - cushion / 2, d * 0.06]} color={C.fabric} r={3} />
      <Box size={[6, 18, 2.5]} at={[0, h + 4, -d * 0.36]} color={C.black} rot={[-0.15, 0, 0]} />
      {/* the shell is an arc one radius from its axis, so the axis goes one radius in front of the back */}
      <group position={[0, h + 6 + (CHAIR_BACK - 6) / 2, -d * 0.4 + shell]} rotation={[-0.12, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[shell, shell, CHAIR_BACK - 8, 32, 1, true, Math.PI - 0.6, 1.2]} />
          <meshStandardMaterial color={C.fabric} side={DoubleSide} />
        </mesh>
      </group>
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Box size={[2.5, 20, 2.5]} at={[sx * w * 0.42, h + 8, 0]} color={C.black} />
          <Rounded size={[6, 2.5, d * 0.4]} at={[sx * w * 0.42, h + 18, d * 0.02]} color={C.black} r={1} />
        </group>
      ))}
    </group>
  )
}

/** Base, back, arms and feet, with two or three seat and back cushions. */
export function Sofa(size: PaintedSize) {
  const arm = Math.min(18, size.w / 6)
  return <Upholstered {...size} arm={arm} seats={sofaSeats(size.w - 2 * arm)} />
}

export function Armchair(size: PaintedSize) {
  return <Upholstered {...size} arm={Math.min(16, size.w / 5)} seats={1} />
}

function Upholstered({ w, d, h, arm, seats, color = C.sofa }: PaintedSize & { arm: number; seats: number }) {
  const cushion = color === C.sofa ? C.cushion : color
  const feet = Math.min(8, h / 8)
  const seat = h * 0.52
  const armTop = h * 0.73
  const back = Math.min(22, d / 3)
  const inner = w - 2 * arm
  const cw = inner / seats
  const cushionD = d - back - 2
  return (
    <group>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={2} h={feet} seg={12} at={[(sx * (w - 10)) / 2, feet / 2, (sz * (d - 10)) / 2]} color={C.wood} />),
      )}
      <Rounded size={[w, seat - feet - 12, d]} at={[0, feet + (seat - feet - 12) / 2, 0]} color={color} r={3} />
      <Rounded size={[w, h - feet, back]} at={[0, feet + (h - feet) / 2, -d / 2 + back / 2]} color={color} r={5} />
      {[-1, 1].map((sx) => (
        <Rounded key={sx} size={[arm, armTop - feet, d]} at={[(sx * (w - arm)) / 2, feet + (armTop - feet) / 2, 0]} color={color} r={6} />
      ))}
      {Array.from({ length: seats }, (_, i) => {
        const x = -inner / 2 + cw * (i + 0.5)
        return (
          <group key={i}>
            <Rounded size={[cw - 1, 12, cushionD]} at={[x, seat - 6, -d / 2 + back + 2 + cushionD / 2]} color={cushion} r={4} />
            <Rounded size={[cw - 2, h - seat - 6, Math.min(16, cushionD / 2)]} at={[x, seat + (h - seat - 6) / 2, -d / 2 + back + 6]} color={cushion} r={6} rot={[-0.15, 0, 0]} />
          </group>
        )
      })}
    </group>
  )
}
