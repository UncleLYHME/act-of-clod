import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { letter } from '../plates.ts'
import { GOLD, NAVY, PAPER, POST, wing } from './van.ts'

const HINGE = 1.296, INK = 0x3a2330, GREEN = 0x177553, RED = 0x86222c
const across = { rz: Math.PI / 2 }
const TURN = .611
const paper = [0xfff3ce, 0xcadcf3, 0xffebbe]

function ironwork(b: Batch): void {
  b.spin([[.435, .008], [.433, .134], [.402, .181], [.393, .303], [.37, .326],
    [.37, 1.371], [.438, 1.393], [.444, 1.527], [.318, 1.592], [.133, 1.631], [0, 1.631]],
    0, 0, 0, POST, LOOK.gloss, 24)
  b.cyl(.38, .446, .202, 0, .109, 0, NAVY, LOOK.paint, 24)
    .cyl(.455, .457, .052, 0, .046, 0, NAVY, LOOK.metal, 24)
    .cyl(.385, .402, .066, 0, .207, 0, NAVY, LOOK.metal, 24)
  for (const y of [1.394, 1.505]) b.ring(.439, .021, 0, y, 0, RED, LOOK.paint, { rx: Math.PI / 2 }, 24)
  b.box(.563, .243, .161, 0, 1.202, .328, RED, LOOK.paint, .029)
    .box(.495, .155, .087, 0, 1.203, .386, INK, LOOK.rubber, .018)
    .cyl(.028, .028, .584, 0, HINGE, .437, GOLD, LOOK.metal, 10, across)
    .box(.316, .408, .052, 0, .823, .366, RED, LOOK.paint, .022)
    .box(.273, .357, .023, 0, .827, .395, PAPER, LOOK.matte, .008)
    .box(.223, .061, .009, 0, .949, .407, POST, LOOK.paint, 0)
  for (let j = 0; j < 5; j++) b.box(j % 4 ? .192 : .138, .016, .012, 0, .878 - j * .043, .408, NAVY, LOOK.paint, 0)
  b.ball(.028, .188, .571, .328, GOLD, LOOK.metal)
    .ring(.061, .014, 0, .473, .369, GOLD, LOOK.metal)
  for (const e of [-1, 1]) {
    b.at(0, 1.15, 0, e * Math.PI / 2, () => wing(b, .06, 0, .384, .674))
    b.at(0, 0, 0, TURN, () => b.cyl(.027, .027, .36, e * .297, 1.695, 0, NAVY, LOOK.metal, 8)
      .cyl(.043, .043, .116, e * .296, 1.853, 0, GOLD, LOOK.metal, 10, across))
  }
}

/** The number flips over on collection. The same flap opens for a
 * knock at the slot and for mail fired towards the van. */
export class Pillar {
  readonly at: THREE.Vector3
  readonly slot: THREE.Vector3
  readonly aim: THREE.Vector3
  readonly name: string
  private readonly root = new THREE.Group()
  private readonly flap: THREE.Mesh
  private readonly plate = new THREE.Group()
  private readonly number: THREE.Mesh
  private readonly tick: THREE.Mesh
  private readonly s: Site
  readonly out: THREE.Vector3
  private age = 1
  private flip = 0
  private empty = false

  constructor(s: Site, number: number, name: string, x: number, z: number, yaw: number, pullIn: number) {
    this.s = s
    this.name = name
    this.out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    this.at = new THREE.Vector3(x, .88, z)
    this.slot = this.at.clone().addScaledVector(this.out, .526).setY(1.197)
    this.aim = this.at.clone().addScaledVector(this.out, pullIn)
    const root = this.root
    root.userData.stir = 0
    this.flap = prototype('post-flap', b => {
      b.box(.482, .154, .023, 0, -.093, 0, GOLD, LOOK.metal, .007)
      for (const [i, ch] of Array.from('POST').entries()) b.put(letter(ch), INK, LOOK.matte,
        (i - 1.5) * .081, -.09, .017, { s: .0077 })
    })
    this.flap.position.set(0, HINGE, .449)
    const sign = (done: boolean) => {
      const b = new Batch()
      b.box(.518, .439, .067, 0, 0, 0, NAVY, LOOK.metal, .034)
      for (const a of [0, Math.PI]) b.at(0, 0, 0, a, () => {
        b.box(.477, .396, .034, 0, 0, .032, done ? GREEN : GOLD, done ? LOOK.glow : LOOK.lamp, .014)
        if (done) {
          b.box(.153, .057, .016, -.09, -.055, .053, PAPER, LOOK.lamp, .008, { rz: -.786 })
            .box(.288, .057, .016, .049, .003, .053, PAPER, LOOK.lamp, .008, { rz: .877 })
        } else if (number < 10) b.put(letter(String(number)), INK, LOOK.matte, 0, 0, .056, { s: .023 })
        else Array.from(String(number)).forEach((digit, i) =>
          b.put(letter(digit), INK, LOOK.matte, (i - .5) * .209, 0, .056, { s: [.019, .023, .023] }))
      })
      return b.mesh()
    }
    this.number = sign(false)
    this.tick = sign(true)
    this.tick.rotation.x = Math.PI
    this.plate.add(this.number, this.tick)
    this.plate.position.y = 1.853
    // Flip around the shaft between the two angled stanchions.
    this.plate.rotation.set(0, TURN, 0, 'YXZ')
    root.add(prototype('collection-pillar', ironwork), this.flap, this.plate)
    const knock = () => this.open(false)
    s.add({ name: 'Air Mail · ' + name, nature: 'fixed', value: 365, cover: 'street',
      at: [x, 0, z], ry: yaw, object: root, footprint: [1.25, 1.25],
      shapes: [{ kind: 'post', r: .418, h: 1.58, at: [0, .79, 0] },
        { kind: 'box', half: [.324, .231, .074], at: [0, 1.847, 0], ry: TURN }],
      onSmack: knock, onStrike: (_, hit) => { if (hit.speed > 2.6) knock(); return 0 } })
  }

  open(collecting: boolean): void {
    if (this.age < .36 && !collecting) return
    this.age = 0
    const s = this.s, at = this.slot
    s.sound.play('latch', { at, k: .84 })
    if (collecting) return
    const push = this.out.clone().multiplyScalar(2.03).setY(1.65)
    s.particles.burst('paper', at, { n: this.empty ? 2 : 10, life: 2.4, speed: 1.41, color: paper, size: .143, push })
    s.sound.play('paper', { at, k: .68 })
  }

  collected(): void { this.empty = true }

  step(h: number): void {
    if (this.age >= 1 && (!this.empty || this.flip >= 1)) return
    this.root.userData.stir++
    if (this.age < 1) {
      this.age = clamp(this.age + h)
      const u = this.age, slip = Math.max(0, u - .406)
      this.flap.rotation.x = u === 1 ? 0 : -1.45 * Math.min(1, u * 11) * Math.abs(Math.cos(slip * 17)) * Math.exp(-slip * 9)
    }
    if (!this.empty || this.flip >= 1) return
    this.flip = clamp(this.flip + h * 2.71)
    this.plate.rotation.x = Math.PI * (1 - (1 - this.flip) ** 3 * Math.cos(4.15 * this.flip))
    this.tick.visible = this.plate.rotation.x > Math.PI / 2
    this.number.visible = !this.tick.visible
  }

  reset(): void {
    this.root.userData.stir++
    this.age = 1
    this.empty = false
    this.tick.visible = false
    this.number.visible = true
    this.flip = this.flap.rotation.x = this.plate.rotation.x = 0
  }
}
