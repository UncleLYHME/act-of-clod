import * as THREE from 'three'
import { clamp, damp } from '../core/math.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import { reach, STUDIO, taper } from '../world/edge.ts'
import { clear } from './overlook.ts'
import { room } from './shoulder.ts'

const SOLID = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.ONLY_FIXED
const UP = new THREE.Vector3(0, 1, 0), back = new THREE.Vector3()

/** Unit direction from the subject to the lens. */
export function behind(out: THREE.Vector3, yaw: number, pitch: number): void {
  out.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
}

/** Keep the camera on the set and find room for the boom. */
export class CameraBounds {
  private readonly physics: Physics
  private readonly position: THREE.Vector3
  cramped = 0

  constructor(physics: Physics, position: THREE.Vector3) {
    this.physics = physics
    this.position = position
  }

  /** Walk round a corner until there is room at the actual viewing angle. */
  sidestep(focus: THREE.Vector3, yaw: number, pitch: number, dt: number): number {
    behind(back, yaw, pitch)
    this.cramped = damp(this.cramped, room(this.physics, focus, back, 4) < 2.8 ? 1 : 0, 6, dt)
    if (this.cramped < 0.3) return 0
    let best = 0, most = -1
    for (let i = 1; i <= 12; i++) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52
      behind(back, yaw + turn, pitch)
      const free = room(this.physics, focus, back, 5) - Math.abs(turn) * 0.5
      if (free > most) {
        most = free
        best = turn
      }
    }
    return best * (1 - Math.exp(-3.5 * dt))
  }

  /** The lead point on a fast throw reaches a window before the body
   * does. Keep filming from the street if we can get there on this side
   * of the glass. The normal cutaway reveals the part that went in. */
  impact(focus: THREE.Vector3, direction: THREE.Vector3, free: number, want: number): number {
    const gap = Math.min(4, want)
    back.copy(focus).addScaledVector(direction, gap)
    if (this.walled(back) || clear(this.physics, this.position, back) < 1) return free
    return clear(this.physics, back, focus) > .48 ? gap : free
  }

  /** Moving smoothly takes the camera through whatever has come in between. Cut to `goal` instead of filming the inside of a wall, or to somewhere else round `who` if that is in one as well. */
  dodge(goal: THREE.Vector3, who: THREE.Vector3): boolean {
    const p = this.onset()
    if (!this.walled(p)) return false
    p.copy(goal)
    if (!this.walled(this.onset())) return true
    // nearer first, then further round, and from higher up if need be: the first with a clear view of them, or else the first that is not in a wall
    // `goal` can be right behind them, with a wall in between: that says which way to look, not how far
    const spare = new THREE.Vector3(), back = Math.max(4, goal.distanceTo(who))
    let found = false
    for (const lift of [0, 2.5]) for (let i = 0; i < 12; i++) for (const share of [0.75, 0.5, 0.35, 1]) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52
      p.copy(goal).sub(who).applyAxisAngle(UP, turn).setLength(back * share).add(who)
      p.y += lift
      if (this.walled(this.onset()) || p.distanceTo(who) < 1.2) continue
      if (clear(this.physics, who, p) === 1) return true
      if (!found) spare.copy(p)
      found = true
    }
    p.copy(found ? spare : goal)
    if (!found) this.onset()
    return true
  }
  /** Whatever else happens, the camera stays on the set. */
  onset(onFoot = false): THREE.Vector3 {
    // The outer alley can be closer to the wall than the chase camera's margin.
    const p = this.position, out = reach(p.x, p.z), most = (onFoot ? .996 : .965) * taper(p.y)
    if (out > most) p.set((p.x / out) * most, p.y, STUDIO.z + ((p.z - STUDIO.z) / out) * most)
    p.y = clamp(p.y, 0.4, STUDIO.top - 4)
    return p
  }
  private walled(p: THREE.Vector3): boolean {
    let inside = false
    this.physics.world.intersectionsWithPoint(p, () => !(inside = true), SOLID)
    return inside
  }
}
