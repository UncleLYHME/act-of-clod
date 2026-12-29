import { Vector3 } from 'three'
import { clamp } from '../core/math.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { reach, taper } from '../world/edge.ts'
import type { Rig } from './camera.ts'
import { GROUPS } from './overlook.ts'

// Keep the shoulders in the shot too. A narrow centreline can skim a
// shop pillar and leave half of a sprawled claimant behind it.
const SHOULDERS = new RAPIER.Ball(.62), LENS = new RAPIER.Ball(.25)
const STILL = { x: 0, y: 0, z: 0, w: 1 }
const SOLID = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.ONLY_FIXED
const MINIMUM = 3.2

/** A new shot when the receipt lands. Keep the last bearing where
 * possible, then ease around the claimant until the path runs out. */
export class ClaimView {
  private readonly physics: Physics
  private readonly car?: Thing
  private readonly dir = new Vector3()
  private readonly probe = new Vector3()
  private readonly chosenAt = new Vector3()
  readonly eye = new Vector3()
  readonly focus = new Vector3()
  private angle = 0
  private lift = 0
  private distance = 0
  private width = 0
  private height = 0
  private turning = true

  constructor(physics: Physics, car?: Thing) {
    this.physics = physics
    this.car = car
  }

  /** The form is nearly full width on a short phone. Measure once
   * per orientation without counting its slide-in animation. */
  layout(rig: Rig, root: HTMLElement): void {
    if (this.width === innerWidth && this.height === innerHeight) return
    const paper = root.querySelector<HTMLElement>('.claim .form')
    if (!paper?.parentElement?.offsetWidth) return
    this.width = innerWidth
    this.height = innerHeight
    const sheet = paper.parentElement, box = sheet.getBoundingClientRect()
    const left = box.left + paper.offsetLeft * box.width / sheet.offsetWidth
    rig.aside(clamp((1 - left / innerWidth) / 2, .12, .43))
  }

  private space(angle: number, lift: number, radius: number, flags = SOLID, shape = SHOULDERS): number {
    this.dir.set(Math.sin(angle), lift, Math.cos(angle)).normalize()
    this.probe.copy(this.focus).addScaledVector(this.dir, radius)
    if (reach(this.probe.x, this.probe.z) > .965 * taper(this.probe.y)) return 0
    const hit = this.physics.world.castShape(this.focus, STILL, this.dir, shape, 0, radius, false, flags, GROUPS, undefined, this.car?.body)
    return hit ? Math.max(0, hit.time_of_impact - .06) : radius
  }

  private choose(from: Vector3): void {
    this.chosenAt.copy(this.focus)
    // Show the driver and the bonnet, even after a first-person drive.
    const axles = this.car?.spec.axles
    if (axles && !this.distance) this.dir.set(0, 0, 1).applyQuaternion(axles.root.quaternion)
    const start = axles && !this.distance ? Math.atan2(this.dir.x, this.dir.z) - .92
      : Math.atan2(from.x - this.focus.x, from.z - this.focus.z)
    const radius = this.car ? 7.8 : 5.9
    // Compose around loose wreckage. If something has landed on top of
    // the claimant, still give solid walls priority over the cutaway.
    this.compose(start, radius, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS)
    if (this.distance === MINIMUM) this.compose(start, radius, SOLID)
  }

  private compose(start: number, radius: number, flags: number): void {
    let best = -Infinity
    for (let i = 0; i < 16; ++i) {
      const angle = start + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8
      for (const lift of [.45, .96, .15, 2]) {
        const d = this.space(angle, lift, radius, flags)
        const score = d - .29 * Math.abs(angle - start) - .48 * Math.abs(lift - .45)
        if (score <= best) continue
        best = score
        this.angle = angle
        this.lift = lift
        this.distance = Math.max(d, MINIMUM)
        if (d === radius && lift === .45) return
      }
    }
  }

  get placed(): boolean { return this.distance > 0 }

  frame(at: Vector3, from: Vector3, dt: number, calm: boolean): void {
    const first = !this.placed
    // Soften a settling limb, but never lag a moving car by metres.
    if (first) this.focus.copy(at)
    else this.focus.sub(at).multiplyScalar(Math.exp(-12 * dt)).clampLength(0, .2).add(at)
    // If every view was blocked we are using the wall cutaway. Only
    // search again once the claimant has moved out of that corner.
    const cramped = this.distance === MINIMUM
    if (first || (cramped ? this.focus.distanceToSquared(this.chosenAt) > .25
      : this.space(this.angle, this.lift, this.distance, SOLID, LENS) < this.distance - .15)) this.choose(from)
    if (this.turning && !calm) {
      const next = this.angle + .16 * dt
      if (this.space(next, this.lift, this.distance) >= this.distance) this.angle = next
      else this.turning = false
    }
    this.eye.set(Math.sin(this.angle), this.lift, Math.cos(this.angle)).setLength(this.distance).add(this.focus)
  }
}
