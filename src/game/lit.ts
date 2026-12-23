import * as THREE from 'three'
import type { Sound } from '../audio/sound.ts'
import type { Particles } from '../gfx/particles.ts'
import type { Thing } from '../physics/thing.ts'

const AT = new THREE.Vector3()

/** Things a blast has set light to. They fizz and hop before they go, one after the other, so that anybody can see what set off what. */
export class Lit {
  private readonly particles: Particles
  private readonly sound: Sound
  private list: { t: Thing; wait: number }[] = []
  private rest = 0

  constructor(particles: Particles, sound: Sound) {
    this.particles = particles
    this.sound = sound
  }
  get burning(): boolean {
    return this.list.length > 0
  }
  /** `far`: metres from the bang. The nearest goes first. */
  add(t: Thing, far: number): void {
    if (this.list.some((l) => l.t === t)) return
    this.list.push({ t, wait: 0.7 + far * 0.09 + this.list.length * 0.3 })
    this.sound.play('fizz', { at: AT.copy(t.body.translation() as THREE.Vector3) })
  }
  update(dt: number, go: (t: Thing) => void): void {
    this.rest -= dt
    const spark = this.rest <= 0
    if (spark) this.rest = 0.07
    for (const l of this.list) {
      l.wait -= dt
      if (l.t.state === 'gone') continue
      if (spark) this.particles.burst('star', AT.copy(l.t.body.translation() as THREE.Vector3).setY(AT.y + 0.5), { n: 4, speed: 4, size: 0.13, life: 0.45, color: [0xffe9b0, 0xf2a03a], push: { x: 0, y: 3, z: 0 } })
      if (l.wait <= 0) go(l.t)
    }
    this.list = this.list.filter((l) => l.wait > 0 && l.t.state !== 'gone')
  }
}
