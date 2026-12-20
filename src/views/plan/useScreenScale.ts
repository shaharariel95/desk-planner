import { useLayoutEffect, useState, type RefObject } from 'react'

/** Screen px per plan cm; 1 where the browser can't say (tests). */
export function useScreenScale(ref: RefObject<SVGGElement | null>): number {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const measure = (): void => {
      const svg = ref.current?.ownerSVGElement
      const matrix = svg && typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null
      const next = matrix && matrix.a > 0 ? matrix.a : 1
      setScale((s) => (Math.abs(s - next) < 1e-6 ? s : next))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })
  return scale
}
