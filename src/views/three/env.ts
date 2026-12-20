export function canUseWebGL(doc: Document = document): boolean {
  try {
    const canvas = doc.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export function prefersReducedMotion(win: Pick<Window, 'matchMedia'> = window): boolean {
  if (typeof win.matchMedia !== 'function') {
    return false
  }
  return win.matchMedia('(prefers-reduced-motion: reduce)').matches
}
