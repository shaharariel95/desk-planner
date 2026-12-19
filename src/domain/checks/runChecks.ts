import type { Scene } from '../scene/types'
import { collisionChecks } from './collisions'
import { doorChecks } from './doorSwing'
import type { CheckResult } from './types'
import { walkwayChecks } from './walkway'

export function runChecks(scene: Scene): CheckResult[] {
  return [...doorChecks(scene), ...collisionChecks(scene), ...walkwayChecks(scene)]
}
