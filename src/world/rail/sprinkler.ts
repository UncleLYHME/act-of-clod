import * as THREE from 'three'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Impulse } from './impulse.ts'
import { CENTRE } from './parterre.ts'
import { HEAD, MID, riser, TAP } from './riser.ts'
import { Spray } from './spray.ts'

export class Sprinkler {
  readonly post: Thing
  readonly mechanism = new Impulse()
  private readonly s: Site
  private readonly at = new THREE.Vector3(CENTRE.x, TAP, CENTRE.z)
  private readonly iron = riser()
  private readonly jet: Spray
  private hiss = 0

  constructor(s: Site) {
    this.s = s
    this.post = s.add({
      name: 'Sprinkler', cover: 'street', nature: 'bolted', mass: 42, value: 540,
      grip: 437, damping: 1.5, at: [CENTRE.x, MID, CENTRE.z], object: this.iron.post,
      shapes: [
        { kind: 'post', r: .324, h: .138, at: [0, .07 - MID, 0] },
        { kind: 'post', r: .155, h: .283, at: [0, .273 - MID, 0] },
        { kind: 'post', r: .096, h: .893, at: [0, .838 - MID, 0] },
        { kind: 'post', r: .269, h: .081, at: [0, TAP - MID, 0] },
        { kind: 'post', r: .166, h: .321, at: [0, HEAD + .088 - MID, 0] },
      ],
      onSmack: () => this.turn(),
      onKnock: t => {
        if (t.state === 'home') { t.knocked = false; return }
        s.sound.play('snap', { at: this.at })
        if (this.mechanism.open) s.sound.play('splash', { at: this.at })
      },
    })
    this.jet = new Spray(s, this.post)
    this.reset()
  }

  reset() {
    this.hiss = 0
    this.jet.reset()
    this.mechanism.reset()
    this.iron.pose(this.mechanism)
  }

  private turn() {
    if (this.post.state !== 'home') return
    this.mechanism.toggle()
    this.hiss = 0
    this.s.sound.play('roller', { at: this.at, k: .47 })
    this.s.sound.play('tick', { at: this.at, k: .616 })
  }

  hint(at: THREE.Vector3): string | undefined {
    if (this.post.state !== 'home' || this.at.distanceToSquared(at) > 2.33 ** 2) return
    return this.mechanism.open ? 'Smack to shut off the water' : 'Smack the sprinkler'
  }
  splash(at: THREE.Vector3, k: number): boolean {
    if (!this.jet.paving.wet(at)) return false
    this.s.particles.burst('drop', at, { n: 6, color: [0x98d4e8, 0xc8edff], spread: .096, life: .25, size: .014 + k * .012,
      speed: .51 + k, push: { x: 0, y: 1.09 * k, z: 0 } })
    return true
  }

  side(p: THREE.Vector3, yaw: number): number | undefined {
    const distance = this.at.distanceTo(p)
    if (distance < .01 || distance > 2.226 || this.post.state !== 'home') return
    const facing = (this.at.x - p.x) * Math.sin(yaw) - (this.at.z - p.z) * Math.cos(yaw)
    if (facing < .17 * distance) return
    const ease = THREE.MathUtils.smoothstep
    return 1.055 * ease(facing / distance, .17, .857) * (1 - ease(distance, .944, 2.226))
  }

  get splashedFace(): boolean { return this.s.time - this.jet.face < .181 }
  get spot(): THREE.Vector3 | null { return this.s.time - this.jet.soaked < .06 ? this.jet.spot : null }
  get soaked(): number { return this.jet.soaked }

  step(h: number) {
    const { s, mechanism: m, at } = this
    if (this.post.state !== 'home') m.open = false
    const clicked = m.step(h)
    if ((clicked || m.pressure > .16) && s.eye.distanceToSquared(at) < 26 ** 2) {
      if (clicked) s.sound.play('sprinkler', { at, k: .738, step: m.clicks })
      if ((this.hiss -= h) <= 0 && m.open) {
        s.sound.play('wash', { at, k: .434 * m.pressure })
        this.hiss = .342
      }
    }
    this.jet.step(m, h)
  }
  draw() {
    this.jet.draw()
    this.iron.pose(this.mechanism)
  }
}
