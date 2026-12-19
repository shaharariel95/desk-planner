export type Units = 'cm' | 'in'

const CM_PER_INCH = 2.54

export function cmToIn(cm: number): number {
  return cm / CM_PER_INCH
}

export function inToCm(inch: number): number {
  return inch * CM_PER_INCH
}

export function formatLength(cm: number, units: Units, digits = 0): string {
  if (units === 'in') {
    return `${cmToIn(cm).toFixed(digits)}″`
  }
  return `${cm.toFixed(digits)} cm`
}
