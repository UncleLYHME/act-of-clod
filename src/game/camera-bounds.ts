import * as THREE from 'three'
import { clamp, damp } from '../core/math.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import { axis } from '../world/city/extent.ts'
import { terrain } from '../world/city/terrain.ts'
import { reach, STUDIO, taper } from '../world/edge.ts'
import { besideCar, clear, GROUPS } from './overlook.ts'
import { room } from './shoulder.ts'

const SOLID = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.ONLY_FIXED
const UP = new THREE.Vector3(0, 1, 0), back = new THREE.Vector3()
const span = new RAPIER.Cuboid(.24, 1.6, 1)
const bumper = new RAPIER.Cuboid(.74, .32, .02), path = new THREE.Vector3(), low = new THREE.Vector3()
const OVERHANG = 2.65 - bumper.halfExtents.z
const facing = new THREE.Quaternion(), basis = new THREE.Quaternion(), vertical = new THREE.Vector3()

/** Unit direction from the subject to the lens. */
export function behind(out: THREE.Vector3, yaw: number, pitch: number): void {
  out.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
}

/** Keep the camera on the set and find room for the boom. */
export class CameraBounds {
  private readonly physics: Physics
  readonly scenery
  private readonly position: THREE.Vector3
  cramped = 0
  dip = 0

  constructor(physics: Physics, position: THREE.Vector3) {
    this.physics = physics
    this.scenery = besideCar(physics)
    this.position = position
  }

  /** Look along the path of the boom, including the road we will cover
   * in the next half second. Slide beneath a sign before reaching it,
   * instead of pulling the camera through the back window. */
  drive(focus: THREE.Vector3, dir: THREE.Vector3, velocity: THREE.Vector3, want: number, dt: number, cut: boolean, bumperY = Math.max(.7, focus.y - 1.46)): number {
    const along = path.copy(dir).setY(0).normalize().dot(velocity)
    const lead = 1.4 + clamp(-along * .5, 0, 12)
    const horizontal = want * Math.hypot(dir.x, dir.z)
    const trail = horizontal + 1 + clamp(along * .5, 0, 8)
    facing.setFromAxisAngle(UP, Math.atan2(dir.x, dir.z))
    let height = this.clearance(focus, lead, trail), limit = 1
    if (height < Infinity) {
      // Only duck for an opening the car could drive through. Leave
      // a bonnet's length between the edge of an awning and a shop
      // sill. The van driver's eye is higher, but the sill is not.
      // Start both sweeps at the centre. Contact at one end must
      // leave the other end free to see an arch behind us.
      low.copy(focus).y = bumperY
      const world = this.physics.world
      const front = world.castShape(low, facing, back.copy(path).negate(), bumper, 0, lead + OVERHANG, true, SOLID, GROUPS)
      const rear = world.castShape(low, facing, path, bumper, 0, trail + OVERHANG, true, SOLID, GROUPS)
      if (front || rear) {
        const ahead = front ? front.time_of_impact - OVERHANG : lead
        const behind = rear ? rear.time_of_impact - OVERHANG : trail
        height = ahead + behind > 0 ? this.clearance(focus, ahead, behind) : Infinity
        if (ahead < 0 && behind > 0) {
          // The bonnet is under the shop awning. The lens needn't go
          // there, but the inner part of the boom must fit. Limit the
          // angle only as far as that edge plus the lens radius.
          const edge = Math.min(-ahead, behind)
          const rise = this.clearance(focus, 0, edge) - .32
          if (rise < Infinity) limit = rise / Math.hypot(rise, edge + .32)
        }
      }
    }
    // The lens sits .25 m above the boom. Leave .28 m for the
    // corners of its near plane, including the wider portrait view.
    const dip = Math.max(0, dir.y - (height - .53) / want)
    this.dip = cut ? dip : damp(this.dip, dip, dip > this.dip ? 12 : 4, dt)
    if (this.dip < .001 && dir.y <= limit || dir.y < -.06) return room(this.physics, focus, dir, want, this.scenery)
    const y = Math.max(-.06, Math.min(limit, dir.y - this.dip))
    dir.setY(0).setLength(Math.sqrt(1 - y * y)).y = y
    back.copy(focus).y -= .28
    return room(this.physics, back, dir, want, this.scenery)
  }

  private clearance(focus: THREE.Vector3, lead: number, trail: number): number {
    span.halfExtents.z = (lead + trail) / 2
    back.copy(focus).addScaledVector(path, (trail - lead) / 2).y += span.halfExtents.y
    let height = Infinity
    this.physics.world.intersectionsWithShape(back, facing, span, c => {
      if (c.shapeType() !== RAPIER.ShapeType.Cuboid) return true
      const extent = c.halfExtents()!
      // Include the lower edge of a sloping awning.
      vertical.copy(UP).applyQuaternion(basis.copy(c.rotation() as THREE.Quaternion).invert())
      const base = c.translation().y - Math.abs(vertical.x) * extent.x - Math.abs(vertical.y) * extent.y - Math.abs(vertical.z) * extent.z
      if (base > focus.y + .08) height = Math.min(height, base - focus.y)
      return true
    }, SOLID, GROUPS)
    return height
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
    if (out > most) {
      const x = axis(p.x)
      p.set(x + (p.x - x) * most / out, p.y, STUDIO.z + (p.z - STUDIO.z) * most / out)
    }
    p.y = clamp(p.y, terrain(p.x, p.z) + .4, STUDIO.top - 4)
    return p
  }
  private walled(p: THREE.Vector3): boolean {
    let inside = false
    this.physics.world.intersectionsWithPoint(p, () => !(inside = true), SOLID)
    return inside
  }
}
