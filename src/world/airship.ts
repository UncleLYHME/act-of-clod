import * as THREE from 'three'
import { clamp, damp, wrap } from '../core/math.ts'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { TOWER_X, TOWER_Z, WIDE } from './belfry.ts'
import type { Site } from './context.ts'

const V = new THREE.Vector3(), DIR = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ')
const FLAT = { x: 0, y: 0, z: 0, w: 1 }
/** A 24 m roof, chimney pots, the gondola and the rise and fall of the hull. */
const CRUISE = 31
// The clock spire rises above cruise altitude. Allow for the diagonal
// of the eaves, the 5.3 m bow and a little room to bank.
const TURN_CLEARANCE = WIDE * Math.SQRT1_2 + 6
const open = (p: THREE.Vector3, pad = 0): boolean => Math.abs(p.x) < 19 - pad && p.z < -49 - pad && p.z > -80 + pad
const START = [-8, 25, -34] as const

/** Company airship. It has somewhere to be, but it keeps changing its mind about where. */
export class Airship {
  readonly thing: Thing
  private readonly site: Site
  private readonly at = new THREE.Vector3(...START)
  private readonly to = new THREE.Vector3()
  private readonly hull = new RAPIER.Ball(3.1)
  private yaw = Math.PI / 2
  private pitch = 0
  private roll = 0
  private v = 1.6
  private want = 1.6
  private left = 0
  private look = 0
  private t = 0

  constructor(s: Site) {
    this.site = s
    this.thing = s.add({
      name: 'Company airship', cover: 'motor', value: 5200, nature: 'moved', at: [...START], ry: Math.PI / 2, mass: 900, bounce: 0.9,
      shapes: [{ kind: 'post', r: 2.1, h: 6.4, axis: 'z' }, { kind: 'ball', r: 1.9, at: [0, 0, 3] }, { kind: 'ball', r: 1.7, at: [0, 0, -3] }, { kind: 'box', half: [0.7, 0.45, 1.3], at: [0, -2.6, 0] }],
      debris: { bit: 'puff', color: [0xf0e2c0], n: 10 }, onKnock: (t) => { s.sound.play('boing', { at: t.body.translation() }); s.events.mark('blimp') },
      object: prototype('blimp', (b) => {
        b.spin([[0, -5.3], [0.7, -5], [1.6, -3.6], [2.15, -1.2], [2.2, 1], [1.8, 3.2], [1, 4.7], [0, 5.2]], 0, 0, 0, 0xd9483a, LOOK.paint, 24, { rx: Math.PI / 2 })
        for (let i = 0; i < 8; i++) b.pipe([[Math.sin(i * 0.7854) * 0.75, Math.cos(i * 0.7854) * 0.75, 4.95], [Math.sin(i * 0.7854) * 2.23, Math.cos(i * 0.7854) * 2.23, 0.2], [Math.sin(i * 0.7854) * 0.75, Math.cos(i * 0.7854) * 0.75, -5]], 0.045, 0xf0e2c0, LOOK.paint, 16)
        b.spin([[2.2, -0.75], [2.24, 0], [2.23, 0.75]], 0, 0, 0, 0xf0e2c0, LOOK.paint, 24, { rx: Math.PI / 2 })
        for (let i = 0; i < 4; i++) b.box(0.12, 1.9, 1.5, Math.sin(i * Math.PI / 2) * 1.5, Math.cos(i * Math.PI / 2) * 1.5, -4.2, 0x2f4a7a, LOOK.paint, 0.05, { rz: -i * Math.PI / 2 })
        b.box(1.3, 0.85, 2.6, 0, -2.6, 0, 0x8a5227, LOOK.wood, 0.2)
        b.box(1.36, 0.34, 2.2, 0, -2.5, 0, 0x9cc4cc, LOOK.gloss, 0.06)
      }),
    })
  }

  cast(wild: boolean): void {
    const { rng } = this.site
    this.at.set(...START)
    this.yaw = Math.PI / 2
    this.pitch = this.roll = this.look = this.t = 0
    this.v = this.want = 1.6
    this.left = wild ? 0 : 20
    this.to.set(20, 25, -34)
    if (wild) for (let i = 0; i < 12; i++) {
      this.at.set(rng.range(-26, 26), rng.range(CRUISE, 32), rng.range(-78, 18))
      this.yaw = rng.range(-Math.PI, Math.PI)
      if (!this.hits(this.at, 0, 0)) break
    }
    this.thing.body.setTranslation(this.at, true)
    this.thing.body.setRotation(Q.setFromAxisAngle(V.set(0, 1, 0), this.yaw), true)
    this.thing.sync()
  }

  /** Somewhere new. Now and then that is right over the plaza, for a closer look. */
  private wander(): void {
    const { rng } = this.site, low = rng.chance(0.35)
    this.to.set(rng.range(low ? -12 : -28, low ? 12 : 28), low ? rng.range(16, 20) : rng.range(CRUISE, 33), low ? rng.range(-74, -56) : rng.range(-78, 22))
    this.want = rng.pick([0.7, 1.6, 2.2, 3, 4.2])
    this.left = rng.range(8, 20)
  }
  /** Something solid within `reach` metres, the way it is pointing. */
  private hits(p: THREE.Vector3, yaw: number, reach: number): boolean {
    DIR.set(Math.sin(yaw), 0, Math.cos(yaw))
    const { world } = this.site.physics, flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC
    if (!reach) return world.intersectionWithShape(p, FLAT, this.hull, flags, undefined, undefined, this.thing.body) !== null
    return world.castShape(p, FLAT, DIR, this.hull, 0, reach, true, flags, undefined, undefined, this.thing.body) !== null
  }

  step(h: number): void {
    const { thing, at, to } = this
    if (thing.state !== 'home') return
    this.t += h
    if ((this.left -= h) < 0 || at.distanceTo(to) < 5) this.wander()
    if ((this.look -= h) < 0) {
      this.look = 0.4
      // up and over, or round if there is no over
      if (this.hits(at, this.yaw, 11)) {
        to.y = Math.min(34, Math.max(to.y, at.y) + 3)
        this.want = 1
        if (at.y > 32) this.wander()
      }
    }
    const dx = TOWER_X - at.x, dz = TOWER_Z - at.z, distance = Math.hypot(dx, dz)
    let aim = Math.atan2(to.x - at.x, to.z - at.z)
    if (distance < TURN_CLEARANCE + 8) {
      // Steer for the nearer tangent instead of waiting at the spire
      // for the pilot to pick a new destination on this side of it.
      const bearing = Math.atan2(dx, dz), offset = wrap(aim - bearing)
      const tangent = Math.asin(Math.min(1, (TURN_CLEARANCE + 1) / distance))
      if (Math.abs(offset) < tangent) aim = bearing + (offset < 0 ? -tangent : tangent)
    }
    const turn = clamp(wrap(aim - this.yaw) * 0.6, -0.32, 0.32), up = open(at, 2) && open(to) ? to.y : Math.max(to.y, CRUISE), climb = Math.max(-1.1, Math.min(1.8, (up - at.y) * 0.45))
    // straight up first, if there are roofs in between
    const want = at.y < CRUISE - 1.5 && !open(to) && at.z < -42 ? 0.15 : this.want
    this.v = damp(this.v, want, 0.5, h)
    this.yaw += turn * h
    this.roll = damp(this.roll, -turn * 0.5, 1.2, h)
    this.pitch = damp(this.pitch, -climb * 0.16, 1.2, h)
    const x = Math.sin(this.yaw), z = Math.cos(this.yaw)
    // The pilot may already be turning back into the plaza, with the
    // spire on the inside of the turn and outside the forward probe.
    // Ease off on approach. A tangent or a departure needs no brake.
    const closing = dx * x + dz * z
    if (closing > 0) {
      this.v = Math.min(this.v, Math.max(0, distance - TURN_CLEARANCE) * .55 * distance / closing)
    }
    thing.before.set(x * this.v, climb, z * this.v)
    at.addScaledVector(thing.before, h)
    thing.body.setNextKinematicTranslation(V.copy(at).setY(at.y + Math.sin(this.t * 0.6) * 0.4))
    thing.body.setNextKinematicRotation(Q.setFromEuler(E.set(this.pitch + Math.sin(this.t * 0.8) * 0.02, this.yaw, this.roll)))
  }
}
