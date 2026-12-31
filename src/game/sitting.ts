import { MathUtils, Quaternion, Vector3 } from 'three'
import { CaseSlot } from '../actor/boarding.ts'
import type { Reach } from '../actor/reach.ts'
import type { Controls } from '../core/input.ts'
import { clamp, damp, wrap } from '../core/math.ts'
import { RAPIER, WALKABLE } from '../physics/physics.ts'
import type { Volume } from '../world/city/lending.ts'
import type { Fixture } from '../world/fixtures.ts'
import type { FlingWorld } from './fling.ts'
import { HEIGHT } from './stride.ts'

const UP = new Vector3(0, 1, 0), Q = new Quaternion()
const eye = new Vector3(), delta = new Vector3()
const ease = MathUtils.smoothstep
const passenger = new RAPIER.Capsule(.28, .221)
const upright = new Quaternion()

/** In the flats, the tenant may already be sitting here. Low tables
 * and loose debris in front of the seat also need room for our legs. */
function occupied({ physics }: FlingWorld, seat: Fixture) {
  const { world } = physics, flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
  delta.copy(seat.at).y += .54
  if (world.intersectionWithShape(delta, upright, passenger, flags, WALKABLE, undefined, seat.thing.body)) return true
  delta.set(0, .21, .43).applyAxisAngle(UP, seat.yaw).add(seat.at)
  return !!world.intersectionWithShape(delta, upright, passenger, flags, WALKABLE, undefined, seat.thing.body)
}

/** Furniture can be loose, a shop window might be broken, or a person
 * might have got between us. Test the live colliders, including glass. */
export function reachable({ physics }: FlingWorld, from: Vector3, to: Vector3, item: Fixture) {
  delta.subVectors(to, from)
  if (delta.lengthSq() < .001) return true
  return !physics.world.castRay(new RAPIER.Ray(from, delta), 1, true,
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, undefined, item.thing.body)
}

export function closestFixture(w: FlingWorld, heading: number, holding?: Volume) {
  const { pos, grounded } = w.walker
  if (!grounded) return
  const fixtures = w.town.fixtures
  const candidates = fixtures.near(pos)
  let best = Infinity, found: Fixture | undefined
  eye.copy(pos).y += .29
  if (!holding) for (const book of fixtures.loose) {
    const { thing } = book
    if (thing.state !== 'loose' || thing.before.lengthSq() > 3) continue
    const p = thing.body.translation()
    const dx = p.x - pos.x, dz = p.z - pos.z
    const d = Math.hypot(dx, dz)
    if (d > 1.45 || Math.abs(p.y - pos.y) > 1 || dx * Math.sin(heading) - dz * Math.cos(heading) < -.08) continue
    const at = new Vector3().copy(p)
    if (d < best && reachable(w, eye, at, { kind: 'pickup', at, yaw: 0, thing })) {
      best = d
      found = { kind: 'pickup', at, yaw: 0, thing, book }
    }
  }
  if (!candidates) return found
  for (const item of candidates) {
    if (item.kind === 'switch' && (holding || !item.machine?.verb)) continue
    if (item.kind === 'shelf' && (holding ? item.book !== holding : item.book?.location !== 'shelf')) continue
    const { at, thing } = item
    const yaw = item.entryYaw ?? item.yaw
    const dx = at.x - pos.x, dz = at.z - pos.z
    if (Math.abs(at.y - pos.y) > .74 || thing.displaced) continue
    const distance = Math.hypot(dx, dz)
    if (distance > 1.82 || distance < .1 || dx * Math.sin(yaw) + dz * Math.cos(yaw) > -.15) continue
    const look = (dx * Math.sin(heading) - dz * Math.cos(heading)) / distance
    const cost = distance + (1 - look) * 1.4
    if (look < .42 || cost >= best || !reachable(w, eye, at, item)) continue
    if (item.kind === 'seat' && (thing.spec.nature === 'moved' && w.walker.underfoot !== thing || occupied(w, item))) continue
    best = cost
    found = item
  }
  return found
}

/** Turn on the approach, then lower onto the cushion. Keep the forward
 * space under the knees clear and use the same path to get up. */
export class Sitting {
  readonly seat: Fixture
  readonly slot = new CaseSlot()
  private readonly w: FlingWorld
  private readonly feet: Vector3
  private readonly first: number
  private readonly previous?: Vector3
  private time = 0
  private look = 0
  private leaving = false
  private requested = false
  private released = false

  constructor(w: FlingWorld, seat: Fixture) {
    this.w = w
    this.seat = seat
    const { walker } = w
    this.feet = walker.pos.clone()
    this.feet.y = Math.max(0, this.feet.y - HEIGHT)
    if (seat.thing.spec.nature === 'moved') this.previous = seat.at.clone()
    this.first = walker.yaw
    walker.board()
    walker.vel.set(0, 0, 0)
    walker.ankles = [0, 0]
  }

  get settled() { return this.time >= 1 && !this.leaving }

  control(c: Controls) {
    const stick = Math.hypot(c.x, c.y)
    if (stick < .16) this.released = true
    if (c.use || c.flop || c.movePressed || this.released && stick > .24) this.requested = true
  }

  private landing() {
    const { at } = this.seat
    const yaw = this.seat.entryYaw ?? this.seat.yaw
    const { walker } = this.w
    for (const side of [0, -1, 1, 2]) {
      const p = !side ? this.feet : new Vector3(side === 2 ? 0 : side * .72, 0, .94)
        .applyAxisAngle(UP, yaw).add(at).setY(this.feet.y)
      const free = walker.find(p, this.feet.y + .21, true)
      if (!free || (free.x - at.x) * Math.sin(yaw) + (free.z - at.z) * Math.cos(yaw) < .34) continue
      // The town slab is at zero. Like Walker.step, keep an imprecise
      // long-distance shape cast from returning a point beneath it.
      free.y = Math.max(0, free.y)
      if (reachable(this.w, at, eye.copy(free).setY(free.y + .83), this.seat)) return free
    }
  }

  /** The claim keeps the final pose but has no more walking steps.
   * Match the deck on both sides of that transition. */
  private ride() {
    if (!this.previous) return
    const movement = delta.subVectors(this.seat.at, this.previous)
    this.feet.add(movement)
    this.w.walker.pos.add(movement)
    this.previous.copy(this.seat.at)
  }

  /** Return true when the feet are back on the floor. */
  step(h: number): boolean {
    const { walker, rig, sound } = this.w, { yaw, at } = this.seat
    this.ride()
    if (this.requested && this.settled) {
      this.requested = this.released = false
      const exit = this.landing()
      if (exit) { this.leaving = true; this.feet.copy(exit) }
      else this.w.say('Something’s in the way')
    }
    this.time = clamp(this.time + h / (this.leaving ? -.43 : .62))
    if (this.leaving && !this.time) {
      const p = this.landing()
      if (p) {
        walker.start(p, yaw, false)
        return true
      }
      this.leaving = false
    }
    const k = ease(this.time, .3, 1)
    walker.yaw = this.leaving ? yaw : this.first + wrap(yaw - this.first) * ease(this.time, 0, .61)
    walker.pos.copy(this.feet).y += HEIGHT
    walker.pos.lerp(at, k).y += k * .106
    this.slot.offset.set(-.34, -.16, .02 + k * .41)
    this.slot.down = k
    this.slot.turn = k * .5 * Math.PI
    const angle = wrap(Math.PI - rig.heading - yaw)
    this.look = damp(this.look, Math.sin(angle) * .84, 5, h)
    if (this.time >= .88 && this.time - h / .62 < .88 && !this.leaving) sound.play('creak', { at, k: .26 })
    return false
  }

  draw(reach?: Reach) {
    this.ride()
    const { walker, ragdoll } = this.w
    const k = ease(this.time, .3, 1), bend = Math.sin(k * Math.PI)
    ragdoll.place(walker.pos, Q.setFromAxisAngle(UP, walker.yaw), {
      waist: [.32 * bend + .07 * k, this.look * .19 * k, 0],
      neck: [reach ? .24 : -.16 * bend - .06 * k, this.look * k, 0],
      arm: [-.39 * k - .35 * bend, 0, .17], elbow: -.15 - k * .88,
      thigh: [-1.45 * k, 0, .104], knee: 1.53 * k + .2 * bend,
    }, undefined, reach)
  }
}
