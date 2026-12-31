import { Vector3 } from 'three'
import { TAU } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { GARDEN } from './avenues.ts'
import { fit } from './fittings.ts'
import { Jets } from './jets.ts'
import { Machine } from './machine.ts'
import { disc, outside } from './outside.ts'
import { rosette } from './rosette.ts'
import { daisyShower, frogArch } from './splashpad.ts'

export const PAD = { x: 949, z: -17 }
const { sin, cos, PI } = Math
const foam = [0x8cd7e4, 0xc9f7ff, 0xf0ffff]

export function splash(s: Site, p: Vector3, k: number, level: number) {
  s.particles.burst('drop', { x: p.x, y: level, z: p.z }, { n: Math.ceil(7 * k), speed: 1.35 * k,
    size: .033, life: .43, color: foam, spread: .16, push: { x: 0, y: 1.1 * k, z: 0 } })
  return true
}

function valve(s: Site, name: string, x: number, z: number, jets: { visible: boolean }) {
  const post = fit(s, outside, x, z, 0, { name, size: [.44, 1.11, .44], mass: 102,
    shapes: [{ kind: 'post', r: .209, h: 1.12 }],
    model: b => {
      b.cyl(.137, .17, 1.01, 0, .51, 0, 0x157d7a, LOOK.gloss, 10)
        .cyl(.209, .209, .21, 0, 1, 0, 0xe1b75b, LOOK.metal, 10)
        .cyl(.14, .14, .08, 0, .998, .198, 0x1e3a4b, LOOK.metal, 12, { rx: PI / 2 })
        .cyl(.25, .25, .09, 0, .045, 0, 0x254254, LOOK.metal, 10)
    } })
  const m = new Machine(s, post, name, 'Turn off', [0, 1, .32])
  m.watch = name === 'Rose fountain' ? new Vector3(GARDEN.x, 2.3, GARDEN.z) : new Vector3(PAD.x - .55, 1.81, PAD.z - .96)
  const wheel = m.part('tap wheel', b => {
    b.ring(.201, .036, 0, 0, 0, 0xe94b36, LOOK.gloss, {}, 17)
    b.cyl(.056, .056, .137, 0, 0, 0, 0xffca51, LOOK.metal, 9, { rx: PI / 2 })
    for (const r of [0, PI / 3, -PI / 3]) b.box(.384, .03, .038, 0, 0, 0, 0xe94b36, LOOK.enamel, 0, { rz: r })
    b.ball(.048, .201, 0, .05, 0xfff19f, LOOK.gloss)
  }, 0, 1, .29)
  m.resetWith(() => { jets.visible = true; wheel.pose(0, 1, .29).show() })
  m.onPowerLoss = () => { jets.visible = false }
  m.use = () => {
    const opening = !jets.visible
    m.play('creak')
    m.run(t => {
      const k = Math.min(1, t / .46)
      wheel.pose(0, 1, .29, 0, 0, (opening ? 1 - k : k) * 2.63)
      if (k >= .53 && jets.visible !== opening) {
        jets.visible = opening
        m.play(opening ? 'splash' : 'trickle')
      }
      if (k === 1) m.stop(opening ? 'Turn off' : 'Turn on')
    })
  }
  return { post, jets }
}

function fountain(s: Site) {
  const { x, z } = GARDEN, b = new Batch(), jets = new Jets()
  const shapes = rosette(b)
  s.add({ name: 'The Gilded Rose', cover: 'street', value: 1850, nature: 'fixed', at: [x, 0, z], shapes, object: b.mesh() })
  for (let i = 0; i < 8; i++) {
    const a = TAU * (i + .5) / 8
    jets.pour([3.4 * sin(a), .8, 3.4 * cos(a)], [2.07 * sin(a), .52, 2.07 * cos(a)], 2.94, .041, .07, 82)
  }
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6
    jets.pour([2.38 * sin(a), 3.01, 2.38 * cos(a)], [3.15 * sin(a), .52, 3.15 * cos(a)], -.29, .059, .11, 138)
  }
  return valve(s, 'Rose fountain', x, z + 4.75, jets.build(s, x, z))
}

function splashPad(s: Site) {
  const { x, z } = PAD, jets = new Jets()
  for (const [r, h, c] of [[11, .001, 0xffdfad], [10.6, .005, 0xf29954], [10.3, .009, 0x55b2bb], [7, .012, 0x7acdc9]] as const)
    disc(s, x, z, r, r, c, h)
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6
    disc(s, x + 8.64 * sin(a), z + 8.64 * cos(a), .44, .44, i % 2 ? 0xfedf7e : 0xfff0cf, .017)
  }
  const shapes: Shape[] = [
    { kind: 'box', half: [.69, .43, .384], at: [0, 3.11, .021] },
    { kind: 'box', half: [1.08, .175, .119], at: [0, 2.596, 0] },
  ]
  for (const e of [-1, 1]) {
    shapes.push({ kind: 'post', r: .145, h: 1.36, at: [e * 1.84, .68, 0] })
    for (const a of [PI / 8, PI / 4]) {
      // Chords follow the hoop above the two legs, with headroom at the centre.
      shapes.push({ kind: 'box', half: [.12, .39, .139],
        at: [e * 1.82 * cos(a), .904 + 1.82 * sin(a), 0], ry: PI / 2, rx: -e * a })
    }
    const corner = x + e * 5.1
    s.goods.of('daisy shower', b => daisyShower(b, false), [corner, .014, z + 2.6], e < 0 ? 0 : PI, b => daisyShower(b, true))
    s.add({ name: 'Daisy shower', nature: 'fixed', cover: 'street', value: 275, at: [corner, 0, z + 2.6],
      shapes: [{ kind: 'post', r: .146, h: 1.79, at: [-e * .038, .89, 0] },
        { kind: 'post', r: .139, h: .926, at: [-e * .32, 2.18, 0] },
        { kind: 'post', r: .655, h: .26, at: [-e * .83, 2.82, 0] }] })
    jets.pour([e * 4.27, 2.684, 2.6], [e * 4.23, .015, 2.6], -.55, .035, .998, 366)
  }
  s.goods.of('frog arch', b => frogArch(b, false), [x, .014, z], 0, b => frogArch(b, true))
  s.add({ name: 'Frog arch', nature: 'fixed', cover: 'street', value: 510, at: [x, 0, z], shapes })
  for (const dx of [-1, 0, 1]) {
    const y = .749 + Math.sqrt(1.86 ** 2 - dx * dx)
    jets.pour([dx, y, 0], [dx * .91, .015, 0], -.5, .04, .52, 180)
  }
  return valve(s, 'Splash pad', x + 2.49, z + .1, jets.build(s, x, z))
}

export class Waterworks {
  private readonly s: Site
  readonly rose: ReturnType<typeof valve>
  readonly frog: ReturnType<typeof valve>
  constructor(s: Site) {
    this.s = s
    this.rose = fountain(s)
    this.frog = splashPad(s)
  }
  step() {
    if (this.rose.post.displaced) this.rose.jets.visible = false
    if (this.frog.post.displaced) this.frog.jets.visible = false
  }
  wade(p: Vector3, k: number) {
    if (p.y <= .59 && Math.hypot(p.x - GARDEN.x, p.z - GARDEN.z) < 3.81) return splash(this.s, p, k, .535)
    return false
  }
  spray(p: Vector3, k: number) {
    if (p.y > .2 || !this.frog.jets.visible) return false
    const dx = Math.abs(p.x - PAD.x), dz = p.z - PAD.z
    return (dx < 1.45 && Math.abs(dz) < .71 || Math.hypot(dx - 4.23, dz - 2.6) < 1.12) &&
      splash(this.s, p, k, .08)
  }
}
