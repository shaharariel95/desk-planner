import { COLOURS as C } from './colours'
import { Box } from './parts'

const BAR = 5
const DEPTH = 7
const SPLIT_FROM = 100

/** A frame round the hole, centred on it, with glass and a sill on the room side; patio doors meet in the middle. */
export function WindowFrame({ w, h, patio }: { w: number; h: number; patio: boolean }) {
  const bar = Math.min(BAR, w / 6, h / 6)
  const split = patio || w >= SPLIT_FROM
  return (
    <group>
      <Box size={[w, bar, DEPTH]} at={[0, h / 2 - bar / 2, 0]} color={C.white} />
      <Box size={[w, bar, DEPTH]} at={[0, -h / 2 + bar / 2, 0]} color={C.white} />
      {[-1, 1].map((sx) => (
        <Box key={sx} size={[bar, h - 2 * bar, DEPTH]} at={[(sx * (w - bar)) / 2, 0, 0]} color={C.white} />
      ))}
      {split && <Box size={[bar * (patio ? 1.4 : 0.8), h - 2 * bar, DEPTH * 0.8]} at={[0, 0, 0]} color={C.white} />}
      <mesh>
        <boxGeometry args={[Math.max(0.05, w - 2 * bar), Math.max(0.05, h - 2 * bar), 0.6]} />
        <meshStandardMaterial color={C.glassPane} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      {!patio && <Box size={[w + 6, 2, 12]} at={[0, -h / 2 - 1, 6]} color={C.white} />}
    </group>
  )
}
