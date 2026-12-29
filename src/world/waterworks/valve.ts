import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Actor } from '../../life/actor.ts'
import type { Site } from '../context.ts'
import type { Rounds, Stop } from '../streets/rounds.ts'
import type { Hydrant } from './hydrant.ts'

const BLUE = 0x196e82, RIM = 0x2da0a5, IRON = 0x2e3040, RED = 0xde3829, GOLD = 0xffb841
const END = { rx: Math.PI / 2 }, EAST = Math.PI / 2, X = 102.12, Z = -112.44
const work: Stop = [X - 1.096, Z - .283, EAST, 'tighten']
const ease = THREE.MathUtils.smoothstep

/** This stopcock serves the test stand. The inspector must actually
 * reach it. If debris blocks the way, the main drains on its own. */
export class Valve {
  readonly at = new THREE.Vector3(X - .332, 1.048, Z)
  private readonly s: Site
  private readonly main: Hydrant
  private readonly root = new THREE.Group()
  private readonly wheel = prototype('works-wheel', b => {
    b.ring(.212, .032, 0, 0, 0, RED, LOOK.gloss, {}, 28)
      .cyl(.067, .067, .109, 0, 0, 0, RED, LOOK.gloss, 16, END)
      .cyl(.039, .039, .044, 0, 0, .064, GOLD, LOOK.metal, 6, END)
    for (let i = 0; i < 3; i++)
      b.cyl(.021, .021, .419, 0, 0, 0, RED, LOOK.gloss, 9, { rz: i * Math.PI / 3 })
    b.ball(.031, 0, .213, .016, GOLD, LOOK.metal)
  })
  private readonly needle = prototype('works-gauge', b => b.box(.015, .081, .017, 0, .026, 0, RED, LOOK.paint, .004))
  private inspector?: Actor
  private closing = false
  private last = 0

  constructor(s: Site, main: Hydrant) {
    this.s = s
    this.main = main
    this.root.userData.stir = 0
    this.root.add(prototype('works-valve', b => {
      b.cyl(.14, .167, 1.05, 0, .53, 0, BLUE, LOOK.gloss, 20)
        .cyl(.222, .222, .187, 0, 1.04, .089, BLUE, LOOK.gloss, 20, END)
        .cyl(.047, .067, .218, 0, 1.04, .217, GOLD, LOOK.metal, 12, END)
        .cyl(.032, .032, .387, 0, 1.217, .04, GOLD, LOOK.metal, 8)
        .cyl(.126, .126, .127, 0, 1.411, .072, IRON, LOOK.metal, 20, END)
        .cyl(.107, .107, .015, 0, 1.411, .14, 0xfff5d9, LOOK.matte, 20, END)
      for (const y of [.104, .733]) {
        b.cyl(.21, .21, .098, 0, y, 0, RIM, LOOK.gloss, 16)
        for (let j = 0; j < 8; j++) b.cyl(.016, .016, .064,
          .179 * Math.cos(j * TAU / 8), y + .043, .179 * Math.sin(j * TAU / 8), IRON, LOOK.metal, 6)
      }
      for (let i = -3; i <= 3; i++) b.box(.008, .022, .007, Math.sin(i * .631) * .086,
        1.411 + Math.cos(i * .631) * .086, .15, IRON, LOOK.matte, 0, { rz: -i * .631 })
    }), this.wheel, this.needle)
    this.wheel.position.set(0, 1.045, .331)
    this.needle.position.set(0, 1.411, .157)
    s.add({ name: 'Water valve', cover: 'street', nature: 'fixed', value: 360, at: [X, 0, Z],
      ry: -EAST, object: this.root, shapes: [{ kind: 'post', r: .193, h: 1.229, at: [0, .62, 0] },
        { kind: 'post', r: .242, h: .241, at: [0, 1.041, .237], axis: 'z' },
        { kind: 'post', r: .126, h: .156, at: [0, 1.41, .061], axis: 'z' }],
      onSmack: () => this.tap() })
    this.reset()
  }

  staff(crew: Rounds): void {
    const { jet } = this.main
    const called = () => jet.cut && jet.age >= .84 && jet.age < jet.until + .25
    this.inspector = crew.add(this.s, { name: 'Water inspector', speed: 1.84,
      dress: { hat: 'hard', coat: 0x20577e, garment: 'hivis', prop: 'wrench', build: 4 },
      stops: [[100.243, -111.13, -EAST, 'peer']], welcome: 'scratch',
      working: () => called() ? 'tighten' : !jet.live ? undefined : jet.age < 1.3 ? 'duck' : 'gawp',
      call: () => called() ? work : undefined })
  }

  private tap(): void {
    const { jet } = this.main
    if (!jet.live) return this.main.test()
    if (jet.shut()) this.s.sound.play('clink', { at: this.at })
  }

  hint(p: THREE.Vector3): string | undefined {
    if (this.at.distanceToSquared(p) > 1.84 ** 2) return
    const { jet } = this.main
    return !jet.live ? 'Smack the valve to open' : jet.flowing ? 'Smack the valve to shut' : 'Pressure dropping'
  }

  step(): void {
    const { jet } = this.main, t = jet.age
    if (jet.cut && jet.flowing && t > 3.47 && this.inspector?.up && this.inspector.act === 'tighten') {
      const p = this.inspector.at
      if (Math.hypot(p.x - work[0], p.z - work[1]) < .14) this.tap()
    }
    const k = jet.live ? ease(t, 0, .361) * (1 - ease(t, jet.until - .62, jet.until)) : 0
    if (k === this.last) return
    if (!this.last) {
      this.closing = false
      this.s.sound.play('creak', { at: this.at, k: .53 })
    }
    if (k < this.last && !this.closing) {
      this.s.sound.play('roller', { at: this.at, k: .417 })
      this.closing = true
    }
    this.last = k
    this.pose(k)
  }

  private pose(k: number): void {
    this.wheel.rotation.z = 5.271 * k
    this.needle.rotation.z = (k - .5) * 3.27
    this.root.userData.stir++
  }

  reset(): void {
    this.last = 0
    this.closing = false
    this.pose(0)
  }
}
