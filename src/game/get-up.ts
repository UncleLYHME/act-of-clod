import * as THREE from 'three'
import type { Capsule, Collider } from '@dimforge/rapier3d-compat'
import type { Controls } from '../core/input.ts'
import { RAPIER, WALKABLE, type Physics } from '../physics/physics.ts'
import type { Ragdoll } from '../actor/ragdoll.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'
import { TALL } from './stride.ts'

const V = new THREE.Vector3(), P = new THREE.Vector3(), upright = new THREE.Quaternion()
const floor = new RAPIER.Ray(P, new THREE.Vector3(0, -1, 0))
const F = RAPIER.QueryFilterFlags
/** Match the maximum slope on the walking controller. */
export const SLOPE = .95

/** Nearest place with room for the whole walking capsule. A quick rise
 * must fit right here. Only a stranded walker can shunt loose things. */
export function standingRoom(physics: Physics, shape: Capsule, near: THREE.Vector3, maxFloor: number, local: boolean, omit?: Collider): THREE.Vector3 | null {
  const { world } = physics
  const rings = local ? [0, .45] : [0, .45, .9, 1.5, 2.3, 3.2]
  const filters = local ? [F.EXCLUDE_SENSORS] : [F.EXCLUDE_SENSORS, F.EXCLUDE_SENSORS | F.EXCLUDE_DYNAMIC]
  for (const flags of filters) for (const far of rings) for (let i = 0; i < (far ? 8 : 1); i++) for (const lift of [.95, 1.7]) {
    const a = (i / 8) * Math.PI * 2
    P.set(near.x + Math.sin(a) * far, near.y + lift, near.z + Math.cos(a) * far)
    if (world.intersectionWithShape(P, upright, shape, flags, WALKABLE, omit)) continue
    if (clear(physics, V.copy(near).setY(near.y + .25), P, omit && (c => c !== omit)) < 1) continue
    const hit = world.castShape(P, upright, V.set(0, -1, 0), shape, .02, 3, true, flags, WALKABLE, omit)
    // A bin or door grazing the capsule can register at time zero.
    if (!hit || hit.normal1.y < Math.cos(SLOPE)) continue
    const y = P.y - hit.time_of_impact - TALL / 2
    if (y > maxFloor || local && near.y - y > .65) continue
    const owner = physics.ownerOf(hit.collider)
    if (owner?.kind === 'thing' && owner.thing.spec.cover === 'people') continue
    return new THREE.Vector3(P.x, y, P.z)
  }
  return null
}

/** A punch gives the player one chance to roll straight onto their
 * feet. Remember a tap during the hit stop, even if released before
 * landing. Keep the ordinary flop for voluntary dives and sling shots. */
export class GetUp {
  punched = false
  private requested = false
  private breath = 0

  get protected(): boolean { return this.punched || this.breath > 0 }

  cancel(): void {
    this.punched = false
    this.requested = false
  }

  /** Lead with the shoulders. A shared spin about the hips gives
   * each limb the right initial velocity without straining the joints. */
  knock(r: Ragdoll, dir: THREE.Vector3, hard: boolean): void {
    this.punched = true
    const speed = hard ? 6 : 4.8
    r.shove(V.set(dir.x * speed, hard ? 6.2 : 3.85, dir.z * speed), .85)
    const spin = new THREE.Vector3(dir.z, 0, -dir.x).multiplyScalar(hard ? 2.8 : 3.2)
    const hip = r.limbs.pelvis.body.translation()
    for (const { body } of r.all) {
      V.copy(body.translation()).sub(hip).crossVectors(spin, V).add(body.linvel())
      body.setLinvel(V, true)
      body.setAngvel(spin, true)
    }
  }

  control(c: Controls, w: FlingWorld, walking: boolean, dt: number): void {
    if (walking && !w.walker.recovering) {
      this.breath = Math.max(0, this.breath - dt)
      if (this.punched) {
        this.breath = .9
        this.cancel()
      }
    }
    if (!this.punched) return
    this.requested ||= !!(c.movePressed || c.x || c.y || c.flop)
    if (walking && this.requested) w.walker.hurry()
  }

  /** A hand near a wall or a pause at the apex of a throw isn't a
   * landing. Check for a walkable face just under the torso or hips. */
  private landed({ ragdoll, physics }: FlingWorld): boolean {
    for (const limb of [ragdoll.limbs.chest, ragdoll.limbs.pelvis]) {
      P.copy(limb.body.translation())
      const hit = physics.world.castRayAndGetNormal(floor, .38, false, F.EXCLUDE_SENSORS | F.EXCLUDE_DYNAMIC, WALKABLE)
      if (!hit || hit.normal.y < Math.cos(SLOPE)) continue
      const owner = physics.ownerOf(hit.collider)
      if (owner?.kind !== 'thing' || owner.thing.spec.cover !== 'people') return true
    }
    return false
  }

  /** Ordinary falls can settle on an arm or a knee, or get hung up. */
  private lying({ ragdoll, physics }: FlingWorld): boolean {
    return Object.values(ragdoll.limbs).some(({ body }) => {
      const p = body.translation()
      return clear(physics, V.set(p.x, p.y, p.z), P.set(p.x, p.y - .6, p.z)) < 1
    })
  }

  /** Undefined while waiting. Null means the body had to wriggle
   * free and the caller should restart the quiet timer. */
  find(w: FlingWorld, blasts: readonly { at: THREE.Vector3; power: number }[], settled: number, quiet: number, keen: boolean): THREE.Vector3 | null | undefined {
    const { ragdoll: r, walker, town } = w
    if (r.gripping) return
    const quick = this.requested && r.velocity(V).lengthSq() < 5 ** 2 && Math.abs(V.y) < 1.8 && this.landed(w)
    const ready = (settled > (keen ? .2 : .75) || quiet > 5) && (settled > 3 || this.lying(w))
    if (!quick && !ready) return
    const here = r.position(new THREE.Vector3())
    if (blasts.some(b => here.distanceTo(b.at) < 5 + 11 * b.power)) return
    if (town.vehicles.some(t => t.spec.burning?.() && here.distanceTo(t.body.translation()) < 11)) return
    if (quick) {
      const at = walker.find(here, here.y + .08, true)
      if (at) return at
    }
    if (!ready) return
    const at = walker.find(here)
    if (at) return at
    r.shove(V.set((Math.random() - .5) * 4, 6, (Math.random() - .5) * 4), 1)
    return null
  }
}
