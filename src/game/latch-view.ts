import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import type { FootView } from './shoulder.ts'

/** Let the last step carry the shoulder up to the door while the eye
 * stays far enough back to see the lever. A player steering through a
 * hall can keep looking straight ahead. Never steer their view for them. */
export class LatchView {
  readonly lean = new THREE.Vector3()
  private readonly want = new THREE.Vector3()

  update(walk: FootView, yaw: number, pitch: number, calm: boolean, dt: number): void {
    const { lean, want } = this
    if (calm) {
      lean.setScalar(0)
      return
    }
    if (!lean.lengthSq() && !walk.atLatch) return
    want.setScalar(0)
    // The eye stays inside until the shoulders clear the jamb, even
    // when the last step to a street door is outside the room bounds.
    if (walk.hand && walk.atLatch) {
      const x = walk.hand.x - walk.at.x, z = walk.hand.z - walk.at.z
      const sin = Math.sin(yaw), cos = Math.cos(yaw)
      const ahead = x * sin - z * cos
      const facing = THREE.MathUtils.smoothstep(ahead, .02, .24) * (1 - THREE.MathUtils.smoothstep(Math.abs(pitch), .32, .68))
      const back = clamp(.89 - ahead, 0, .55) * facing
      const side = clamp((x * cos + z * sin) * .62, -.24, .24) * back
      want.set(-sin * back + cos * side, 0, cos * back + sin * side)
    }
    // Blend in world space so a sudden turn can't swing the camera in
    // an arc. Rejoin the walker more slowly after the door swings away.
    const reaching = want.lengthSq() > 0
    const k = 1 - Math.exp(-(reaching ? 21 : 9) * dt)
    lean.add(want.sub(lean).multiplyScalar(k).clampLength(0, (reaching ? 3.4 : 2) * dt))
    if (lean.lengthSq() < 1e-6) lean.setScalar(0)
  }
}
