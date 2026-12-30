import * as THREE from 'three'
import type { Controls } from '../core/input.ts'
import { clamp, damp } from '../core/math.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import type { Axles } from '../world/axles.ts'
import type { Rear } from '../gfx/rear.ts'
import { Mirrors } from '../world/cars/mirrors.ts'
import type { Drive } from './drive.ts'
import { WreckView } from './wreck-view.ts'

const UP = new THREE.Vector3()

/** Keep the chase camera following the car even when looking out of the
 * windscreen. A rear check, a rollover or opening the door can then cut
 * straight to a safe exterior shot without passing through the bodywork. */
export class DriverView {
  private selected = false
  private turn = 0
  private pitch = 0
  private idle = 0
  private readonly position = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()
  private lens = 0
  private outside = false
  readonly wreck = new WreckView()
  private mirrors?: Mirrors
  get override(): boolean { return this.lens !== 0 }
  get active(): boolean { return this.override && !this.outside }

  fit(rear: Rear): THREE.Group {
    this.mirrors = new Mirrors(rear)
    return this.mirrors.group
  }

  warm(renderer: THREE.WebGLRenderer): void {
    this.mirrors?.rear.warm(renderer)
  }

  restore(cam: THREE.PerspectiveCamera): void {
    if (!this.override) return
    if (this.active) this.mirrors?.stow()
    cam.position.copy(this.position)
    cam.quaternion.copy(this.rotation)
    cam.fov = this.lens
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.lens = 0
  }

  reset(): void {
    this.wreck.reset()
    this.selected = false
    this.turn = this.pitch = this.idle = 0
  }

  cabin(drive: Drive | undefined): Axles | null {
    const car = drive?.car
    if (!car?.spec.axles || drive?.passenger || drive?.transfer || car.state !== 'home' ||
      UP.set(0, 1, 0).applyQuaternion(car.spec.axles.root.quaternion).y < .55) return null
    return car.spec.axles
  }

  choose(drive: Drive | undefined, c: Controls): Axles | null {
    const cabin = this.cabin(drive)
    if (!cabin) {
      this.reset()
      return null
    }
    if (c.changeView) {
      if (this.selected) this.reset()
      else this.selected = true
    }
    if (c.grab) {
      this.turn = this.pitch = 0
      return null
    }
    return this.selected ? cabin : null
  }

  draw(cam: THREE.PerspectiveCamera, axles: Axles | null, c: Controls, calm: boolean, dt: number): void {
    this.position.copy(cam.position)
    this.rotation.copy(cam.quaternion)
    this.lens = cam.fov
    this.outside = !axles
    surfaceUniforms.uPeep.value.set(0, 0, 0, 0)
    if (!axles) {
      cam.position.copy(this.wreck.eye)
      cam.lookAt(this.wreck.at)
      cam.fov = this.wreck.lens
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      return
    }
    const { chassis, truck, root } = axles
    this.idle = c.lookX || c.lookY ? 0 : this.idle + dt
    this.turn = clamp(this.turn + c.lookX, -1.37, 1.37)
    this.pitch = clamp(this.pitch - c.lookY, -.48, .5)
    if (!calm && this.idle > .58) {
      this.turn = damp(this.turn, 0, 6, dt)
      this.pitch = damp(this.pitch, 0, 6, dt)
    }
    // Ride the same sprung chassis as the hands and the steering column.
    cam.quaternion.copy(root.quaternion).multiply(chassis.quaternion)
    if (truck) cam.position.set(-.389, 1.049, 1.004)
    else cam.position.set(-.36, .73, -.095)
    // Lean towards the dials in portrait without losing the road over the rim.
    const narrow = 1 - THREE.MathUtils.smoothstep(cam.aspect, .49, .89)
    const tall = 1 - THREE.MathUtils.smoothstep(cam.aspect, .39, .47)
    const centre = narrow * .095 + .022 * tall
    cam.position.x += centre
    cam.position.y -= narrow * .024
    cam.position.z += narrow * (truck ? .012 : .023)
    const nod = calm ? 0 : axles.wear.nod
    if (!calm) {
      cam.position.x -= .063 * axles.wear.lean
      cam.position.z += .094 * nod
      cam.position.y -= .036 * Math.abs(nod)
    }
    cam.position.applyQuaternion(cam.quaternion).add(root.position)
    cam.rotateY(Math.PI - this.turn)
    cam.rotateX(this.pitch - (truck ? .217 : .199) + .039 * narrow - .122 * nod)
    cam.fov = (truck ? 81 : 75) + 24 * clamp((1.32 - cam.aspect) / .8) - 3 * narrow + 5 * tall
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.mirrors?.aim(axles, cam, centre, narrow)
  }
}
