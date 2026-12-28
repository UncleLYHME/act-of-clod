import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import type { Mood } from '../actor/head.ts'
import { FEET } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { frank, SAUCES } from './snack-cart.ts'

const crumbs = [0xffc067, 0xffe4b0, 0xc58b48]
const smooth = THREE.MathUtils.smoothstep

/** Only the tip of an actual flying roll can make the catch. The walker
 * has a capsule instead of a head collider, so use the posed jaw here. */
export class Lunch {
  readonly bite = frank()
  private food?: Thing
  private groups = 0
  private served = 0
  private caught = -1
  private readonly offset = new THREE.Vector3()
  private readonly turn = new THREE.Quaternion()
  mood?: Mood

  constructor() {
    this.bite.visible = false
  }
  serve(t: Thing, s: Site, cart: Thing): void {
    const head = s.physics.limbs.find(l => l.part === 'head')?.body
    if (!head) return
    // The torso leans to either side during a smack. Bias the kick
    // across the paddle at release, then leave the flight to Rapier.
    const q = new THREE.Quaternion().copy(head.rotation())
    const jaw = new THREE.Vector3(0, -.15, .205).applyQuaternion(q).add(head.translation())
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(cart.home.q)
    const dx = jaw.sub(t.body.translation()).dot(side)
    const v = new THREE.Vector3().copy(t.body.linvel())
    t.body.setLinvel(v.addScaledVector(side, clamp(dx / .121, -1.08, 1.08)), true)
    // Let the tip reach the lips inside the walking capsule. The grill,
    // other food, railings and the rest of the street stay solid.
    const collider = t.colliders[0]!
    this.groups = collider.collisionGroups()
    collider.setCollisionGroups(this.groups & ~(FEET >>> 16))
    this.food = t
    this.served = s.time
    this.mood = 'bite'
  }
  private finish(): void {
    if (this.food) this.food.colliders[0]!.setCollisionGroups(this.groups)
    this.food = undefined
  }
  reset(): void {
    this.finish()
    this.mood = undefined
    this.caught = -1
    this.bite.visible = false
  }
  step(s: Site, cart: Thing): void {
    if (!this.food && this.caught < 0) return
    const head = s.physics.limbs.find(l => l.part === 'head')?.body
    const o = cart.spec.object!
    o.userData.stir++
    if (!head || !s.events.pedestrian() || cart.displaced) return this.reset()
    const facing = new THREE.Quaternion().copy(head.rotation())
    const jaw = new THREE.Vector3(0, -.15, .205).applyQuaternion(facing).add(head.translation())
    const bun = this.bite
    if (this.food) {
      if (this.food.state === 'gone' || s.time - this.served > .279) return this.reset()
      const b = this.food.body
      const q = new THREE.Quaternion().copy(b.rotation())
      const tip = new THREE.Vector3(0, 0, .189).applyQuaternion(q).add(b.translation())
      if (jaw.distanceToSquared(tip) > .129 ** 2) return
      this.offset.copy(b.translation()).sub(jaw)
      this.turn.copy(cart.home.q).invert().multiply(q)
      for (const [i, dash] of bun.children.entries()) dash.visible = this.food.spec.object!.children[i]!.visible
      this.food.remove()
      this.finish()
      this.caught = s.time
      bun.visible = true
      s.sound.play('bite', { at: jaw })
      const dressed = bun.children.every(d => d.visible)
      if (dressed && !s.events.marked('lunch')) {
        s.events.mark('lunch')
        s.events.reward('With everything', 1250)
      }
    }
    const t = s.time - this.caught, gulp = smooth(t, 0, .204)
    if (t > .48) return this.reset()
    this.mood = t > .184 ? 'smug' : 'bite'
    if (!bun.visible) return
    if (t > .154) {
      bun.visible = false
      s.particles.burst('crumb', jaw, {
        n: 13, life: .368, spread: .044, speed: .86, size: .028,
        color: [...crumbs, ...SAUCES.filter((_, i) => bun.children[i]!.visible)],
      })
      return
    }
    const inv = cart.home.q.clone().invert()
    bun.position.copy(jaw).sub(cart.home.p).addScaledVector(this.offset, 1 - gulp).applyQuaternion(inv)
    bun.quaternion.copy(this.turn).slerp(inv.multiply(facing), gulp)
    bun.scale.set(1 - .39 * gulp, 1 - .38 * gulp, 1 - gulp)
  }
}
