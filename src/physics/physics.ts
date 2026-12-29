import RAPIER from '@dimforge/rapier3d-compat'
import type { Collider, EventQueue, RigidBody, World } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import type { Part } from '../rules/claim.ts'
import type { Steady } from './steady.ts'
import type { Thing } from './thing.ts'

export { RAPIER }

export interface Limb {
  part: Part
  body: RigidBody
  mass: number
  /** Velocity just before the current step: what the crash felt like. */
  before: THREE.Vector3
}
export interface Zone {
  name: string
  onEnter: () => void
}
export type Owner = { kind: 'limb'; limb: Limb } | { kind: 'thing'; thing: Thing } | { kind: 'zone'; zone: Zone }

/** Centre of the touching faces and the impulse along their shared normal. */
export interface Contact {
  at: THREE.Vector3
  normal: THREE.Vector3
  impulse: number
  /** Signed speed of the car's striking panel relative to the obstacle. */
  closing?: number
  /** Capture this before the first of the pair is knocked loose. */
  anchored?: Thing
}
/** Two owned objects met. `speed` is how fast they closed along the contact normal, in m/s. */
export type HitHandler = (a: Owner, b: Owner, speed: number, contact?: Contact) => void

export const GRAVITY = 14
export const STEP = 1 / 120
/** People sit on furniture, which physics would call an overlap. Both still meet everything else. */
export const CONTENTS = (0x0009 << 16) | 0xffff, RESIDENTS = (0x0005 << 16) | 0xfff6
/** Somebody on foot, and what is only in the way of people on foot: the pencils would stop whoever is being thrown between them. */
export const FEET = (0x0022 << 16) | 0x0011, UNDERFOOT = (0x0010 << 16) | 0x0020
/** The capsule and the ragdoll share bit 2. Only the walking
 * controller queries with bit 32 alone, so the same stair can have
 * a smooth path for feet and a solid edge for tumbling bodies. */
export const WALKABLE = (0x0020 << 16) | 0x0011, TREADS = (0x0001 << 16) | 0xffdf
/** Only road wheels and the underside of a car missing a wheel see the
 * rounded approach to a kerb. Keep the hard edge for feet and debris. */
const WHEEL = 0x0040
export const ORDINARY = ((0xffff ^ WHEEL) << 16 | 0xffff) >>> 0
export const ROLLOVER = (WHEEL << 16) | WHEEL
/** Bits of building go through each other: a pile that has to be worked out brick by brick never lies still. The rooms on their way down push everything but the bits. */
export const BITS = (0x0001 << 16) | 0xfffe, MASONRY = (0x0001 << 16) | 0xffff

/** How much faster than whatever ran into them somebody can end up. */
const BOUNCE = 1.6

const N = new THREE.Vector3(), R = new THREE.Vector3()

/** A prop fixed to the pavement, or a body still following its path.
 * Its first contact can free it before the other contacts are read. */
function breakaway(t: Thing): boolean {
  return t.state === 'home' && (t.spec.nature === 'bolted' || t.spec.nature === 'moved')
}
function strikingCar(a: Thing, b: Thing): Thing | undefined {
  if (a.spec.axles && breakaway(b) && a.body.isDynamic()) return a
  if (b.spec.axles && breakaway(a) && b.body.isDynamic()) return b
}

export class Physics {
  readonly world: World
  readonly things: Thing[] = []
  readonly limbs: Limb[] = []
  /** Looks after whoever the limbs belong to. */
  steady: Steady | null = null
  /** What they are holding on to. */
  held: () => Thing | null = () => null
  private readonly queue: EventQueue
  private readonly owners = new Map<number, Owner>()
  private readonly byBody = new Map<number, Thing>()
  /** Things that follow a script; everything else is only looked at while it is awake. */
  private readonly scripted = new Set<Thing>()
  /** Came off their bolts or turned up since the last step. Rapier does not count them as awake until they have been through one. */
  private readonly loosened = new Set<Thing>()
  /** Told about each of those. */
  freed: (t: Thing) => void = () => {}
  private live = new Set<Thing>()
  private slept = new Set<Thing>()
  private carry = 0
  /** Steps so far. */
  turn = 0
  /** Things that have stopped moving are put to sleep at once, instead of when everything that touches them has stopped as well. */
  private tidy = false

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
    this.world.numSolverIterations = 6
    // Rapier looks up all twenty thousand of our bodies and shapes after every step, in case a soft one tore. We have none.
    this.world.mapNewSoftBodies = () => undefined
    // And all the shapes again for every body taken away, after it has forgotten that body's own. A fallen building is dozens of them.
    this.world.colliders.unmapRemovedColliders = () => undefined
    this.queue = new RAPIER.EventQueue(true)
    // the browser only gets round to reading the longest part of it once it is needed
    this.meet()
  }

  /** Get to know everything that has been added, without any time going by. All of the town at once is half a second on a phone. */
  meet(): void {
    const { world } = this, was = world.timestep
    world.timestep = 0
    world.step()
    world.timestep = was
  }

  own(c: Collider, o: Owner): void {
    this.owners.set(c.handle, o)
  }
  ownerOf(c: Collider): Owner | undefined {
    return this.owners.get(c.handle)
  }

  add(t: Thing): void {
    this.things.push(t)
    this.byBody.set(t.body.handle, t)
    if (t.spec.nature === 'moved') this.scripted.add(t)
    if (t.spec.nature === 'loose' || t.spec.rubble) this.free(t)
  }
  free(t: Thing): void {
    this.loosened.add(t)
    this.freed(t)
  }
  /** Take a thing out of the world for good. Only for rubble; everything else is put back by `reset`. */
  drop(t: Thing): void {
    const i = this.things.indexOf(t)
    if (i >= 0) this.things.splice(i, 1)
    this.byBody.delete(t.body.handle)
    this.scripted.delete(t)
    this.live.delete(t)
    this.slept.delete(t)
    this.loosened.delete(t)
    for (const c of t.colliders) this.owners.delete(c.handle)
    this.world.removeRigidBody(t.body)
  }

  /** Furniture is put down a little above the floor. Let it land once, and call that its place, or a thousand sofas drop every time the town is put back. */
  async settle(told: (done: number) => Promise<void> = async () => {}): Promise<void> {
    for (let i = 0; i < 40; i++) {
      await told(i / 40)
      this.world.step()
    }
    for (const t of this.things) if (t.spec.nature === 'loose' && t.state === 'home') t.land()
  }

  /** Whatever was just put back wakes at the next step. Take that step now, and send it all to sleep before it costs half a second of everybody's time. */
  *hush(): Generator<void> {
    this.world.timestep = STEP
    // twice, because the first lot wakes whatever leans on it. After a wreck Rapier may need a few more to let go of them all, and until then they sink into the floor
    for (let i = 0, left = true; i < 2 || (left && i < 30); i++) {
      this.world.step()
      this.turn++
      const up: Thing[] = []
      this.world.forEachActiveRigidBody((b) => {
        const t = this.byBody.get(b.handle)
        if (t?.spec.nature === 'loose' && t.state === 'home') up.push(t)
      })
      left = up.length > 0
      for (const t of up) {
        t.rest()
        // so that `reset` checks it has not crept
        t.stirred = true
      }
      yield
    }
  }

  /** The town holds thousands of things and nearly all of them are asleep. */
  private wakeful(): void {
    const was = this.live
    this.live = this.slept
    this.live.clear()
    this.world.forEachActiveRigidBody((b) => {
      const t = this.byBody.get(b.handle)
      if (!t || !b.isDynamic()) return
      // sent to sleep while something it had to do with was not: Rapier goes on moving it, but forgets what it lies on, and it would sink through the road and fall for good
      if (b.isSleeping() && t.rested < this.turn) b.wakeUp()
      t.stirred = true
      this.live.add(t)
    })
    for (const t of this.loosened) if (t.moving) this.live.add(t)
    this.loosened.clear()
    for (const t of was) if (!this.live.has(t)) {
      t.before.set(0, 0, 0)
      t.spin = 0
      t.turning?.set(0, 0, 0)
      t.sync()
    }
    this.slept = was
    for (const t of this.live) {
      t.before.copy(t.body.linvel() as THREE.Vector3)
      t.spin = R.copy(t.body.angvel() as THREE.Vector3).length()
      t.turning?.copy(R)
      if (t.spec.axles?.wear.missing) t.spec.collision?.support(t)
      t.calm = this.tidy && t.before.lengthSq() < 0.25 ? t.calm + this.world.timestep : 0
      if (t.calm < 0.4) continue
      t.calm = 0
      t.rest()
    }
  }

  addZone(zone: Zone, at: readonly [number, number, number], half: readonly [number, number, number]): void {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...at))
    const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setSensor(true).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body)
    this.own(c, { kind: 'zone', zone })
  }

  /**
   * Advance by `dt` seconds of game time. In slow motion the step shrinks instead of the step count,
   * so motion stays smooth without interpolating poses.
   * `steps` is the share of them to take: fewer, larger ones cover the same time. `tidy` lets the clock fall behind a slow machine rather than
   * have it do more work for being slow, and puts to sleep whatever has all but stopped.
   */
  step(dt: number, slow: number, { steps, tidy }: { steps: number; tidy: boolean }, before: (h: number) => void, hit: HitHandler): void {
    this.carry += dt
    let n = Math.floor(this.carry / STEP + 0.001)
    if (n < 1) return
    this.carry -= n * STEP
    n = Math.min(n, tidy ? 4 : 7)
    const whole = n
    this.tidy = tidy
    n = Math.ceil(n * steps)
    const h = (STEP * slow * whole) / n
    this.world.timestep = h
    for (let i = 0; i < n; i++) {
      before(h)
      for (const l of this.limbs) l.before.copy(l.body.linvel() as THREE.Vector3)
      this.wakeful()
      // posed limbs go where they are told
      const steady = this.limbs[0]?.body.isDynamic() ? this.steady : null
      // A fast hand can stop at a wall a whole forearm's length ahead of
      // the elbow. Let the rest of the body catch the impact in the same
      // step, before slow motion tries to close the gap all at once.
      this.world.maxCcdSubsteps = steady && this.limbs.some((l) => l.before.lengthSq() * h * h > 0.14 ** 2) ? 3 : 1
      steady?.note()
      this.world.step(this.queue)
      this.turn++
      steady?.check((knocked) => this.pushed(steady.mass, knocked), (way) => this.met(way))
      this.queue.drainCollisionEvents((h1, h2, started) => {
        if (!started) return
        const a = this.owners.get(h1), b = this.owners.get(h2)
        if (a && b) this.collision(h1, h2, a, b, hit)
      })
    }
  }

  /** Joules that whatever pushed somebody of `mass` kilos in this step, or is held by them, can have given them. Null if nothing did and they were on their own. `knocked` says that something must have: the solver sometimes loses count of what it pushed with, and then it was whatever is near. */
  private pushed(mass: number, knocked: boolean): number | null {
    let most: number | null = null
    const near: [RigidBody, RigidBody][] = []
    const look = (b: RigidBody, limb: RigidBody): void => {
      most ??= 0
      if (b.isFixed()) return
      // from before the step: afterwards it may be going fast because of them
      const t = this.byBody.get(b.handle), v = (t?.before ?? R.copy(b.linvel() as THREE.Vector3)).length()
      if (b.isDynamic()) {
        const i = b.principalInertia()
        most = Math.max(most, (b.mass() * v ** 2 + Math.max(i.x, i.y, i.z) * (t?.spin ?? 0) ** 2) / 2)
        return
      }
      // what follows a script does not slow down for anybody
      const turn = R.copy(b.angvel() as THREE.Vector3).length() * N.copy(b.translation() as THREE.Vector3).distanceTo(limb.translation() as THREE.Vector3)
      most = Math.max(most, (mass * ((v + turn) * BOUNCE) ** 2) / 2)
    }
    for (const { body } of this.limbs) {
      const own = body.collider(0)
      this.world.contactPairsWith(own, (c) => {
        const other = c.parent()
        if (!other) return
        // near enough to be looked at is not the same as touching
        let push = 0
        this.world.contactPair(own, c, (m) => {
          for (let i = 0; i < m.numContacts(); i++) push += m.contactImpulse(i)
        })
        if (push > 0) look(other, body)
        else near.push([other, body])
      })
    }
    const held = this.held()?.body
    // it may have been taken out of the world in their hands
    if (held?.isEnabled() && this.limbs[0]) look(held, this.limbs[0].body)
    if (most !== null || !knocked) return most
    for (const [other, limb] of near) look(other, limb)
    return most ?? 0
  }

  /** `way` is the way somebody was knocked in this step. It becomes the way the surfaces they hit face, without the friction. Says how bouncy the bounciest of those is. */
  private met(way: THREE.Vector3): number {
    let most = 0, near = 0
    R.set(0, 0, 0)
    for (const { body } of this.limbs) {
      const own = body.collider(0)
      this.world.contactPairsWith(own, (c) => this.world.contactPair(own, c, (m) => {
        let push = 0
        for (let i = 0; i < m.numContacts(); i++) push += m.contactImpulse(i)
        const n = m.normal(), o = this.owners.get(c.handle)
        if (o?.kind === 'thing') near = Math.max(near, o.thing.spec.bounce ?? 0)
        if (push <= 0) return
        N.set(n.x, n.y, n.z)
        R.addScaledVector(N, N.dot(way) < 0 ? -push : push)
        if (o?.kind === 'thing') most = Math.max(most, o.thing.spec.bounce ?? 0)
      }))
    }
    // see `pushed`
    if (R.lengthSq() === 0) return near
    way.copy(R).normalize()
    return most
  }

  private collision(h1: number, h2: number, a: Owner, b: Owner, hit: HitHandler): void {
    const vel = (o: Owner): THREE.Vector3 | null => (o.kind === 'limb' ? o.limb.before : o.kind === 'thing' ? o.thing.before : null)
    R.set(0, 0, 0)
    const va = vel(a), vb = vel(b)
    if (va) R.add(va)
    if (vb) R.sub(vb)
    const all = R.length()
    let along = -1
    const car = a.kind === 'thing' && b.kind === 'thing' && (a.thing.spec.axles || b.thing.spec.axles)
    const c1 = this.world.getCollider(h1), c2 = this.world.getCollider(h2)
    let contact: Contact | undefined
    if (c1 && c2 && !c1.isSensor() && !c2.isSensor()) {
      const paired = car && a.kind === 'thing' && b.kind === 'thing' && strikingCar(a.thing, b.thing)
      const total = paired ? new THREE.Vector3() : null
      const read = (m: RAPIER.TempContactManifold, flipped: boolean) => {
        const n = m.normal()
        const forward = R.dot(N.set(n.x, n.y, n.z))
        if (!paired) along = Math.max(along, Math.abs(forward))
        if (!car || (!paired && Math.abs(forward) < 2.5)) return
        const points = m.numSolverContacts()
        if (!points) return
        // A flat wall gives four points. Taking just one makes an
        // ordinary head-on crash rip off an arbitrary corner.
        const at = new THREE.Vector3()
        let count = 0
        for (let i = 0; i < points; i++) {
          const point = m.solverContactPoint(i)
          if (point) { at.add(point as THREE.Vector3); count++ }
        }
        if (!count) return
        at.divideScalar(count)
        let closing: number | undefined
        if (paired) {
          // A swinging corner can sweep someone along while the
          // centre of the car moves backwards, or even stands still.
          const arm = at.clone().sub(paired.body.worldCom())
          const spin = paired.turning ? arm.crossVectors(paired.turning, arm).dot(N) : 0
          const fromA = a.kind === 'thing' && a.thing === paired
          closing = spin + (fromA ? forward : -forward)
          // A person can still touch a bumper that is already backing
          // away. Only the panels moving into them deliver a blow.
          const inward = fromA === flipped ? -closing : closing
          along = Math.max(along, inward)
          if (inward < 2.5) return
        }
        let impulse = 0
        for (let i = 0; i < m.numContacts(); i++) impulse += m.contactImpulse(i)
        total?.addScaledVector(N, flipped ? -impulse : impulse)
        if (contact && impulse <= contact.impulse) return
        const anchored = c1.parent()?.isFixed() && a.kind === 'thing' ? a.thing
          : c2.parent()?.isFixed() && b.kind === 'thing' ? b.thing : undefined
        contact = { at, normal: N.clone(), impulse, anchored, closing }
      }
      if (paired) {
        along = 0
        // A van's upper and lower panels can both meet the bumper in
        // the same step. The first event may be the unloaded panel.
        for (const l of a.thing.colliders) this.world.contactPairsWith(l, r => {
          if (r.parent() === b.thing.body) this.world.contactPair(l, r, read)
        })
      } else this.world.contactPair(c1, c2, read)
      if (contact && total) {
        contact.impulse = Math.abs(total.dot(contact.normal))
        // Free the obstacle first. Parts and cargo that come off the
        // car take its speed after the transfer, in either pair order.
        if (a.kind === 'thing' && a.thing === paired) return hit(b, a, along, contact)
      }
    }
    hit(a, b, along < 0 ? all * 0.6 : along, contact)
  }

  sync(): void {
    for (const t of this.live) if (t.state !== 'gone') t.sync()
    for (const t of this.scripted) if (t.state !== 'gone' && !this.live.has(t)) t.sync()
  }
}
