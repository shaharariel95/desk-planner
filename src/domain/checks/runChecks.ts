import type { Scene } from '../scene/types'
import { collisionChecks } from './collisions'
import { doorChecks } from './doorSwing'
import { ergonomicsChecks } from './ergonomics'
import type { CheckResult } from './types'
import { walkwayChecks } from './walkway'
import { workstationChecks } from './workstation'

export function runChecks(scene: Scene): CheckResult[] {
  return [...doorChecks(scene), ...collisionChecks(scene), ...walkwayChecks(scene), ...workstationChecks(scene), ...ergonomicsChecks(scene)]
}
