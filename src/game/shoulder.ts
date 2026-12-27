import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { clamp, damp } from '../core/math.ts'
import { FEET, RAPIER, type Physics } from '../physics/physics.ts'
import { GROUPS } from './overlook.ts'

const STILL = { x: 0, y: 0, z: 0, w: 1 }, UP = new THREE.Vector3(0, 1, 0)
const LENS = new RAPIER.Ball(.32), EYE = new RAPIER.Ball(.23), BODY = new RAPIER.Ball(.39)
const SOLID = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC
const P = new THREE.Vector3(), D = new THREE.Vector3()

/** How far the camera can back off before a wall touches the edge of the lens. */
export function room(physics: Physics, from: THREE.Vector3, dir: THREE.Vector3, want: number): number {
  const hit = physics.world.castShape(from, STILL, dir, LENS, 0, want, false, SOLID, GROUPS)
  return hit ? Math.max(.7, hit.time_of_impact - .05) : want
}

/** The street camera can look over a car. Test the original sight line to
 * the upper body, so the lift itself cannot make the car disappear and
 * send the camera straight back down. Ignore passers-by and loose debris. */
export class Shoulder {
  private readonly physics: Physics
  lift = 0
  constructor(physics: Physics) { this.physics = physics }

  // Windows are sensors because a running player can smash them. The
  // lens should stay on the pavement even while panning past the frame.
  private readonly scenery = (c: Collider): boolean => {
    const o = this.physics.ownerOf(c)
    return o ? o.kind === 'thing' && o.thing.cover !== 'people' : !c.isSensor()
  }
  private readonly vehicle = (c: Collider): boolean => {
    const o = this.physics.ownerOf(c)
    return o?.kind === 'thing' && !!o.thing.spec.axles
  }
  private free(dir: THREE.Vector3, want: number): number {
    const hit = this.physics.world.castShape(P, STILL, dir, LENS, 0, want, false,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, FEET, undefined, undefined, this.scenery)
    return hit ? Math.max(0, hit.time_of_impact - .05) : want
  }

  distance(at: THREE.Vector3, dir: THREE.Vector3, want: number, last: number, turn: number, dt: number): number {
    const { physics } = this
    P.copy(at).y += .36
    const car = physics.world.castShape(P, STILL, dir, BODY, 0, want, true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, GROUPS, undefined, undefined, this.vehicle)
    P.y = at.y + .68
    const pitch = Math.asin(dir.y)
    let rise = 0
    if (car) {
      const o = physics.ownerOf(car.collider)
      const van = o?.kind === 'thing' && o.thing.spec.axles?.truck
      const elevation = Math.atan2(van ? 1.2 : .66, Math.max(.95, car.time_of_impact))
      rise = Math.max(0, elevation - pitch)
      // Keep the shot under the awning if a higher angle would hit it.
      if (rise > 0 && this.free(tilt(D.copy(dir), elevation), want) < 3.1) rise = 0
    }
    this.lift = dt ? damp(this.lift, rise, rise > this.lift ? 9 : 5, dt) : rise
    if (this.lift > .001) tilt(dir, Math.min(1.25, pitch + this.lift))
    const free = this.free(dir, want)
    // No useful third-person view in a narrow gap. Require extra space
    // to pull back out so a small change cannot toggle the shot.
    if (free < (last < 2 ? 2.75 : 2.3)) return 0
    if (!turn || !dt) return free
    // On a pan, start folding the boom just before it meets a corner.
    D.copy(dir).applyAxisAngle(UP, clamp(-turn * .24 / dt, -.55, .55))
    // Any lift left over from a car will be mostly gone by then.
    if (this.lift > .001 && !car) tilt(D, pitch + this.lift * .3)
    const next = this.free(D, want)
    return Math.min(free, next < 2.3 ? 0 : next)
  }

  /** Sweep the actual sight line after smoothing. The requested shot and the
   * lens can be on opposite sides of a thin panel while backing into it. */
  clip(at: THREE.Vector3, lens: THREE.Vector3): boolean {
    P.copy(at).y += .68
    D.copy(lens).sub(P)
    const hit = this.physics.world.castShape(P, STILL, D, EYE, 0, 1, false,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, FEET, undefined, undefined, this.scenery)
    if (hit) lens.copy(P).addScaledVector(D, hit.time_of_impact)
    return !!hit
  }
}

function tilt(dir: THREE.Vector3, elevation: number): THREE.Vector3 {
  dir.setY(0).setLength(Math.cos(elevation))
  return dir.setY(Math.sin(elevation))
}
