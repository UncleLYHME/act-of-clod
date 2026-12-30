import { Quaternion, Vector3, type PerspectiveCamera } from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { RAPIER, WALKABLE, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'

export const REACH = 48
const q = new Quaternion(), origin = new Vector3(), ray = new RAPIER.Ray(origin, new Vector3())
const along = new Vector3(), up = new Vector3(0, 1, 0)

/** Both the eyelet and its outward normal turn with the panel they hit. */
export class Pin {
  readonly thing: Thing
  readonly at: Vector3
  readonly out: Vector3
  private readonly local: Vector3
  private readonly normal: Vector3
  private readonly appearance: number
  private readonly part: Collider

  constructor(t: Thing, at: Vector3, out: Vector3, part = t.colliders[0]!) {
    this.thing = t
    this.part = part
    this.appearance = t.appearance
    q.copy(part.rotation()).invert()
    this.local = at.clone().sub(part.translation()).applyQuaternion(q)
    this.normal = out.clone().applyQuaternion(q)
    this.out = out.clone()
    this.at = at.clone()
  }

  follow(): boolean {
    const t = this.thing
    if (t.state === 'gone' || t.appearance !== this.appearance || !t.body.isValid() || !t.body.isEnabled()) return false
    // A single roof slab can fall while the rest of the block stands.
    if (!this.part.isValid() || !this.part.isEnabled()) return false
    q.copy(this.part.rotation())
    this.at.copy(this.local).applyQuaternion(q).add(this.part.translation())
    this.out.copy(this.normal).applyQuaternion(q)
    return true
  }

  /** Movable scenery can give way. A moving vehicle stays on its
   * route under light loads. Strong posts and buildings hold fast. */
  get yields(): boolean {
    const t = this.thing, { nature, tally, grip = 40, axles } = t.spec
    // Motor traffic can pull a load. The tram, which has no road
    // axles, stays on its rails until it actually hits something.
    return t.body.isDynamic() || (nature === 'bolted' || nature === 'moved' && t.cover !== 'motor') &&
      !axles && tally?.what !== 'doors' && grip < 105
  }

  /** A van can tow a bin. Against a wall the driver loses control. */
  get traffic(): boolean {
    const { spec, state } = this.thing
    return state === 'home' && spec.nature === 'moved' && !!spec.axles && (spec.grip ?? 40) < 105
  }
}

/** Reticle and shot use the same ray. Include glass sensors but never
 * pick an invisible trigger volume, a ragdoll limb or the walker. */
export function sight(physics: Physics, camera: PerspectiveCamera): Pin | undefined {
  const from = camera.position
  ray.origin = from
  ray.dir = along.set(0, 0, .5).unproject(camera).sub(from).normalize()
  const hit = physics.world.castRayAndGetNormal(ray, REACH + 6, true, undefined, WALKABLE, undefined, undefined,
    c => physics.ownerOf(c)?.kind === 'thing')
  if (!hit || hit.timeOfImpact < .03) return
  const o = physics.ownerOf(hit.collider)
  if (o?.kind !== 'thing' || o.thing.state === 'gone') return
  const out = new Vector3().copy(hit.normal)
  if (out.dot(along) > 0) out.negate()
  return new Pin(o.thing, along.multiplyScalar(hit.timeOfImpact).add(from), out, hit.collider)
}

/** Test the span itself as well as the camera ray. Allow a line to
 * wind round its own loose load but never through the rest of a wall
 * belonging to the same building. Leave the knots out of the cast. */
export function clearSpan(physics: Physics, from: Vector3 | Pin, end: Pin, check: 'live' | 'aim' = 'live'): boolean {
  if (from instanceof Pin) origin.copy(from.at).addScaledVector(from.out, .038)
  else origin.copy(from).y += .41
  along.copy(end.at).addScaledVector(end.out, .038).sub(origin)
  const gap = along.length()
  if (gap < .15) return true
  along.divideScalar(gap)
  ray.origin = origin.addScaledVector(along, .058)
  ray.dir = along
  return !physics.world.castRay(ray, gap - .116, true, undefined, WALKABLE, undefined, undefined, c => {
    const o = physics.ownerOf(c)
    if (o?.kind !== 'thing' || o.thing.state === 'gone') return false
    const t = o.thing
    if (t === end.thing || from instanceof Pin && t === from.thing) return t.body.isFixed() && !t.brittle
    // A passing ball or bystander can block the initial aim, but
    // won't sever a line that's already left the wrist.
    return check === 'aim' || t.brittle || !t.body.isDynamic() && t.cover !== 'people'
  })
}

/** Look just behind the rim for solid, level footing with headroom.
 * A wall of the same building can extend above a projecting balcony,
 * so sweep both legs of the approach to the landing. */
const room = new RAPIER.Capsule(.57, .29)
export interface Landing { top: Vector3; rim: Vector3; floor: Collider }
export function ledge(physics: Physics, pin: Pin): Landing | undefined {
  if (!pin.thing.body.isFixed() || pin.thing.brittle || pin.yields || Math.abs(pin.out.y) > .28) return
  const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
  const across = pin.out.clone().setY(0).normalize()
  ray.origin = origin.copy(pin.at).addScaledVector(across, -.73).addScaledVector(up, 2.36)
  ray.dir = along.set(0, -1, 0)
  const hit = physics.world.castRayAndGetNormal(ray, 4, true, flags, WALKABLE)
  if (!hit || hit.timeOfImpact < .02 || hit.normal.y < .83 || !hit.collider.parent()?.isFixed()) return
  const top = origin.clone()
  top.y -= hit.timeOfImpact
  // A parapet can stand above the floor on the far side. Clear it
  // with both boots, then drop onto the roof behind it.
  origin.addScaledVector(across, .62)
  const edge = physics.world.castRay(ray, 2.49, true, flags, WALKABLE)
  if (!edge || edge.timeOfImpact < .02 || !edge.collider.parent()?.isFixed()) return
  const rim = pin.at.clone().addScaledVector(across, .04)
  rim.y = Math.max(top.y, origin.y - edge.timeOfImpact) + .035
  if (rim.y - top.y > 1.65) return
  top.y = rim.y + 1.045
  // An overhanging canopy can look like the roof from above. Make
  // sure the shoulders can rise past it on the outside first.
  origin.copy(pin.at).addScaledVector(across, .68)
  origin.y = Math.max(.89, origin.y)
  if (origin.y < top.y && physics.world.castShape(origin, q.identity(), up, room, 0, top.y - origin.y, true, flags, WALKABLE)) return
  const path = across.clone().multiplyScalar(1.45)
  if (physics.world.castShape(top, q.identity(), path, room, 0, 1, true, flags, WALKABLE)) return
  return { top, rim, floor: hit.collider }
}
