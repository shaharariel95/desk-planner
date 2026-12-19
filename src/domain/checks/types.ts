export type CheckStatus = 'pass' | 'warn' | 'fail'
export type CheckUnit = 'cm' | 'deg' | 'kg' | 'W' | 'm'

export interface CheckResult {
  id: string
  title: string
  status: CheckStatus
  value: number | null
  unit: CheckUnit
  threshold: string
  message: string
  involves: string[]
}

export function statusAtLeast(value: number, pass: number, warn: number): CheckStatus {
  if (value >= pass) {
    return 'pass'
  }
  if (value >= warn) {
    return 'warn'
  }
  return 'fail'
}
