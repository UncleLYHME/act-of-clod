import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'
import { Button } from '../streets/button.ts'
import { MILL } from './smock.ts'

const IRON = 0x27333c, GILT = 0xe6a949, PINE = 0xdf9951, OAK = 0x8e472b, RED = 0x9f3028
const FLOUR = [0xfff9dc, 0xffefd4, 0xfffaee]
const { x, z } = MILL

function runner(): THREE.Mesh {
  const b = new Batch()
  // Millstone, iron strapping, and the tall spindle through its eye.
  b.cyl(.75, .75, .271, 0, 1.387, 0, 0x958076, LOOK.plaster, 36)
    .cyl(.761, .761, .088, 0, 1.39, 0, IRON, LOOK.metal, 36)
    .cyl(.179, .195, 2.8, 0, 2.917, 0, OAK, LOOK.wood, 8)
    .cyl(.749, .749, .173, 0, 3.371, 0, RED, LOOK.paint, 32)
    .cyl(.64, .64, .204, 0, 3.371, 0, OAK, LOOK.wood, 32)
  for (const y of [1.61, 2.792, 3.181, 3.581, 4.091]) b.cyl(.232, .242, .172, 0, y, 0, IRON, LOOK.metal, 12)
  for (let i = 0; i < 24; i++) {
    const ry = Math.PI * i / 12, c = Math.cos(ry), s = Math.sin(ry)
    b.box(.112, .14, .197, s * .773, 3.371, c * .773, i % 3 ? PINE : GILT, LOOK.wood, .012, { ry })
    if (i % 2) continue
    b.box(.047, .018, .441, s * .483, 1.526, c * .483, 0x625550, LOOK.matte, 0, { ry })
      .ball(.037, s * .758, 1.39, c * .758, GILT, LOOK.metal)
  }
  return b.mesh()
}

function table(g: THREE.Group): void {
  const b = new Batch()
  b.cyl(.874, .902, .188, 0, .094, 0, IRON, LOOK.metal, 32)
    .cyl(.716, .794, .772, 0, .526, 0, OAK, LOOK.wood, 14)
    .cyl(.803, .793, .119, 0, .817, 0, IRON, LOOK.metal, 26)
    .cyl(.858, .853, .122, 0, .924, 0, PINE, LOOK.wood, 28)
    .cyl(.78, .78, .259, 0, 1.114, 0, 0xb9a498, LOOK.plaster, 36)
    .cyl(.812, .814, .102, 0, 1.104, 0, IRON, LOOK.metal, 36)
  for (let i = 0; i < 8; i++) {
    const ry = i * Math.PI / 4, sx = Math.sin(ry), cz = Math.cos(ry)
    b.box(.119, .813, .096, .741 * sx, .493, .741 * cz, RED, LOOK.paint, .012, { ry })
      .ball(.047, .814 * sx, 1.1, .814 * cz, GILT, LOOK.metal)
  }
  // Square feed hopper and a narrow brass throat above the stones.
  b.cyl(.977, .28, .604, 0, 2.259, 0, PINE, LOOK.wood, 4, { ry: Math.PI / 4 })
    .cyl(.325, .281, .206, 0, 1.87, 0, GILT, LOOK.metal, 12)
    .cyl(.873, .873, .031, 0, 2.571, 0, 0xe4a138, LOOK.straw, 4, { ry: Math.PI / 4 })
  for (let i = 0; i < 4; i++) {
    const ry = i * Math.PI / 2
    b.at(0, 0, 0, ry, () => {
      b.box(1.54, .143, .089, 0, 2.586, .711, OAK, LOOK.wood, .011)
        .box(1.49, .062, .056, 0, 2.657, .729, GILT, LOOK.metal, .009)
        .box(.098, 1.606, .107, -.561, 1.743, .559, IRON, LOOK.metal, .008)
        .box(.167, .119, .177, -.56, 2.596, .56, IRON, LOOK.metal, .009)
    })
    const label = sign([i === 0 ? 'STONEGROUND' : 'MILL  ·  NORTH SIDE'], .934, .184,
      { bg: '#6f2423', ink: '#fff4bd', border: '#ffbe61', backlit: true, res: 340 })
    label.position.set(.559 * Math.sin(ry), 2.359, .559 * Math.cos(ry))
    label.rotation.set(.682, ry, 0, 'YXZ')
    g.add(label)
  }
  // The meal exits through a short wooden spout and into an open bag.
  b.box(.329, .074, .72, .68, 1.046, .681, OAK, LOOK.wood, .006, { rx: .403 })
  for (const e of [-1, 1]) b.box(.047, .135, .716, .68 + e * .15, 1.109, .705, PINE, LOOK.wood, .008, { rx: .403 })
  b.spin([[0, .027], [.213, .027], [.267, .134], [.266, .331], [.224, .481], [.247, .612],
    [.276, .636], [.276, .679], [.22, .688], [.209, .591], [.173, .44], [0, .436]],
  .68, 0, 1.083, 0xe8ce9c, LOOK.matte, 21)
    .spin([[.239, .531], [.251, .615]], .68, 0, 1.083, RED, LOOK.matte, 21)
  g.add(b.mesh())
}

/** Opening the grain gate loads the sails. The runner turns several
 * times for each revolution of the windshaft, then coasts to rest. */
export class Grist {
  readonly control: Button
  private readonly wheel = runner()
  private readonly heap = new Batch().ball(.213, .68, 0, 1.083, FLOUR[0]!, LOOK.matte, { s: [1, .55, 1] }).mesh()
  private readonly tree = new THREE.Group()
  private readonly lip = new THREE.Vector3(x - .68, .891, z - 1.039)
  private readonly site: Site
  private beat = 0
  private time = 10
  load = 0
  constructor(s: Site) {
    this.site = s
    table(this.tree)
    this.tree.add(this.wheel, this.heap)
    this.tree.userData.stir = 0
    s.add({ name: 'Millstones', nature: 'fixed', cover: 'contents', at: [x, 0, z], ry: Math.PI,
      shapes: [{ kind: 'post', r: .832, h: 1.54, at: [0, .77, 0] },
        { kind: 'post', r: .222, h: 2.8, at: [0, 2.937, 0] },
        { kind: 'box', half: [.71, .377, .71], at: [0, 2.29, 0] },
        { kind: 'post', r: .846, h: .204, at: [0, 3.376, 0] },
        { kind: 'post', r: .279, h: .682, at: [.68, .341, 1.083] },
        { kind: 'box', half: [.169, .098, .374], at: [.68, 1.082, .703], rx: .403 }],
      value: 420, object: this.tree })
    this.control = new Button(s, 'MILL', x, z - .901, Math.PI, () => this.start())
  }

  private start(): void {
    if (this.time < 3.6) return
    const s = this.site
    this.time = this.beat = 0
    s.sound.play('creak', { at: this.lip, k: .76 })
    s.later(.47, () => s.sound.play('rumble', { at: this.lip, k: .28 }))
    s.later(2.6, () => {
      s.particles.burst('puff', this.lip, { n: 26, speed: 1.33, size: .247, life: .89, color: FLOUR, push: { x: 0, y: 1.57, z: -.57 } })
      s.sound.play('chaff', { at: this.lip })
      if (!s.events.marked('grist')) {
        s.events.mark('grist')
        s.events.reward('Self-raising flour', 850)
      }
    })
    s.later(3.01, () => s.sound.play('ding', { at: this.lip, k: .72 }))
  }

  step(h: number, speed: number): void {
    this.control.step(h)
    if (this.time >= 3.6) return
    this.time += h
    this.load = clamp(Math.min(this.time / .48, (3.58 - this.time) / .954))
    this.wheel.rotation.y += h * this.load * speed * 12.5
    this.heap.position.y = .454 + .197 * clamp((this.time - .67) / 1.88) * clamp((3.58 - this.time) / .56)
    if (this.time > .57 && this.time < 2.58 && (this.beat -= h) <= 0) {
      this.beat += .118
      this.site.particles.burst('crumb', this.lip, { n: 7, speed: .237, size: .037, life: .216, color: FLOUR, push: { x: 0, y: -.4, z: -.32 } })
      this.site.sound.play('chaff', { at: this.lip, k: .19 })
    }
    this.tree.userData.stir++
  }

  hint(p: THREE.Vector3): string {
    if (this.time < 3.6) return this.time < 2.6 ? 'Grinding wheat…' : 'Flour ready'
    if (this.control.distance(p) < 1.61) return 'Smack MILL to grind the wheat'
    return 'The Daily Grind · Red button on the harbour side'
  }

  reset(): void {
    this.load = this.wheel.rotation.y = 0
    this.heap.position.y = .454
    this.time = 10
    this.tree.userData.stir++
  }
}
