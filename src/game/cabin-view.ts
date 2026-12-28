import * as THREE from 'three'
import { clamp, damp } from '../core/math.ts'

export interface Lookout { weight: number; sill: number; ceiling: number; down: number }

/** Leave a little travel in the direction of the window, even at full
 * lean. Otherwise the walker can cross the cabin without seeing a step. */
export function leanToGlass(eye: THREE.Vector3, view: Lookout, lean: number): void {
  eye.z -= Math.max(0, eye.z - view.sill) * lean * .88
  // A jumper needs room for the top of a portrait frustum under the roof.
  eye.y = Math.min(eye.y + .061 * lean, view.ceiling - .295)
}

const P = new THREE.Vector3()

/** In a glazed carriage a normal chase boom would be pressed against
 * the rider. Lift the camera into the upper corner behind the rider
 * instead, moving in the frame of the cabin even at the top of its arc. */
export function cabinView(cam: THREE.Vector3, floor: THREE.Vector3Like, yaw: number, dt: number, ramp = false): void {
  cam.sub(floor)
  if (ramp) {
    // A dive through the door can end with the walker getting up on
    // either side. Keep the lens outside until we know which way to go.
    cam.z += clamp(damp(cam.z, -2.68, 9, dt) - cam.z, -8.6 * dt, 8.6 * dt)
    cam.x = damp(cam.x, 0, 12, dt)
    cam.y = damp(cam.y, 1.62, 12, dt)
    cam.add(floor)
    return
  }
  P.set(-1.06 * Math.sin(yaw + .56), 1.95, .74 * Math.cos(yaw + .56))
  cam.lerp(P, 1 - Math.exp(-8 * dt))
  cam.x = clamp(cam.x, -1.1, 1.1)
  cam.y = clamp(cam.y, 1.3, 1.98)
  cam.z = clamp(cam.z, -.77, .77)
  cam.add(floor)
}
