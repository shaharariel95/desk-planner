export const INLINE_PROPS = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'opacity',
  'fill-opacity',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline',
  'display',
  'visibility',
] as const

const SVG_NS = 'http://www.w3.org/2000/svg'

function inlineStyles(source: Element, target: Element): void {
  const computed = getComputedStyle(source)
  const style = INLINE_PROPS.map((p) => [p, computed.getPropertyValue(p)] as const)
    .filter(([, value]) => value !== '')
    .map(([p, value]) => `${p}:${value}`)
    .join(';')
  if (style === '') {
    target.removeAttribute('style')
  } else {
    target.setAttribute('style', style)
  }
  target.removeAttribute('class')
  target.removeAttribute('tabindex')
  for (const attr of [...target.attributes]) {
    if (attr.name.startsWith('on')) {
      target.removeAttribute(attr.name)
    }
  }
}

export function viewBoxSize(svg: SVGSVGElement): { width: number; height: number } {
  const [, , width = 0, height = 0] = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
  return { width, height }
}

export function serializeSvg(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement
  const sources = [svg, ...svg.querySelectorAll('*')]
  const targets = [clone, ...clone.querySelectorAll('*')]
  sources.forEach((source, i) => {
    const target = targets[i]
    if (target) {
      inlineStyles(source, target)
    }
  })
  for (const control of clone.querySelectorAll('[data-no-export]')) {
    control.remove()
  }
  for (const shown of clone.querySelectorAll<SVGElement>('[data-export-show]')) {
    shown.style.removeProperty('display')
    if (shown.getAttribute('style') === '') {
      shown.removeAttribute('style')
    }
  }
  const { width, height } = viewBoxSize(svg)
  clone.setAttribute('xmlns', SVG_NS)
  clone.setAttribute('width', `${width}cm`)
  clone.setAttribute('height', `${height}cm`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`
}

export async function svgToPng(svgText: string, widthPx: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(widthPx * 2)
    canvas.height = Math.round((canvas.width * image.naturalHeight) / image.naturalWidth)
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('No 2D canvas')
    }
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}
