import type * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import type { Site } from '../context.ts'
import { Circuit, PERCHES } from './flight.ts'
import { Gull } from './gull.ts'
import type { Reflection } from './reflection.ts'

interface Bird {
  gull: Gull
  path: Circuit
  cycle: number
  wait: number
  from: number
  to: number
}

/** The perches are the actual iron bitts on each quay. A horn rolls
 * down the line. A walker only flushes the nearest gulls. */
export class Flock {
  private readonly birds: Bird[] = []
  private readonly s: Site
  private heard = -10

  constructor(s: Site, mirror: Reflection) {
    this.s = s
    for (let i = 0; i < PERCHES.length; i++) {
      const gull = new Gull(), path = new Circuit(i)
      s.scene.add(gull)
      mirror.add(gull)
      this.birds.push({ gull, path, cycle: 0, wait: 0, from: 0, to: 0 })
    }
    this.reset()
  }

  reset(): void {
    this.heard = -10
    this.birds.forEach((b, i) => {
      b.path.launch(i % 2 ? -1 : 1, false)
      b.cycle = i === 2 ? .24 : i === 5 ? .61 : 0
      b.path.launch(0)
          b.from = b.to = 0
      b.wait = 7 + (i * 9.125 % 23)
      this.show(b, i)
    })
  }

  scatter(x: number, z: number): void {
    for (const b of this.birds) {
      const post = b.path.post, d = Math.hypot(post.x - x, post.z - z)
      if (d < 39) b.wait = Math.min(b.wait, .046 + d / 90)
    }
  }

  private show({ path, gull, cycle, from, to }: Bird, i: number): void {
    path.sample(cycle, from, to)
    gull.position.copy(path.at)
    gull.rotation.order = 'YXZ'
    gull.rotation.y = path.yaw
    gull.pose(this.s.time + i * 8.61, path.open, path.power, path.phase, path.bank, path.climb)
    gull.visible = this.s.eye.distanceToSquared(path.at) < 114 ** 2
  }

  draw(dt: number, eye: THREE.Vector3): void {
    const { s, birds } = this
    if (eye.z > -42) {
      for (const b of birds) b.gull.visible = false
      return
    }
    const actor = s.events.claimant(), foot = s.events.pedestrian()
    for (const [i, b] of birds.entries()) {
      const post = b.path.post, d = actor ? post.distanceTo(actor) : Infinity
      const closing = foot && d > 0 ? Math.max(0, (post.x - foot.pos.x) * foot.vel.x + (post.z - foot.pos.z) * foot.vel.z) / d : 0
      if (b.cycle === 0 && dt > 0 && (d < 3.73 + .83 * closing || (b.wait -= dt) <= 0)) {
        b.path.launch(actor && d < 12 ? post.x - actor.x : 0)
        b.cycle = .0001
        if (s.time - this.heard > 2.3 && b.path.post.distanceTo(eye) < 41) {
          this.heard = s.time
          s.sound.play('gull', { at: b.path.post, k: d < 5 ? .69 : .54 })
        }
      }
      if (b.cycle) {
        // Decide before the flare. Allow for someone running towards
        // the post, then keep climbing even if they turn away.
        if (b.to || (b.cycle > .57 && b.cycle < .804 && d < 6 + 1.9 * closing)) {
          b.to = clamp(b.to + 1.02 * dt)
        }
        b.cycle += dt / b.path.seconds
        if (b.cycle >= 1) {
          b.path.launch(0)
          b.from = b.to
          b.to = 0
          b.cycle = b.from ? b.cycle - 1 : 0
          b.wait = 13 + (i * 6.7 + s.time * .33) % 27
        }
      }
      this.show(b, i)
    }
  }
}
