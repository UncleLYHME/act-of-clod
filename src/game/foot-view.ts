import type * as THREE from 'three'
import { incline } from '../world/harbour/spiral.ts'
import type { Controls } from '../core/input.ts'
import type { Fling } from './fling.ts'
import type { Game } from './game.ts'
import type { FootView } from './shoulder.ts'

/** Find a useful view for the place the walker is in. A fallen
 * passenger needs to be seen over the sides of the van too. */
function footView({ walker, town, guide, rig }: Game, { foot, strolling }: Fling, target: THREE.Vector3): FootView | undefined {
  if (!foot) {
    if (!strolling) return
    const rail = town.railway.view(target, true)
    if (!rail) return
    const at = target.clone().setY(Math.max(target.y, 1.39))
    return { at, slope: null, turnTo: rail.heading, railPitch: rail.pitch, recovering: true }
  }
  if (foot.drive.car) return
  const { pos } = walker, { yaw } = rig, { doorway } = foot
  const counter = town.districts.watch(pos, yaw)
  const boat = town.districts.boatyard.view(pos, yaw)
  const rail = town.railway.view(pos), orbit = town.playground.whirl.view(pos), lookout = town.wheel.lookout(pos)
  return {
    at: pos, orbit, field: Math.max(orbit?.weight ?? 0, foot.mowing.busy && !rig.calm ? .26 : 0, town.pitch.view(pos), rig.calm ? 0 : town.railway.clock.view(pos)),
    striker: town.striker.view(pos, yaw) || (rig.calm ? 0 : town.playground.view(pos, yaw)),
    valve: town.railway.valve(pos, yaw),
    sidestep: foot.mowing.side(yaw) ?? town.stunts.stand.view(pos, yaw) ?? town.wash.pump.side(pos, yaw) ?? town.carts.side(pos, yaw)
      ?? town.railway.sprinkler.side(pos, yaw) ?? town.districts.post.side(pos, yaw) ?? town.districts.works.side(pos, yaw)
      ?? boat?.side,
    airborne: !walker.grounded, recovering: walker.recovering, panorama: foot.panorama, mowing: foot.mowing.busy,
    hand: doorway.focus, atLatch: doorway.atLatch,
    lookout, turnTo: foot.mowing.heading ?? doorway.heading ?? foot.stairHeading ?? (lookout ? 0 : rail?.heading),
    railPitch: rail?.pitch ?? (boat?.wide ? -.384 : undefined), pullBack: boat?.wide,
    workingHand: doorway.workingHand, gate: town.doors.entranceAt(pos, 5.5),
    counterTurn: counter?.turn,
    slope: counter?.slope ?? town.wheel.incline(pos, yaw) ?? town.harbour.ferry.incline(pos, yaw) ?? town.districts.incline(pos, yaw) ??
      town.counterSlope(pos, yaw) ?? (doorway.drawingShut || town.gardens.inside(pos) ? 0 :
        guide.inside || guide.tower ? guide.slope(yaw) : incline(pos, yaw)),
  }
}

/** The chase view follows the same path behind the car while the driver
 * looks round inside. Leave the handle in view when getting in or out. */
export function followFlight(game: Game, fling: Fling, camera: THREE.PerspectiveCamera, c: Controls, at: THREE.Vector3, vel: THREE.Vector3, dt: number): void {
  const { rig, walker, town } = game, { foot } = fling, change = foot?.drive.transfer
  const seat = rig.driverView.choose(foot?.drive, c)
  if (change) return rig.boarding(change.focus, change.yaw, change.view, c.lookX, c.lookY, dt, walker.pos)
  const walk = footView(game, fling, at)
  const cabin = !foot && fling.strolling ? town.wheel.cabin(at, camera.position) : undefined
  // Line up behind the centre of the car to miss the moving brushes.
  const wash = foot?.drive.car ? town.wash.view(walker.pos) : 0
  at.x += (walker.pos.x - at.x) * wash
  rig.follow(at, vel, { x: seat ? 0 : c.lookX, y: seat ? 0 : c.lookY, rear: c.grab, jump: town.stunts.view(at), wash, slow: fling.slow }, dt,
    foot ? null : cabin ?? town.outlook(at), foot?.drive.car ? walker.yaw : null, walk)
  const { wreck } = rig.driverView, car = foot?.drive.car
  if (!car?.spec.axles || car.state !== 'home' || rig.calm || game.guide.trial || town.lift.busy || foot?.drive.busy || rig.filming) wreck.reset()
  else if (wreck.frame(game.physics, car, c, !!seat, camera.aspect, dt)) return rig.driverView.draw(camera, null, c, false, dt)
  if (seat) rig.driverView.draw(camera, seat, c, rig.calm, dt)
}
