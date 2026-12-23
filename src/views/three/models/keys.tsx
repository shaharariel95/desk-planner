import { Instance, Instances } from '@react-three/drei'
import { useMemo } from 'react'
import { keyGrid } from './geometry'

/** One draw call for every key on a board, at height `y`. */
export function Keys({ w, d, cols, rows, y, height, color }: { w: number; d: number; cols: number; rows: number; y: number; height: number; color: string }) {
  const keys = useMemo(() => keyGrid(w, d, cols, rows), [w, d, cols, rows])
  if (keys.length === 0) {
    return null
  }
  return (
    <Instances limit={keys.length}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} />
      {keys.map((k, i) => (
        <Instance key={i} position={[k.x, y + height / 2, k.z]} scale={[k.w, height, k.d]} />
      ))}
    </Instances>
  )
}
