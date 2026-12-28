import * as THREE from 'three'
import { clamp, damp, wrap } from '../core/math.ts'
import { REST } from '../launcher/sling.ts'

const eye = new THREE.Vector3(), dots = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
const smooth = THREE.MathUtils.smoothstep

/** A fast swipe can turn the table all the way round between frames.
 * Keep the lens behind the seat, leaving room for the usual easing. */
export function followTurn(cam: THREE.Vector3, focus: THREE.Vector3, yaw: number): void {
  const bearing = Math.atan2(REST.x - cam.x, cam.z - REST.z)
  const lag = wrap(yaw - bearing)
  if (Math.abs(lag) <= .81 || cam.distanceToSquared(REST) > 144) return
  const angle = clamp(lag, -.81, .81) - lag
  cam.sub(REST).applyAxisAngle(up, angle).add(REST)
  focus.sub(REST).applyAxisAngle(up, angle).add(REST)
}

/** Keep the pouch and the flight path in the same picture. A steep
 * launch used to leave just the pencil tips on screen. */
export function lineUp(cam: THREE.Vector3, focus: THREE.Vector3, pouch: THREE.Vector3, dir: THREE.Vector3, yaw: number, pull: number, dt: number, cut: boolean): number {
  if (!cut && pull > .12) followTurn(cam, focus, yaw)
  const arm = 4.3 + pull * .9
  const rise = Math.max(.51, 1.5 - arm * dir.y)
  eye.set(-Math.sin(yaw) * arm + Math.cos(yaw) * 1.05, rise, Math.cos(yaw) * arm + Math.sin(yaw) * 1.05).add(pouch)
  dots.copy(pouch).addScaledVector(dir, 16)
  const above = Math.atan2(.26 - rise, arm) + .29 + .065 * pull
  dots.y = Math.min(dots.y + .9, eye.y + Math.tan(above) * Math.hypot(dots.x - eye.x, dots.z - eye.z))
  const k = cut ? 1 : 1 - Math.exp(-9 * dt)
  cam.lerp(eye, k)
  focus.lerp(dots, k)
  return 56 + pull * 12 + 5 * smooth(dir.y, .34, .71)
}

/** A view over one shoulder at speed. Look across the line of flight
 * so that the shoes don't hide the entire body. The steering direction
 * stays along the throw, independent of the camera angle. */
export class AirView {
  mode: 'off' | 'aim' | 'flight' = 'off'
  side = 0
  tilt = 0
  close = 0

  centre(): void {
    this.side = this.tilt = this.close = 0
  }

  launch(ray: THREE.Vector3): void {
    this.mode = 'flight'
    this.centre()
    // Start at the pitch of the aiming lens. A chase camera pitched
    // straight down at release can whip through 15 degrees in one frame.
    this.tilt = Math.atan2(ray.y, Math.hypot(ray.x, ray.z)) + .21
  }

  follow(at: THREE.Vector3, speed: number, up: number, open: boolean, calm: boolean, dt: number): void {
    const fast = open ? smooth(speed, 10, 35) : 0
    this.close = damp(this.close, fast, fast > this.close ? 10 : 4, dt)
    const angle = calm ? 0 : fast
    // Travel between the pencils before swinging out over the street.
    // A weak pull takes longer to reach the same clearance.
    const away = smooth(Math.hypot(at.x - REST.x, at.z - REST.z), 4.3, 8.2)
    this.side = damp(this.side, -.41 * angle * away, 10, dt)
    this.tilt = damp(this.tilt, clamp(.61 * up / Math.max(1, speed) - .18, -.34, .41) * angle, 6, dt)
  }
}
