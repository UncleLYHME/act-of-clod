import * as THREE from 'three'
import { clamp, wrap } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Site } from '../world/context.ts'
import type { Suite } from '../world/shell.ts'
import type { Actor } from './actor.ts'
import type { Act } from './acts.ts'
import type { Floor } from './floor.ts'
import type { Stop } from './furniture.ts'

const upright = { x: 0, y: 0, z: 0, w: 1 }, shoulders = new RAPIER.Capsule(.49, .283)
const along = new THREE.Vector3()

interface Host {
  actor: Actor
  suite: Suite
  walking: boolean
  scared: Act
  /** Undefined until the guest comes close, null after one attempt. */
  aside?: THREE.Vector3 | null
}

function refuge({ actor: a, suite: s }: Host, floor: Floor, stop: Stop, guest: THREE.Vector3): THREE.Vector3 | null {
  const dx = a.at.x - s.at.x, dz = a.at.z - s.at.z
  const c = Math.cos(s.yaw), k = Math.sin(s.yaw)
  const x = dx * c - dz * k, z = s.deep / 2 - dx * k - dz * c
  const next = floor.aside({ x, z }, stop)
  if (next === null) return null
  const to = s.spot(next, z)
  // The guest might have come round behind us.
  if ((guest.x - a.at.x) * (to.x - a.at.x) + (guest.z - a.at.z) * (to.z - a.at.z) > 0) return null
  return to
}

/** Back away looking at the guest. Use the ordinary stride in reverse
 * and let the normal walk take us back once the guest goes by. */
export function makeRoom(p: Host, stop: Stop, guest: THREE.Vector3, floor: Floor, site: Site, dt: number): boolean {
  const { actor: a } = p
  if (stop.on || a.fig.seated || p.suite.lost || !p.suite.through) return false
  if (p.aside === undefined && a.at.distanceToSquared(guest) < 2.94 ** 2 && Math.abs(a.at.y - guest.y) < .8) {
    p.aside = refuge(p, floor, stop, guest)
  }
  if (!p.aside) return false
  along.subVectors(p.aside, a.at).setY(0)
  const left = along.length()
  if (left < .002) { p.aside = null; return false }
  along.divideScalar(left)
  const d = Math.min(left, dt * 1.85)
  // The floor plan knows about fixtures. Check people, debris and the
  // visitor as well, including anyone who stepped into the gap since.
  if (site.physics.world.castShape(a.at, upright, along, shoulders, 0, d, false,
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, a.thing.body)) {
    p.aside = null
    return false
  }
  p.walking = true
  a.at.addScaledVector(along, d)
  a.turn(Math.atan2(-along.x, -along.z), 17, dt)
  a.eyes.turn = clamp(wrap(Math.atan2(guest.x - a.at.x, guest.z - a.at.z) - a.yaw), -1.1, 1.1)
  a.do('walk')
  a.paces(-d)
  return true
}

export function faceGuest({ actor, scared }: Host, you: THREE.Vector3, visitor: THREE.Vector3 | undefined, dt: number): void {
  if (visitor) actor.brace = clamp((1.85 - visitor.distanceTo(actor.at)) / 0.88)
  if (scared === 'cower') return
  const to = visitor ?? you, dx = to.x - actor.at.x, dz = to.z - actor.at.z
  const yaw = Math.atan2(dx, dz)
  if (actor.fig.seated) actor.eyes.turn = clamp(wrap(yaw - actor.yaw), -1.1, 1.1)
  else actor.turn(yaw, 9, dt)
  // Meet the visitor's eyes, including when looking up from a low chair.
  const height = actor.at.y + 0.61 + (actor.fig.seated ? 1.1 : 1.46) * (actor.fig.look.tall - 1)
  actor.eyes.nod = clamp(Math.atan2(height - to.y - (visitor ? 0.68 : 0), Math.hypot(dx, dz)), -0.56, 0.37)
}
