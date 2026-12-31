import * as THREE from 'three'
import { RAPIER, WALKABLE } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Forecourt } from './locations.ts'
import { Spill, type Patch } from './spill.ts'
import { TrailView } from './trail-view.ts'

const up = new THREE.Quaternion(), heat = new RAPIER.Ball(.4)
const origin = new THREE.Vector3(), delta = new THREE.Vector3(), high = new THREE.Vector3()
const target = new THREE.Vector3()
const ray = new RAPIER.Ray(origin, delta)
const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS

/** Fuel stays with the forecourt even if the player changes tools,
 * falls over or loses the pump that supplied it. */
export class FuelTrail {
  private readonly site: Site
  private readonly view: TrailView
  private readonly caught = new Map<Thing, number>()
  private readonly nearby = new Set<Thing>()
  private check = 0
  private drops = 0
  private trickle = 0
  private sizzle = 0
  readonly fuel: Spill
  onFlare?: (at: THREE.Vector3) => void

  readonly paving: number
  readonly centre: Forecourt

  constructor(site: Site, centre: Forecourt) {
    this.centre = centre
    this.paving = centre.floor + .027
    this.site = site
    this.view = new TrailView(site.scene, this.paving, centre)
    this.fuel = new Spill((a, b) => this.clear(a, b))
  }

  private clear(a: THREE.Vector3, b: THREE.Vector3, except?: Thing): boolean {
    origin.copy(a)
    delta.subVectors(b, a)
    return delta.lengthSq() < .0001 || !this.site.physics.world.castRay(ray, 1, true, flags, WALKABLE, undefined, except?.body)
  }

  near(pos: THREE.Vector3): Patch | undefined {
    if (!this.fuel.patches.length || Math.abs(pos.x - this.centre.x) > 11 || Math.abs(pos.z - this.centre.z) > 10 ||
      Math.abs(pos.y - this.paving - .86) > .18) return
    const toe = high.copy(pos)
    toe.y -= .75
    return this.fuel.nearest(toe, 1.16)
  }

  pour(pos: THREE.Vector3, spot: THREE.Vector3, h: number): boolean {
    spot.y = this.paving
    if (Math.abs(pos.y - this.paving - .86) > .18 || !this.clear(pos, spot) || !this.fuel.pour(spot, h)) return false
    if (this.trickle <= this.fuel.time) {
      this.site.sound.play('trickle', { at: spot, k: .78 })
      this.trickle = this.fuel.time + .46
    }
    this.drops -= h
    if (this.drops <= 0) {
      this.drops = .058
      this.site.particles.burst('drop', spot, { n: 2, speed: .78, size: .031, life: .2, color: [0xffca71, 0x52ccba] })
    }
    return true
  }

  jet(from?: THREE.Vector3, to?: THREE.Vector3): void { this.view.jet(from, to, this.fuel.time) }

  light(p: Patch, pos: THREE.Vector3): boolean {
    // Check the original patch again when the wrist dips. A passing
    // car may have crossed the player's reach since they crouched.
    const toe = high.copy(pos)
    toe.y -= .75
    if (toe.distanceToSquared(p.at) > 1.22 ** 2 || !this.clear(toe, p.at) || !this.fuel.light(p)) return false
    this.site.sound.play('fizz', { at: p.at })
    this.site.particles.burst('star', p.at, { n: 11, speed: 2.7, size: .085, life: .38, color: [0xfff6cb, 0xffbb39] })
    return true
  }

  /** A direct blast can start a second front. Keep the original blame
   * through every delayed ignition, including accidents in traffic. */
  flash(at: THREE.Vector3, power: number): void {
    if (!this.fuel.patches.length) return
    // A prone tantrum originates below the paving. Start the line of
    // sight on the surface without moving the actual blast.
    const spark = high.copy(at).setY(Math.max(this.paving + .05, at.y))
    const p = this.fuel.nearest(spark, 1.25 + power * 1.5)
    if (p) this.fuel.light(p, !this.site.events.attribute())
  }

  private flare = (patch: Patch): void => {
    const { particles, sound } = this.site
    this.onFlare?.(patch.at)
    if (this.sizzle <= this.fuel.time) {
      sound.play('sizzle', { at: patch.at, k: .82 })
      this.sizzle = this.fuel.time + .47
    }
    particles.burst('star', patch.at, { n: 3, speed: 1.74, size: .053, life: .64, color: [0xffb432, 0xfff6bc],
      push: { x: 0, y: 2.65, z: 0 } })
    particles.burst('puff', high.copy(patch.at).setY(.87), { n: 1, speed: .92, size: .16, life: 1.43, color: [0x524455, 0x746575],
      push: { x: .42, y: 2.27, z: -.24 } })
  }

  /** Check hot pavement again while the flames last, so a vehicle
   * rolling over a burning line can catch too. Finish the Rapier
   * query before touching a body or starting another query. */
  private scorch(p: Patch): void {
    const { physics, events } = this.site
    this.nearby.clear()
    high.copy(p.at).y += .23
    heat.radius = p.radius + .19
    physics.world.intersectionsWithShape(high, up, heat, c => {
      const owner = physics.ownerOf(c)
      if (owner?.kind !== 'thing') return true
      const t = owner.thing
      if (t.state !== 'gone' && this.caught.get(t) !== t.appearance &&
        (t.spec.burning || t.cover === 'hazard' && t.spec.touchy && !t.knocked)) this.nearby.add(t)
      return true
    }, flags)
    for (const t of this.nearby) {
      if (t.spec.burning?.() || !this.clear(high, target.copy(t.body.translation()), t)) continue
      this.caught.set(t, t.appearance)
      if (p.mine) events.ignite(t, p.at)
      else events.unprompted(() => events.ignite(t, p.at))
    }
  }

  step(h: number): void {
    this.fuel.step(h, this.flare)
    if (!this.fuel.burning) return
    this.check -= h
    if (this.check > 0) return
    this.check = .08
    for (const p of this.fuel.patches) {
      const age = this.fuel.time - p.lit
      if (age > .12 && this.fuel.time < p.until) this.scorch(p)
    }
  }

  draw(): void { this.view.draw(this.fuel) }

  reset(): void {
    this.fuel.reset()
    this.caught.clear()
    this.nearby.clear()
    this.check = this.drops = this.trickle = this.sizzle = 0
    this.jet()
    this.draw()
  }
}
