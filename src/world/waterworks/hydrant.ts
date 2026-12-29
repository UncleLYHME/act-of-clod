import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Spray } from './spray.ts'

const RED = 0xc73324, RIM = 0x951f23, BRASS = 0xffb537, IRON = 0x352e38
const axis = { rx: Math.PI / 2 }, MID = .632
const WATER = [0xe7fcf9, 0xa9edf8, 0x69c9ee]
const ease = THREE.MathUtils.smoothstep

function studs(b: Batch, y: number, width: number, r: number): void {
  for (let j = 0; j < 8; j++) {
    const a = j * TAU / 8 + .19
    b.cyl(r, r, .036, Math.sin(a) * width, y, Math.cos(a) * width, IRON, LOOK.metal, 6)
  }
}

function casting(b: Batch): void {
  b.spin([[.165, -.54], [.224, -.519], [.225, -.473], [.169, -.451], [.157, -.271],
    [.134, -.249], [.134, .218], [.183, .251], [.199, .267], [.199, .301], [0, .301]],
    0, 0, 0, RED, LOOK.gloss, 24)
  b.ring(.222, .012, 0, -.507, 0, RIM, LOOK.paint, axis, 24)
    .ring(.15, .017, 0, -.267, 0, RED, LOOK.gloss, axis, 20)
    .cyl(.134, .149, .057, 0, .325, 0, IRON, LOOK.rubber, 20)
    .cyl(.049, .049, .282, 0, .411, 0, BRASS, LOOK.metal, 12)
  studs(b, -.453, .196, .021)
  studs(b, .308, .176, .016)
  for (const side of [1, -1, 0]) b.at(0, side ? .083 : -.036, 0, side * Math.PI / 2, () => {
    const r = side ? .092 : .127
    b.cyl(r, r * 1.1, .156, 0, 0, .159, RED, LOOK.gloss, 16, axis)
      .ring(r, .016, 0, 0, .2, IRON, LOOK.metal, {}, 16)
      .cyl(r * .81, r * 1.12, .053, 0, 0, .245, RIM, LOOK.paint, 16, axis)
      .cyl(r * .62, r * .81, .022, 0, 0, .282, RED, LOOK.gloss, 16, axis)
      .cyl(.035, .035, .041, 0, 0, .299, BRASS, LOOK.metal, 5, axis)
  })
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    b.ring(.024, .006, -.057 - .171 * t, -.117 + .173 * t - .157 * Math.sin(t * Math.PI),
      .25 - .17 * t, BRASS, LOOK.metal, { ry: i % 2 ? 1.1 : -.33 }, 8)
  }
}

function bonnet(b: Batch): void {
  b.spin([[0, 0], [.204, 0], [.202, .034], [.16, .047], [.139, .124], [.101, .173],
    [.05, .191], [.049, .224], [0, .224]], 0, 0, 0, RED, LOOK.gloss, 24)
    .ring(.134, .016, 0, .122, 0, RED, LOOK.gloss, axis, 20)
    .cyl(.078, .078, .044, 0, .213, 0, RIM, LOOK.paint, 16)
    .cyl(.038, .038, .052, 0, .255, 0, BRASS, LOOK.metal, 5)
  for (let i = 0; i < 5; i++)
    b.at(0, 0, 0, TAU * i / 5, () => b.cyl(.011, .019, .119, 0, .099, .139, RED, LOOK.gloss, 7, { rx: -.36 }))
}

/** The relief valve can be tried again, but the socket left by a car
 * impact stays empty until the town is rebuilt. */
export class Hydrant {
  readonly post: Thing
  readonly jet: Spray
  private readonly s: Site
  private readonly root = new THREE.Group()
  private readonly cap = prototype('hydrant-cap', bonnet)
  private hiss = 0

  constructor(s: Site, x: number, z: number, yaw: number) {
    this.s = s
    this.jet = new Spray(x, z, s.breeze)
    s.scene.add(this.jet.root)
    s.scenery.at(x, 0, z, yaw, () => {
      const b = s.scenery
      b.cyl(.268, .319, .064, 0, .053, 0, IRON, LOOK.metal, 24)
        .cyl(.161, .166, .036, 0, .087, 0, 0x171e28, LOOK.rubber, 24)
        .ring(.151, .021, 0, .099, 0, RIM, LOOK.paint, axis)
      studs(b, .09, .246, .019)
    })
    this.root.userData.stir = 0
    this.root.add(prototype('hydrant', casting), this.cap)
    this.post = s.add({ name: 'Fire hydrant', nature: 'bolted', cover: 'street', value: 425,
      object: this.root, at: [x, MID, z], ry: yaw, grip: 134, mass: 34, bounce: .21, footprint: [.76, .76],
      shapes: [{ kind: 'post', r: .179, h: 1.123, at: [0, .028, 0] },
        { kind: 'post', r: .103, h: .61, at: [0, .088, 0], axis: 'x' },
        { kind: 'post', r: .124, h: .212, at: [0, -.038, .201], axis: 'z' }],
      onSmack: (me, hit) => {
        s.sound.play('clink', { at: hit.at })
        if (me.state === 'home') this.test()
      },
      debris: { bit: 'crumb', color: [RED, RIM, IRON], n: 7 },
    })
    this.reset()
  }

  test(): void {
    if (!this.jet.live) this.open(this.post.state !== 'home')
  }

  private open(broken: boolean): void {
    const s = this.s, at = this.post.home.p
    this.jet.start(broken)
    this.hiss = broken ? .57 : .16
    s.sound.play(broken ? 'geyser' : 'splash', { at, k: broken ? .96 : .71 })
    s.particles.burst('drop', at.clone().setY(broken ? .191 : 1.03),
      { n: 18, speed: 2.36, size: .047, color: WATER, life: 1.19, push: { x: 0, y: broken ? 6.7 : 2.94, z: 0 } })
  }

  private turn(lift: number): void {
    this.cap.position.y = .357 + lift * .114
    this.cap.rotation.y = 2.751 * lift
    this.root.userData.stir++
  }

  step(h: number): void {
    // A car, flying scenery or blast may have freed the whole casting
    // even if an earlier hit already spent the first knock.
    const { post, s, jet } = this
    if (post.state !== 'home' && !jet.cut) {
      s.sound.play('crack', { at: post.home.p, k: .76 })
      this.turn(0)
      this.open(true)
    }
    if (!jet.root.visible) return
    const move = !jet.cut && jet.age <= jet.until
    jet.step(h)
    if (move) this.turn(ease(jet.age, 0, .157) * (1 - ease(jet.age, jet.until - .37, jet.until)))
    if (!jet.live) return
    if ((this.hiss -= h) < 0 && jet.age < jet.until - .235) {
      this.hiss = .413
      s.sound.play('wash', { at: post.home.p, k: jet.cut ? .62 : .39 })
    }
  }

  reset(): void {
    this.jet.reset()
    this.turn(0)
    this.hiss = 0
  }
}
