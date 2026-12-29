import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { severity } from '../world/cars/wear.ts'
import type { Contact } from './physics.ts'
import type { Thing } from './thing.ts'

const net = new THREE.Vector3(), drag = new THREE.Vector3()

/** Return false only for an object whose mounting holds. Once released,
 * the same collision can still damage the vehicle but cannot launch it twice. */
export function dislodge(t: Thing, by: Thing, speed: number, contact?: Contact): boolean {
  if (t.state !== 'home' || t.spec.nature !== 'bolted' && t.spec.nature !== 'moved') return true
  if (speed * by.mass < (t.spec.grip ?? 40)) return false
  t.loosen()
  if (by.spec.axles && by.body.isDynamic() && contact) {
    if (contact.impulse) handoff(by, t, contact)
    // A prospective contact may not have applied any impulse yet.
    // Keep approaching at the old speed until the solver takes over.
    else t.body.setLinvel(t.before, true)
  } else t.body.setLinvel(net.copy(by.before).multiplyScalar(clamp(by.mass / (by.mass + t.mass), .1, .8)), true)
  return true
}

/** The solver cannot slow a body fixed to the ground or on rails. If the
 * contact set it free, share a single impulse between the two masses.
 * A subsequent contact is dynamic on both sides and needs no help. */
function handoff(car: Thing, released: Thing, contact: Contact): void {
  const { normal, impulse } = contact
  const closing = contact.closing ?? net.copy(car.before).sub(released.before).dot(normal)
  const direction = Math.sign(closing)
  // A little spring back once the car has absorbed the impact.
  const shared = Math.min(impulse, 1.058 * Math.abs(closing) / (1 / car.mass + 1 / released.mass))
  // The mounting takes some of the impulse too. Street furniture
  // breaks free cheaply, a rooted tree can stop the whole car.
  const grip = contact.anchored === released ? released.spec.grip ?? 40 : 0
  const spent = grip ? Math.max(shared, car.mass * severity(Math.abs(closing), impulse, car.mass, released.mass, grip)) : shared
  // Estimate friction from the change along the face of the bumper.
  // Limit it to the contact's friction cone so it can't include the
  // full force of a simultaneous blow from another direction.
  const friction = ((car.spec.friction ?? .6) + (released.spec.friction ?? .6)) * .5
  drag.copy(car.before).sub(car.body.linvel()).multiplyScalar(car.mass)
  const lost = drag.dot(normal) * direction
  drag.projectOnPlane(normal).clampLength(0, friction * impulse)
  const fraction = shared / impulse
  net.copy(released.before).addScaledVector(normal, direction * shared / released.mass)
    .addScaledVector(drag, fraction / released.mass)
  released.body.setLinvel(net, true)

  // The tyre contacts have already opposed the twist from a corner
  // hit. Reduce the remaining change in spin in the same proportion
  // as the linear impulse, keeping the turn the driver was making.
  const surplus = Math.min(impulse, lost) - spent
  if (surplus <= 0) return
  car.body.applyImpulse(net.copy(normal).multiplyScalar(direction * surplus).addScaledVector(drag, surplus / impulse), true)
  if (car.turning) car.body.setAngvel(net.copy(car.body.angvel()).lerp(car.turning, surplus / impulse), true)
}
