import { defaultPower } from '../../data/workstation'
import type { PowerSettings } from '../model'
import type { Scene } from '../scene/types'
import { cableChecks } from './cable'
import { clearanceChecks } from './clearance'
import { collisionChecks } from './collisions'
import { doorChecks } from './doorSwing'
import { ergonomicsChecks } from './ergonomics'
import { loadChecks } from './load'
import { powerChecks } from './power'
import type { CheckResult } from './types'
import { walkwayChecks } from './walkway'
import { workstationChecks } from './workstation'

/** `walkways: false` leaves out the walking routes, which take nearly all of the time in a big room. */
export function runChecks(scene: Scene, power: PowerSettings = defaultPower(), { walkways = true } = {}): CheckResult[] {
  const desk =
    scene.workstations.length > 0
      ? [...workstationChecks(scene), ...ergonomicsChecks(scene), ...loadChecks(scene), ...powerChecks(scene, power), ...cableChecks(scene)]
      : []
  return [...doorChecks(scene), ...collisionChecks(scene), ...(walkways ? walkwayChecks(scene) : []), ...clearanceChecks(scene), ...desk]
}
