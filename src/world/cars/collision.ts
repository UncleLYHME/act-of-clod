import * as THREE from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { clamp } from '../../core/math.ts'
import type { Strike, Thing } from '../../physics/thing.ts'
import type { Axles } from '../axles.ts'
import type { Site } from '../context.ts'
import { skidPlate, uprightOnStreet } from './kerb.ts'
import { Panels } from './panels.ts'
import { hubRadius, suspension } from './suspension.ts'
import { severity, SHOCK_WINDOW } from './wear.ts'

type Landing = (car: Thing, floor: Thing, speed: number) => boolean
const q = new THREE.Quaternion(), local = new THREE.Vector3(), velocity = new THREE.Vector3()

/** Apply one measured blow to the running gear, panels and passengers. */
export class Collision {
  private readonly a: Axles
  private readonly s: Site
  private readonly landing?: Landing
  private readonly relieve: () => void
  private readonly touched = new Map<Thing, number>()
  private readonly panels = new Panels()
  private straight = 0
  private sliding = false
  private wheels: Collider[] = []
  private bare = 0

  constructor(s: Site, axles: Axles, relieve: () => void, landing?: Landing) {
    this.s = s
    this.a = axles
    this.landing = landing
    this.relieve = relieve
  }

  /** Only road and parked cars have rounded contacts after the hull. */
  fit(t: Thing): void {
    this.wheels = t.colliders.slice(-this.a.contacts.length)
  }

  repair(t: Thing): void {
    this.s.parts.clear(t)
    this.a.rack?.reset(t)
    this.a.illuminate(false)
    this.refit(t)
  }

  /** A dropped corner can slide up a kerb. Before a hard landing or
   * rollover the slab itself must take the blow, even after ejection. */
  support(t: Thing): void {
    if (!this.wheels.length) return
    // A scripted car can lose a wheel before being stolen or knocked
    // loose. The first dynamic step puts the load on the exposed hub.
    if (this.bare !== this.a.wear.missing) this.sag()
    const slide = this.bare > 0 && t.before.y > -3.5 && t.spin < 3.5 && uprightOnStreet(t)
    if (this.sliding === slide) return
    this.sliding = slide
    skidPlate(t, slide)
  }

  /** Workshop repairs keep the lights, ignition and debris at the crash
   * site intact. Only a fresh town or a new traffic car clears the lot. */
  refit(t: Thing): void {
    const a = this.a
    if (this.bare) this.sag(true)
    this.relieve()
    this.touched.clear()
    this.straight = 0
    this.panels.reset()
    a.glovebox = -1
    a.clearWarning()
    a.wear.reset()
    if (this.sliding) this.support(t)
    for (const lamp of a.lamps) {
      lamp.fit(a.wear)
      lamp.light(a.headlights)
    }
    for (const bar of a.bumpers) bar.fit(bar.front ? a.wear.front : a.wear.rear)
    a.tyres.forEach((mesh, i) => {
      mesh.visible = true
      mesh.rotation.z = 0
      a.hubs[i]!.visible = false
    })
    a.root.userData.stir++
  }

  /** The jigs pull the panels back into shape before the new parts
   * latch. Keep the measured damage intact until the end of the job. */
  straighten(progress: number): void {
    const a = this.a
    if (this.straight === progress || !a.wear.damaged) return
    this.straight = progress
    const damage = 1 - progress
    if (a.wear.missing) this.springLoad(damage)
    for (const lamp of a.lamps) lamp.fit(a.wear, damage)
    this.panels.straighten(a, progress)
    for (const bar of a.bumpers) bar.fit(bar.front ? a.wear.front : a.wear.rear, damage)
    a.root.userData.stir++
  }

  /** Return the shock transmitted into the cabin. A sensor, a second
   * collider on the same wall and a clean ramp landing don't crack glass. */
  hit(t: Thing, hit: Strike): Strike | undefined {
    const { by, contact } = hit, { a, s } = this
    if (!by) return hit
    if (!contact || by.spec.cushion || by.brittle || this.landing?.(t, by, hit.speed)) return
    const fixed = by.spec.nature === 'fixed'
    const grip = by.spec.nature === 'bolted' && contact.anchored === by ? by.spec.grip ?? 40 : 0
    const v = hit.v.clone().sub(t.before)
    const n = contact.normal, closing = Math.abs(contact.closing ?? v.dot(n))
    const speed = severity(closing, contact.impulse, t.mass, fixed ? Infinity : by.mass, grip)
    if (closing < 4.1 || contact.impulse <= 0) return
    const body = t.body
    q.copy(body.rotation() as THREE.Quaternion).invert()
    local.copy(hit.at).sub(body.translation() as THREE.Vector3).applyQuaternion(q)
    if (Math.abs(contact.normal.y) > .8 && local.y < -.41 && speed < 11) return
    const first = s.time - (this.touched.get(by) ?? -1) >= SHOCK_WINDOW
    if (first) this.touched.set(by, s.time)
    // A fast object can hit the glass hard without moving the whole car.
    // Keep an empty box down by the bumper from breaking the windscreen.
    const localSpeed = Math.max(speed, Math.min(closing, Math.abs(hit.v.dot(n))) * clamp(by.mass / 5))
    const shock = first && localSpeed >= 4.1 ? { ...hit, speed: localSpeed, v } : undefined
    const x = local.x / (a.truck ? .97 : .87), z = local.z / (a.truck ? 1.95 : 1.75)
    if (!a.wear.strike(s.time, speed, x, z)) return shock
    if (a.parked && a.occupied && a.wear.deploy(speed, z, velocity.copy(n).applyQuaternion(q).z)) {
      s.sound.play('airbag', { at: body.translation() })
    }

    // Crush absorbs the rebound normal to a wall. Keep the tangential
    // velocity and angular impulse that send a clipped corner spinning.
    if (fixed) {
      const v = velocity.copy(body.linvel() as THREE.Vector3), rebound = v.dot(n)
      if (t.before.dot(n) * rebound < 0 && Math.abs(rebound) > speed * .09) {
        v.addScaledVector(n, Math.sign(rebound) * speed * .09 - rebound)
        body.setLinvel(v, true)
      }
    }
    if (speed >= (local.y > 1.1 ? 5.6 : 10.4)) a.rack?.spill(t, s)
    this.update(t, speed)
    const k = clamp(speed / 22)
    s.sound.play(speed < 8 ? 'thud' : 'crumple', { at: hit.at, k: .35 + .82 * k })
    if (speed >= 7) s.particles.burst('shard', hit.at, { n: Math.round(3 + k * 9), speed: 1.6 + 4 * k,
      color: [0x41404b, 0x89807b, 0xccd3db], life: 1.2, size: .069, push: { x: 0, y: 1.9, z: 0 } })
    return shock
  }

  private readonly offsets = [0, 0, 0, 0]

  /** Dollies and the workshop jigs support every corner at normal
   * height. Leave the live physics contacts alone during the winch. */
  springLoad(weight: number): void {
    const a = this.a
    if (!this.wheels.length || !a.wear.missing) return
    a.tyres.forEach((wheel, i) => {
      const point = a.contacts[i]!
      if (point.kind !== 'ball' || !point.at) return
      wheel.position.y = a.hubs[i]!.position.y = point.at[1] + weight * this.offsets[i]!
    })
    a.root.userData.stir++
  }

  private sag(reset = false): void {
    const a = this.a
    this.bare = reset ? 0 : a.wear.missing
    a.tyres.forEach((wheel, i) => {
      const contact = this.wheels[i]!, point = a.contacts[i]!
      if (point.kind !== 'ball' || !point.at) return
      contact.setRadius(!reset && a.wear.wheels[i] === 1 ? hubRadius(a.truck) : a.radius)
      const [x, y, z] = point.at
      const rest = reset ? { contact: 0, wheel: 0 }
        : suspension(a.wear.wheels, i, a.truck, a.radius, Math.abs(x), Math.abs(wheel.position.x))
      this.offsets[i] = rest.wheel
      contact.setTranslationWrtParent({ x, y: y + rest.contact, z })
    })
    this.springLoad(1)
  }

  private update(t: Thing, speed: number): void {
    if (this.straight) this.springLoad(1)
    this.straight = 0
    const a = this.a
    let warning = speed >= 10.5
    if (a.parked && speed >= 14 && a.glovebox < 0) {
      a.glovebox = 0
      this.s.sound.play('latch', { at: t.body.translation(), k: .6 })
      this.s.later(.19, () => {
        if (a.glovebox >= 0 && t.state !== 'gone') this.s.sound.play('paper', { at: t.body.translation(), k: .67 })
      })
    }
    for (const lamp of a.lamps) lamp.fit(a.wear)
    if (a.wear.damaged) this.panels.fold(a)
    for (const bar of a.bumpers) {
      const end = bar.front ? a.wear.front : a.wear.rear
      if (bar.mesh.visible && end.bumper === 1) {
        this.s.parts.bumper(t, bar, end.bias)
        warning = true
      }
      bar.fit(end)
    }
    a.tyres.forEach((mesh, i) => {
      if (!mesh.visible || a.wear.wheels[i] !== 1) return
      this.s.parts.wheel(t, a, mesh)
      warning = true
      mesh.visible = false
      a.hubs[i]!.visible = true
    })
    if (a.wear.missing && t.body.isDynamic()) this.support(t)
    if (warning) a.distress()
    a.root.userData.stir++
  }
}
