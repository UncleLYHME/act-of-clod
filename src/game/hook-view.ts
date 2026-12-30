import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { clamp, damp } from '../core/math.ts'
import { behind } from './camera-bounds.ts'
import type { Shoulder } from './shoulder.ts'
import type { Winch } from './winch.ts'

const dir = new Vector3(), goal = new Vector3()

/** Sight over the free shoulder. Widen on a long pull so the viewer can
 * see the cable take the strain. Manual aim always owns the lens. */
export class HookView {
  private wide = 0

  reset(): void { this.wide = 0 }

  frame(at: Vector3, camera: PerspectiveCamera, focus: Vector3, shoulder: Shoulder,
    yaw: number, pitch: number, free: boolean, dt: number, line?: Winch) {
    const span = free && line ? line.pin.at.distanceTo(at) : 0
    if (line?.climbing && !line.swinging && free && line.pin.at.y - at.y < 4) {
      pitch = damp(pitch, -.32, 5.4, dt)
    }
    this.wide = damp(this.wide, MathUtils.smoothstep(span, 2, 8), 8, dt)
    const wide = this.wide
    behind(dir, yaw, pitch)
    const side = -(.87 + 2.4 * wide) * clamp(camera.aspect, .68, 1)
    const level = .63 + 1.82 * wide
    const boom = Math.min(3.42 + 1.45 * wide, (at.y + level - .44) / Math.max(.01, -dir.y))
    const lens = camera.position
    lens.set(Math.cos(yaw) * side, level, Math.sin(yaw) * side).add(at).addScaledVector(dir, boom)
    shoulder.clip(at, lens)
    const dist = lens.distanceTo(goal.copy(at).setY(at.y + .63))
    // The wall can push the camera all the way to eye height. Keep
    // looking along the selected ray, even aiming almost vertically.
    focus.copy(lens).addScaledVector(dir, -Math.max(1, dist))
    goal.addScaledVector(dir, -3.5)
    focus.lerp(goal, .82 * wide * MathUtils.smoothstep(dist, .9, 3))
    return { pitch, dist, reveal: MathUtils.smoothstep(dist, .58, 1.13) }
  }
}
