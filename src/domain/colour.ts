/** Colours by name, as an AI or a person would write them. */
export const COLOUR_NAMES: Record<string, string> = {
  white: '#f7f7f4',
  cream: '#f3ead3',
  beige: '#d9c7a7',
  'light grey': '#d0d3d4',
  grey: '#8f9599',
  'dark grey': '#4b5055',
  black: '#222426',
  oak: '#b98f5a',
  pine: '#dcb87c',
  birch: '#e3cfa9',
  walnut: '#6e4a2f',
  brown: '#7b5236',
  terracotta: '#c0643f',
  red: '#b5342b',
  pink: '#e3a3ab',
  orange: '#dd8033',
  mustard: '#c99a2e',
  yellow: '#ecc94b',
  gold: '#c6a052',
  silver: '#bfc4c8',
  olive: '#7d7f45',
  sage: '#a3b18a',
  green: '#4c8055',
  'dark green': '#29513a',
  teal: '#2f7f7f',
  'light blue': '#a9cbe0',
  blue: '#3f74a8',
  navy: '#24395c',
  purple: '#74518c',
}

/** A colour as `#rrggbb`, from a name or from hex with or without its `#`. */
export function colourFrom(text: string): string | null {
  const key = text.trim().toLowerCase().replace(/[\s_-]+/g, ' ').replace('gray', 'grey')
  const named = Object.hasOwn(COLOUR_NAMES, key) ? COLOUR_NAMES[key] : undefined
  if (named) {
    return named
  }
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(key)?.[1]
  if (!hex) {
    return null
  }
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`
}

/** The colour's name when it has one, for text. */
export function colourName(hex: string): string {
  return Object.entries(COLOUR_NAMES).find(([, value]) => value === hex)?.[0] ?? hex
}
