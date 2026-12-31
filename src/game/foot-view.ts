import { summit } from '../world/city/terrain.ts'
import { pitchAt } from '../world/football.ts'
import { MathUtils, type PerspectiveCamera, type Vector3 } from 'three'
import { incline } from '../world/harbour/spiral.ts'
import type { Controls } from '../core/input.ts'
import type { Fling } from './fling.ts'
import type { Game } from './game.ts'
import type { FootView } from './shoulder.ts'

/** Find a useful view for the place the walker is in. A fallen
 * passenger needs to be seen over the sides of the van too. */
function footView({ walker, town, guide, rig }: Game, { foot, strolling }: Fling, target: Vector3): FootView | undefined {
  if (!foot) {
    if (!strolling) return
    const rail = town.railway.view(target, true)
    if (!rail) return
    const at = target.clone().setY(Math.max(target.y, 1.39))
    return { at, slope: null, turnTo: rail.heading, railPitch: rail.pitch, recovering: true }
  }
  if (foot.drive.car) return
  const { pos } = walker, { yaw } = rig, { doorway } = foot
  if (foot.sitting) {
    const { seat } = foot.sitting
    if (town.east.transit.trains.some(t => t.body === seat.thing)) {
      // Face the opposite window from inside the carriage. A shoulder
      // camera here would be outside the train or behind a door post.
      return { at: pos, slope: 0, seated: true, turnTo: Math.PI - seat.yaw, counterPitch: -.055 }
    }
    if (Math.abs(pos.x - summit.x) < 4 && Math.abs(pos.z - summit.z) < 4) {
      target.copy(pos).y += .73
      return { at: pos, slope: null, seated: true, turnTo: Math.PI - foot.sitting.seat.yaw, railPitch: -.29 }
    }
    const set = foot.visit.remote?.receiver
    if (set && set.verb !== 'TV on') {
      target.copy(pos).lerp(set.at, .45)
      target.y += .85
      return { at: pos, slope: null, seated: true, detail: .82, sidestep: .142, inspectPitch: -.14,
        turnTo: Math.PI - foot.sitting.seat.yaw }
    }
    target.copy(pos).y += .49
    return { at: pos, slope: null, seated: true, detail: .78, sidestep: .32, inspectPitch: -.228 }
  }
  const use = foot.visit.counter(yaw)
  if (use && !foot.drive.busy && !foot.hook.active && !doorway.busy) {
    return { at: pos, slope: 0, counterPitch: use.pitch, turnTo: use.yaw }
  }
  const counter = town.districts.watch(pos, yaw)
  const boat = town.districts.boatyard.view(pos, yaw)
  const ice = rig.calm || !walker.grounded ? undefined : town.districts.ices.glance(pos, yaw, target)
  const rail = town.railway.view(pos), orbit = town.playground.whirl.view(pos), lookout = town.wheel.lookout(pos)
  // Track a running flip from the side. This clears the lip before the
  // jumper drops below it. The usual shoulder view yields to manual look.
  const flip = walker.flips.attempted ? -1.26 * MathUtils.smoothstep(Math.hypot(walker.vel.x, walker.vel.z), 1, 3) : undefined
  const { boot } = foot.smack
  const pushing = foot.mowing.busy || foot.pushCar.busy
  const lighter = foot.fuel.tricks.lighter
  const gesture = foot.carry ? foot.carry.side : boot?.kind === 'kick' ? (boot.left ? 1.02 : -1.02) : foot.wave.side
  return {
    at: pos, orbit, field: Math.max(orbit?.weight ?? 0, pushing && !rig.calm ? .26 : 0, pitchAt(town, pos).view(pos), rig.calm ? 0 : town.railway.clock.view(pos)),
    striker: town.striker.view(pos, yaw) || (rig.calm ? 0 : town.playground.view(pos, yaw)),
    valve: town.railway.valve(pos, yaw),
    gesture: walker.grounded ? gesture : undefined, detail: lighter?.hand.weight,
    carrying: foot.carry?.reach?.weight, nozzle: foot.fuel.busy,
    sidestep: lighter ? foot.fuel.tricks.angle : flip ?? foot.fuel.side(yaw) ?? foot.mowing.side(yaw) ?? town.stunts.stand.view(pos, yaw)
      ?? town.wash.pump.side(pos, yaw) ?? town.carts.side(pos, yaw) ?? town.railway.sprinkler.side(pos, yaw)
      ?? town.districts.post.side(pos, yaw) ?? town.districts.works.side(pos, yaw)
      ?? boat?.side ?? ice?.side ?? town.districts.picnic.side(pos, yaw, rig.calm || !walker.grounded ? undefined : target),
    airborne: !walker.grounded, falling: walker.flips.attempted && walker.vel.y < -4.5,
    recovering: walker.recovering, panorama: foot.panorama, mowing: pushing,
    hand: doorway.focus, atLatch: doorway.atLatch,
    lookout, turnTo: foot.pushCar.heading ?? foot.mowing.heading ?? doorway.heading ?? foot.stairHeading ?? (lookout ? 0 : rail?.heading),
    railPitch: rail?.pitch ?? (boat?.wide ? -.384 : ice?.wide ? -.166 : undefined), pullBack: boat?.wide ?? ice?.wide,
    workingHand: doorway.workingHand, gate: town.doors.entranceAt(pos, 5.5),
    counterTurn: counter?.turn,
    slope: counter?.slope ?? town.wheel.incline(pos, yaw) ?? town.harbour.ferry.incline(pos, yaw) ?? town.districts.incline(pos, yaw) ??
      town.counterSlope(pos, yaw) ?? (doorway.drawingShut || town.gardens.inside(pos) ? 0 :
        guide.inside || guide.tower ? guide.slope(yaw) : incline(pos, yaw)),
  }
}

/** The chase view follows the same path behind the car while the driver
 * looks round inside. Leave the handle in view when getting in or out. */
export function followFlight(game: Game, fling: Fling, camera: PerspectiveCamera, c: Controls, at: Vector3, vel: Vector3, dt: number): void {
  const { rig, walker, town } = game, { foot } = fling, change = foot?.drive.transfer
  const seat = rig.driverView.choose(foot?.drive, c)
  if (change) return rig.boarding(change.focus, change.yaw, change.view, c.lookX, c.lookY, dt, walker.pos)
  // Stay by the window instead of pulling out to the chase camera
  // while sitting in the back or climbing across the console.
  if (foot?.drive.passenger && !foot.drive.overturned && !rig.calm) {
    const { car, seatIndex, changing } = foot.drive
    const index = changing?.to ?? seatIndex
    const [x, y, z] = car!.spec.cabin!.seats[index]!.at
    at.set(x, y + .29, z).applyQuaternion(car!.body.rotation()).add(walker.pos)
    const side = Math.sign(x) * (car!.spec.axles?.truck ? 1.53 : index > 1 ? 1.81 : 1.98)
    rig.driverView.wreck.reset()
    return rig.boarding(at, walker.yaw, side, c.lookX, c.lookY, dt, walker.pos, true)
  }
  if (foot?.hook.active) return rig.hook(walker.pos, c.lookX, c.lookY, dt, foot.hook.winch)
  // The chest goes round the hips. Follow the jump without circling with it.
  if (foot && walker.flips.active) {
    at.copy(walker.pos)
    at.y += .22
  }
  const walk = footView(game, fling, at)
  if (walk && foot && !rig.calm && !walk.nozzle) {
    const inspection = foot.panels.inspect(at, dt, camera.aspect < .92)
    if (inspection) {
      walk.detail = inspection * (camera.aspect < .92 ? .64 : .835)
      walk.inspectPitch = foot.panels.pitch
      walk.sidestep = foot.panels.side ?? walk.sidestep
    }
  }
  const cabin = !foot && fling.strolling ? town.wheel.cabin(at, camera.position) : undefined
  // Line up behind the centre of the car to miss the moving brushes.
  const car = foot?.drive.car
  const wash = car ? town.wash.view(walker.pos) : 0
  const { ices, taxi } = town.districts
  const show = seat || rig.calm || c.grab ? 0 : car === ices.van ? ices.showcase : car?.spec.axles?.meter ? taxi.showcase : 0
  // Follow the passenger side low enough to see both the latch and
  // the step. Keep the full distance on a narrow portrait screen.
  const boarding = car?.spec.axles?.meter ? show : 0
  if (boarding) {
    at.lerp(walker.pos, .67 * boarding)
    at.x += Math.cos(walker.yaw) * .46 * boarding
    at.z -= Math.sin(walker.yaw) * .46 * boarding
  }
  const pullIn = boarding * 1.71 * MathUtils.smoothstep(camera.aspect, .66, 1.29)
  // A van's driver sits over the front axle. Frame the whole vehicle
  // while manoeuvring, then lead with the cab as the road opens up.
  if (car?.spec.axles?.truck && !c.grab) {
    const slow = 1 - MathUtils.smoothstep(vel.length(), 2, 10)
    at.lerp(walker.pos, (.57 + .39 * Math.abs(show)) * slow * (1 - wash))
  }
  at.x += (walker.pos.x - at.x) * wash
  rig.follow(at, vel, { x: seat ? 0 : c.lookX, y: seat ? 0 : c.lookY, rear: c.grab, jump: town.stunts.view(at),
    bumper: walker.pos.y, pullIn, wash: wash + .58 * Math.abs(show), slow: fling.slow }, dt,
    foot ? null : cabin ?? town.outlook(at), car ? walker.yaw - .982 * show - .2 * boarding : null, walk)
  const { wreck } = rig.driverView
  if (!car?.spec.axles || foot?.drive.passenger || car.state !== 'home' || rig.calm || game.guide.trial || town.lift.busy || foot?.drive.busy || rig.filming) wreck.reset()
  else if (wreck.frame(game.physics, car, c, !!seat, camera.aspect, dt)) return rig.driverView.draw(camera, null, c, false, dt)
  if (seat) rig.driverView.draw(camera, seat, c, rig.calm, dt)
}
