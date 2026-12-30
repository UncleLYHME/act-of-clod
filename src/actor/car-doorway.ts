import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import type { Sound } from '../audio/sound.ts'
import { TREAD } from '../audio/tread.ts'
import { FEET, RAPIER, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { type CarDoor, VAN_STEP } from '../world/car-door.ts'
import type { Boarding } from './boarding.ts'

const origin = new THREE.Vector3(), angle = new THREE.Quaternion()
const point = new THREE.Vector3(), delta = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0)
const face = new THREE.Quaternion(), spin = new THREE.Quaternion()
export const BOARD_SECONDS = 1.86, OUTER_LATCH = .164
/** Beyond this lean the step and hand holds no longer line up with the road. */
export const BOARD_UP = .79

// A front door needs a step back into the space occupied by an open rear leaf.
export function behind(car: Thing, door: CarDoor): CarDoor | undefined {
  if (door.seat < 2) return car.spec.axles?.doors.find(d => d.side === door.side && d.seat > 1 && d.angle > 0)
}

export function foldBehind(sound: Sound, car: Thing, door: CarDoor, h: number): boolean {
  const rear = behind(car, door)
  if (!rear) return false
  rear.pose(Math.max(0, rear.angle - 4.4 * h))
  if (!rear.angle) sound.play('carShut', { at: point.copy(car.body.translation()), k: .66 })
  return true
}

/** In car space, walk outside the tip of an already open door, then
 * past its trailing edge, before turning in towards the sill. */
export function roundDoor(door: CarDoor, from: THREE.Vector3, stand: THREE.Vector3): THREE.Vector3[] {
  const { side, jamb } = door
  if (door.angle) {
    const edge = door.edge(door.angle, point)
    if (from.z > edge.z - .24) {
      const x = edge.x + side * .53
      const route = [new THREE.Vector3(x, 0, Math.min(stand.z, edge.z - .48))]
      if (side * (x - from.x) > .16) route.unshift(new THREE.Vector3(x, 0, Math.max(from.z, edge.z + .47)))
      return route
    }
  }
  return side * from.x < jamb.width + .25 ? [new THREE.Vector3(stand.x, 0, from.z)] : []
}

/** Leave room for the full thickness of the panel at every point along
 * the arc. Vans also need space to step up onto the running board. */
export function clears(physics: Physics, car: Thing, path: Boarding, passer?: Thing): boolean {
  origin.copy(car.body.translation())
  angle.copy(car.body.rotation())
  const accept = passer ? (c: Collider) => c.parent() !== passer.body : undefined
  const { door } = path
  const { low, roof, front, back } = door.jamb
  if (door.step) {
    // A low crate or a fallen pole can be below the sweep of the panel
    // and still be in the path of the step as it slides out and forward.
    const { y, width, length } = VAN_STEP
    const tread = new RAPIER.Cuboid(width / 2, .052, length / 2)
    for (let i = 0; i <= 4; i++) {
      door.tread(point, i / 4).setY(y - .042).applyQuaternion(angle).add(origin)
      if (physics.world.intersectionWithShape(point, angle, tread, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        FEET, undefined, car.body, accept)) return false
    }
  }
  const shape = new RAPIER.Cuboid(.122, (roof - low) / 2, (front - back) / 2 + .036)
  const minimum = door.van ? 1.1 : .77
  // Include the narrowest usable angle even if the last bin or bollard
  // falls between two samples.
  const through = Math.ceil(minimum / .08)
  const steps = through + Math.ceil((path.arc - minimum) / .08)
  let free = 0
  for (let k = 1; k <= steps; k++) {
    const turn = k <= through ? minimum * k / through : minimum + (path.arc - minimum) * (k - through) / (steps - through)
    door.edge(turn, point).lerp(door.pivot, .5).setY((roof + low) / 2).applyQuaternion(angle).add(origin)
    face.copy(angle).multiply(spin.setFromAxisAngle(axis, -door.side * turn))
    if (physics.world.intersectionWithShape(point, face, shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      FEET, undefined, car.body, accept)) {
      path.arc = free
      return k > through
    }
    free = turn
  }
  return true
}

/** Either seat uses the same catch and hinges. The sound follows the
 * panel and fires once as the hand crosses each mark, in either direction. */
export function swingDoor(sound: Sound, car: Thing, path: Boarding, before: number, leaving: boolean, h: number, alreadyOpen = false): number {
  origin.copy(car.body.translation())
  angle.copy(car.body.rotation())
  // Once latched, settle the last heel and release the controls. The
  // case can change hands during the first stride on the pavement.
  const rate = leaving ? -1 - .52 * (1 - THREE.MathUtils.smoothstep(before, .06, .169)) : 1
  const t = THREE.MathUtils.clamp(before + rate * h / BOARD_SECONDS, path.begin, path.end)
  path.swing(alreadyOpen ? Math.max(.4, t) : t, leaving)
  const crossed = (value: number) => leaving ? t <= value && before > value : before < value && t >= value
  const at = point.copy(t > .5 ? path.door.lever.position : path.door.handle.position).applyMatrix4(path.door.leaf.matrix).applyQuaternion(angle).add(origin)
  if (!alreadyOpen && crossed(leaving ? .948 : OUTER_LATCH)) sound.play('latch', { at, k: .94 })
  const board = path.door.step
  if (board && (crossed(leaving ? .566 : .435) || crossed(leaving ? .516 : .54))) {
    sound.play('step', { at: delta.copy(board.position).applyQuaternion(angle).add(origin), k: .47, step: TREAD.metal })
  }
  if ((!board && crossed(.449)) || (leaving && crossed(.316))) {
    sound.play('step', { at: delta.copy(path.start).applyQuaternion(angle).add(origin), k: .41 })
  }
  if (!leaving && crossed(.653)) sound.play('thud', { at, k: .14 })
  if (path.carrying && crossed(1.033)) sound.play('grab', { at: origin, k: .22 })
  if (crossed(leaving ? .169 : .94)) sound.play('carShut', { at })
  return t
}
