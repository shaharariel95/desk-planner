import { COLOURS as C } from './colours'
import { Box, Rounded, type SizeCm } from './parts'

const HOOKS = 5
const BAR = 12
const COATS = [
  { hook: 0, length: 78, color: '#7a5c48' },
  { hook: 2, length: 66, color: '#2f3e4e' },
  { hook: 4, length: 84, color: '#5c6650' },
]

/** Collar, a body that flares toward the hem, and two sleeves, hanging down from y = 0. */
export function Coat({ width, length, depth, color }: { width: number; length: number; depth: number; color: string }) {
  const hem = width / 2
  const sleeve = width * 0.12
  return (
    <group>
      <mesh position={[0, -3, 0]} scale={[1, 0.6, 0.7]}>
        <sphereGeometry args={[width * 0.13, 16, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, -6 - length / 2, 0]} scale={[1, 1, depth / width]}>
        <cylinderGeometry args={[hem * 0.66, hem, length, 24]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (hem - sleeve), -6 - length * 0.3, 0]} rotation={[0, 0, sx * 0.12]} scale={[1, 1, 0.8]}>
          <cylinderGeometry args={[sleeve * 0.83, sleeve, length * 0.55, 12]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  )
}

/** A wooden bar of hooks fixed to the wall at the back of the box, with three coats hanging from it. */
export function CoatRack({ w, d, h }: SizeCm) {
  const coatW = Math.min(30, w / 3)
  const step = (w - coatW) / (HOOKS - 1)
  const back = -d / 2
  const bar = Math.min(BAR, h / 4)
  const hookY = h - bar / 2 - 1
  const hookOut = Math.min(6, d / 4)
  const coatDepth = Math.min(coatW * 0.38, (d - hookOut - 3) / 2)
  return (
    <group>
      <Rounded size={[w, bar, 2.4]} at={[0, h - bar / 2, back + 1.2]} color={C.wood} r={0.6} />
      {Array.from({ length: HOOKS }, (_, i) => (
        <group key={i} position={[-w / 2 + coatW / 2 + i * step, hookY, back + 2.4]}>
          <Box size={[1.4, 1.4, hookOut]} at={[0, 0, hookOut / 2]} color={C.black} />
          <Box size={[1.4, 4, 1.4]} at={[0, 1.6, hookOut]} color={C.black} />
        </group>
      ))}
      {coatDepth > 0 &&
        COATS.map((c) => (
          <group key={c.hook} position={[-w / 2 + coatW / 2 + c.hook * step, hookY, back + 2.4 + hookOut + coatDepth / 2]}>
            <Coat width={coatW} length={Math.max(1, Math.min(c.length, h - 14))} depth={coatDepth} color={c.color} />
          </group>
        ))}
    </group>
  )
}
