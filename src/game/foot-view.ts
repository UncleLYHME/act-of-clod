import type * as THREE from 'three'
import { incline } from '../world/harbour/spiral.ts'
import type { Fling } from './fling.ts'
import type { Game } from './game.ts'
import type { FootView } from './shoulder.ts'

/** Find a useful view for the place the walker is in. A fallen
 * passenger needs to be seen over the sides of the van too. */
export function footView({ walker, town, guide, rig }: Game, { foot, strolling }: Fling, target: THREE.Vector3): FootView | undefined {
  if (!foot) {
    if (!strolling) return
    const rail = town.railway.view(target, true)
    if (!rail) return
    const at = target.clone().setY(Math.max(target.y, 1.39))
    return { at, slope: null, turnTo: rail.heading, railPitch: rail.pitch, recovering: true }
  }
  if (foot.drive.car) return
  const { pos } = walker, { yaw } = rig, { doorway } = foot
  const rail = town.railway.view(pos), orbit = town.playground.whirl.view(pos)
  return {
    at: pos, orbit, field: Math.max(orbit?.weight ?? 0, foot.mowing.busy && !rig.calm ? .26 : 0, town.pitch.view(pos), rig.calm ? 0 : town.railway.clock.view(pos)),
    striker: town.striker.view(pos, yaw) || (rig.calm ? 0 : town.playground.view(pos, yaw)),
    sidestep: foot.mowing.side(yaw) ?? town.stunts.stand.view(pos, yaw) ?? town.wash.pump.side(pos, yaw) ?? town.carts.side(pos, yaw)
      ?? town.railway.sprinkler.side(pos, yaw),
    airborne: !walker.grounded, recovering: walker.recovering, panorama: foot.panorama, mowing: foot.mowing.busy,
    hand: doorway.focus, turnTo: foot.mowing.heading ?? doorway.heading ?? foot.stairHeading ?? town.wheel.heading(pos) ?? rail?.heading,
    railPitch: rail?.pitch, workingHand: doorway.workingHand, gate: town.doors.entranceAt(pos, 5.5),
    slope: town.wheel.incline(pos, yaw) ??
      (doorway.drawingShut || town.gardens.inside(pos) || town.atCounter(pos) ? 0 :
        guide.inside || guide.tower ? guide.slope(yaw) : incline(pos, yaw)),
  }
}
