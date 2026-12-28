import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { clamp, makeRng } from '../../core/math.ts'
import { FEET, GRAVITY, RAPIER, STEP } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { beads } from './drops.ts'
import type { Impulse } from './impulse.ts'
import { CENTRE } from './parterre.ts'
import { puddle } from './puddle.ts'
import { BLEED, HEAD, NOZZLE } from './riser.ts'

const LIMIT = 238
const surface = (c: Collider) => c.collisionGroups() !== FEET
const START = new THREE.Vector3(), DIR = new THREE.Vector3()
const local = new THREE.Vector3(), turn = new THREE.Quaternion()
const RAY = new RAPIER.Ray(START, DIR)

function outlet(p: THREE.Vector3, a: number, { z, rise }: typeof NOZZLE) {
  p.set(CENTRE.x + Math.sin(a) * z, HEAD + Math.abs(z) * rise, CENTRE.z + Math.cos(a) * z)
}

class Drop {
  p = new THREE.Vector3()
  v = new THREE.Vector3()
  last = new THREE.Vector3()
  r = 0
  age = 0
  bounce = 0
  ahead?: Drop
  serial = 0
}

/** Parcels keep their launch velocity as the head changes direction.
 * The actual floor, hedge, roof or person interrupts each trajectory.
 * Re-use the bead for its short ricochet instead of spawning more. */
export class Spray {
  private drops = Array.from({ length: LIMIT }, () => new Drop())
  private picture = beads(LIMIT + 2)
  private tip = new Drop()
  private angle = 0
  readonly paving = puddle()
  private next = 0
  private carry = 0
  private alive = 0
  private serial = 0
  private front?: Drop
  private back?: Drop
  private s: Site
  private post: Thing
  private r = makeRng(655)
  private lastSplash = -Infinity
  private lastPat = -Infinity
  soaked = -Infinity
  face = -Infinity
  readonly spot = new THREE.Vector3()

  constructor(s: Site, post: Thing) {
    this.s = s
    this.post = post
    s.scene.add(this.picture.object, this.paving.object)
  }
  reset() {
    this.carry = this.next = this.alive = 0
    this.front = this.back = undefined
    this.face = this.soaked = this.lastSplash = this.lastPat = -Infinity
    this.paving.reset()
    this.picture.show(0)
  }

  private emit(head: Impulse, rear: boolean, age: number) {
    if (this.alive === LIMIT) return
    const b = this.drops[this.alive++]!, r = this.r
    const nozzle = rear ? BLEED : NOZZLE
    b.serial = ++this.serial
    b.ahead = rear ? this.back : this.front
    if (rear) this.back = b
    else this.front = b
    const a = head.angle
    outlet(b.p, a, nozzle)
    b.last.copy(b.p)
    // The spoon cuts through the jet on each return. A brief, low fan
    // sprays the near side of the beds before the stream clears it.
    const cut = !rear && head.arm < .232
    const turn = a + (rear ? Math.PI : 0) + (cut ? r.range(.037, .79) : r.range(-.0033, .0033))
    const speed = (rear ? 3.179 : cut ? r.range(1.27, 5.19) : 7.314) * head.pressure * (1 + .046 * Math.sin(this.s.time * 4.39) + r.range(-.006, .006))
    const rise = cut ? r.range(-.312, .622) : nozzle.rise + r.range(-.0041, .0041)
    b.v.set(Math.sin(turn) * speed, speed * rise, Math.cos(turn) * speed)
    b.r = (rear ? .012 : cut ? .021 : .0239) * r.range(.899, 1.123)
    b.age = b.bounce = 0
    if (age) this.travel(b, age)
  }

  private hit(b: Drop, person: boolean) {
    const { s, r } = this
    if (person) {
      this.soaked = s.time
      this.spot.copy(b.p)
      if (s.time - this.lastSplash > .321) {
        s.sound.play('spatter', { k: .73, at: b.p })
        s.particles.burst('drop', b.p, { n: 7, color: [0xb3e6ff, 0xd3f1ff], size: .014, spread: .02, speed: 1.28, life: .27 })
        this.lastSplash = s.time
      }
    } else if (b.p.y < .087) {
      this.paving.hit(b.p)
    }
    if (s.time - this.lastPat > .378 && b.p.y < .6 && s.eye.distanceToSquared(b.p) < 21 ** 2) {
      s.sound.play('trickle', { at: b.p, k: .317 })
      this.lastPat = s.time
    }
    // Rebound away from the near face. The main jet does not continue
    // across the ground behind someone standing in its way.
    const side = b.p.y > .81 ? -.22 : .096
    b.v.set(side * b.v.x + r.range(-.885, .885), r.range(.54, 1.753), side * b.v.z + r.range(-.885, .885))
    b.r *= r.range(.585, .948)
    b.bounce = r.range(.111, .233)
  }

  private travel(b: Drop, h: number): boolean {
    b.age += h
    b.p.addScaledVector(b.v, h)
    b.p.y -= .5 * GRAVITY * h * h
    b.v.addScaledVector(this.s.breeze, h * (.012 + b.age * .112))
    b.v.y -= GRAVITY * h
    if (b.bounce) return (b.bounce -= h) > 0 && b.p.y > .025
    // Sweep short segments rather than looking for a point inside a
    // thin panel. No per-drop collision bodies or separate physics world.
    if (b.p.y > .124 && b.p.distanceToSquared(b.last) < .116 ** 2) return true
    START.copy(b.last)
    DIR.subVectors(b.p, START)
    const physics = this.s.physics
    // The walking capsule stops shins at the curb, but it encloses
    // a lot of empty air. Let the stream reach the posed limbs.
    const hit = physics.world.castRay(RAY, 1, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined, undefined, this.post.body, surface)
    if (hit) {
      b.p.copy(START).addScaledVector(DIR, hit.timeOfImpact)
      const owner = physics.ownerOf(hit.collider)
      if (owner?.kind === 'limb' && owner.limb.part === 'head') {
        // The collider covers the back of the head as well. A hit on
        // the hair still drips onto the collar, but doesn't sting the eyes.
        const body = owner.limb.body
        local.copy(b.p).sub(body.translation()).applyQuaternion(turn.copy(body.rotation()).invert())
        if (local.z > .04) this.face = this.s.time
      }
      this.hit(b, owner?.kind === 'limb')
    } else if (b.p.y <= .042) {
      b.p.y = .042
      this.hit(b, false)
    } else b.last.copy(b.p)
    return b.age < 1.32
  }

  step(head: Impulse, h: number) {
    this.paving.step(h)
    for (let i = this.alive - 1; i >= 0; i--) {
      const b = this.drops[i]!
      if (this.travel(b, h)) continue
      b.serial = 0
      this.drops[i] = this.drops[--this.alive]!
      this.drops[this.alive] = b
    }
    if (head.pressure < .08 || this.post.state !== 'home') {
      this.front = this.back = undefined
      this.carry = 0
      return
    }
    this.angle = head.angle
    // A slow-motion hit shrinks h. A late frame does the opposite.
    // Meter by game time, staggering parcels within a long step.
    this.carry += h
    while (this.carry >= STEP) {
      this.carry -= STEP
      this.emit(head, false, this.carry)
      if (++this.next % 2 === 0) this.emit(head, true, this.carry)
    }
  }
  /** Fill just the fraction of the stream still attached to each
   * outlet. In slow motion this can span several rendered frames. */
  private lip(n: number, first: Drop | undefined, nozzle: typeof NOZZLE): number {
    if (!first?.serial || first.bounce || first.age > 2 * STEP) return n
    const b = this.tip
    outlet(b.p, this.angle, nozzle)
    if (first.p.distanceToSquared(b.p) < 1e-10) return n
    b.v.copy(first.v)
    b.r = first.r
    this.picture.set(n, b, first, .977)
    return n + 1
  }

  draw() {
    this.paving.draw()
    for (let i = 0; i < this.alive; ++i) {
      const b = this.drops[i]!
      const ahead = b.ahead
      const joined = ahead && !b.bounce && !ahead.bounce && ahead.serial > 0 && ahead.serial < b.serial &&
        ahead.p.distanceToSquared(b.p) < .137 ** 2 && ahead.age - b.age < .026 && DIR.subVectors(ahead.p, b.p).dot(b.v) > 0
      this.picture.set(i, b, joined ? ahead : undefined, b.bounce ? clamp(b.bounce * 8.53) : .977)
    }
    const n = this.lip(this.alive, this.front, NOZZLE)
    this.picture.show(this.lip(n, this.back, BLEED))
  }
}
