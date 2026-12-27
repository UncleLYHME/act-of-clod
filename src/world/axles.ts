import * as THREE from 'three'
import { damp, clamp } from '../core/math.ts'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, ThingSpec } from '../physics/thing.ts'

function rim(b: Batch, radius: number): void {
  const r = radius, alloy = 0xcdd0c8, flat = { rz: Math.PI / 2 }
  // Rounded shoulders, a flat tread, and a rim recessed behind the sidewall.
  b.spin([[r * 0.61, -0.119], [r * 0.83, -0.119], [r * 0.956, -0.104], [r, -0.072],
    [r, 0.072], [r * 0.956, 0.104], [r * 0.83, 0.119], [r * 0.61, 0.119]],
  0, 0, 0, 0x232532, LOOK.rubber, 24, flat)
  b.cyl(r * 0.63, r * 0.63, 0.224, 0, 0, 0, 0x303546, LOOK.metal, 20, flat)
  for (const e of [-1, 1]) {
    b.ring(r * 0.594, 0.015, e * 0.112, 0, 0, alloy, LOOK.metal, { ry: Math.PI / 2 }, 18)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4
      b.box(0.028, r * 0.488, 0.049, e * 0.119, Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, alloy, LOOK.metal, 0, { rx: a })
    }
  }
  b.cyl(r * 0.251, r * 0.251, 0.277, 0, 0, 0, alloy, LOOK.metal, 14, flat)
  b.cyl(r * 0.147, r * 0.147, 0.282, 0, 0, 0, 0x484e63, LOOK.metal, 10, flat)
}

/** Positive local Z is forwards. The wheels on the inside of a corner travel less far. */
export class Axles {
  readonly contacts: Shape[] = []
  readonly base: number
  readonly truck: boolean
  readonly radius: number
  private readonly wheels: THREE.Mesh[] = []
  private readonly stop: THREE.Mesh
  private readonly reverse: THREE.Mesh
  private readonly body: THREE.Object3D
  private previous = 0
  private lit = 0
  private angle = 0
  private driver: number | null = null

  constructor(body: THREE.Object3D, truck: boolean) {
    this.body = body
    this.truck = truck
    body.userData.stir = 0
    this.radius = truck ? 0.38 : 0.34
    this.base = truck ? 2.5 : 2.2
    const y = truck ? -0.45 : -0.34
    for (const e of [-1, 1]) for (const z of truck ? [-1.25, 1.25] : [-1.08, 1.12]) {
      const tyre = prototype(`tyre${this.radius}`, b => rim(b, this.radius))
      tyre.position.set(e * (truck ? 0.902 : 0.812), y, z)
      body.add(tyre)
      this.wheels.push(tyre)
      // Rounded contacts inset from the sides keep the bumper clear of kerbs.
      this.contacts.push({ kind: 'ball', r: this.radius, at: [e * (truck ? 0.68 : 0.62), y, z] })
    }
    const back = truck ? -1.92 : -1.74
    this.stop = prototype(`brake${truck}`, b => {
      for (const e of [-1, 1]) b.box(0.184, truck ? 0.25 : 0.097, 0.027, e * (truck ? 0.795 : 0.63), truck ? 0.218 : 0.107, back - 0.062, 0xff3626, LOOK.lamp, 0.01)
      b.box(0.505, 0.033, 0.027, 0, truck ? 1.286 : 0.945, truck ? -1.932 : -1.124, 0xff4639, LOOK.lamp, 0.01)
    })
    this.reverse = prototype(`reverse${truck}`, b => {
      for (const e of [-1, 1]) b.box(0.176, 0.04, 0.021, e * (truck ? 0.795 : 0.63), truck ? 0.037 : 0.011, back - 0.061, 0xfffbdf, LOOK.lamp, 0.007)
    })
    this.stop.castShadow = this.reverse.castShadow = false
    body.add(this.stop, this.reverse)
    this.reset()
  }

  get braking(): boolean { return this.stop.visible }
  get backing(): boolean { return this.reverse.visible }
  get tyres(): readonly THREE.Mesh[] { return this.wheels }

  reset(): void {
    this.previous = this.angle = this.lit = 0
    this.driver = null
    this.stop.visible = this.reverse.visible = false
    for (const wheel of this.wheels) wheel.rotation.set(0, 0, 0, 'YXZ')
    this.body.userData.stir++
  }

  /** A parked front pair can turn before the car starts moving. */
  input(angle: number | null, brake = false, reverse = false): void {
    if (angle !== null) this.lit = 0
    if (this.stop.visible !== brake || this.reverse.visible !== reverse) this.body.userData.stir++
    this.stop.visible = brake
    this.reverse.visible = reverse
    this.driver = angle
  }

  draw(distance: number, turn: number, dt: number): void {
    if (!dt) return
    if (this.driver === null) {
      const speed = distance / dt
      // Some traffic stops in one tick. Give the lamps time to be seen.
      this.lit = this.previous > 1 && (this.previous - speed) / dt > 3.5 ? 0.32 : Math.max(0, this.lit - dt)
      this.previous = speed
      this.input(null, this.lit > 0 && speed >= -0.8, speed < -0.8)
      const aim = Math.abs(distance) > 0.001 ? Math.atan(this.base * turn / distance) : 0
      this.angle = damp(this.angle, clamp(aim, -0.56, 0.56), 15, dt)
    } else this.angle = this.driver
    if (!distance && !turn && Math.abs(this.angle) < 0.0001 && this.wheels[1]?.rotation.y === 0) return
    const tangent = Math.tan(this.angle)
    for (const wheel of this.wheels) {
      const x = wheel.position.x
      const angle = wheel.position.z > 0 ? Math.atan(tangent / (1 - x * tangent / this.base)) : 0
      const roll = (distance - x * turn) / (this.radius * Math.cos(angle))
      wheel.rotation.set((wheel.rotation.x + roll) % (Math.PI * 2), Math.abs(angle) < 0.0001 ? 0 : angle, 0, 'YXZ')
    }
    this.body.userData.stir++
  }
}

export function rolling(object: THREE.Object3D, truck: boolean): Pick<ThingSpec, 'object' | 'axles'> {
  return { object, axles: new Axles(object, truck) }
}
