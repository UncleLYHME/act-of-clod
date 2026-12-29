import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { Batch, fine } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import { plunger } from '../plunger.ts'

const SEA = 0x16736a, COPPER = 0xd6864b, BRASS = 0xf6c066, INK = 0x193648
const across = { rz: -Math.PI / 2 }, upright = { rx: Math.PI / 2 }
const X = -.792, HEIGHT = 1.226

/** The ferry always runs broadside to X. The valve and the pressure
 * gauge are on the inboard face, reachable from either landing. */
export class Helm {
  readonly cap = plunger('HORN')
  private readonly gauge = new THREE.Group()
  pressed = -10

  mount(g: THREE.Group, b: Batch, shapes: Shape[]): void {
    b.box(.54, 1.12, .827, -1.236, .56, 0, SEA, LOOK.paint, .032)
      .box(.61, .565, .922, -1.224, 1.214, 0, INK, LOOK.gloss, .044)
      .box(.64, .077, .95, -1.212, 1.489, 0, 0xb67945, LOOK.wood, .022)
      .box(.618, .046, .929, -1.22, .935, 0, BRASS, LOOK.metal, .013)
    shapes.push({ kind: 'box', at: [-1.221, .76, 0], half: [.311, .76, .461] })
    // A brass footrest stops shins short of the case. Both hands
    // have space to work even after walking right up to the console.
    for (const end of [-1, 1]) {
      b.box(.347, .415, .059, -.856, .232, end * .334, SEA, LOOK.gloss, .023)
      b.cyl(.071, .071, .056, -.684, .442, end * .338, COPPER, LOOK.metal, 16, upright)
      b.cyl(.021, .021, .773, -.931, .863, end * .256, COPPER, LOOK.metal, 12)
    }
    b.cyl(.046, .046, .691, -.684, .442, 0, BRASS, LOOK.metal, 16, upright)
      .box(.334, .026, .625, -.834, .382, 0, 0x995531, LOOK.wood, .009)
    shapes.push({ kind: 'box', at: [-.819, .254, 0], half: [.179, .254, .366] })
    fine(() => b.cyl(.212, .221, .071, -.906, HEIGHT, 0, BRASS, LOOK.metal, 36, across)
      .cyl(.17, .17, .079, -.874, HEIGHT, 0, 0x621629, LOOK.rubber, 36, across))
    this.cap.rotation.y = Math.PI / 2
    this.cap.position.set(X, HEIGHT, 0)
    shapes.push({ kind: 'post', axis: 'x', r: .15, h: .15, at: [X - .027, HEIGHT, 0] })

    // The needle drops with a blast and climbs as the tank refills.
    b.cyl(.101, .105, .043, -.904, 1.235, .328, COPPER, LOOK.metal, 22, across)
      .cyl(.087, .087, .016, -.881, 1.235, .328, 0xffedcb, LOOK.glow, 22, across)
    for (let i = -3; i <= 3; i++) {
      const a = i * .61
      b.box(.006, .018, .009, -.871, 1.235 + .069 * Math.cos(a), .328 + .069 * Math.sin(a),
        i === -3 ? 0xbd2533 : INK, LOOK.paint, 0, { rx: a })
    }
    this.gauge.add(new Batch().box(.008, .076, .012, 0, .021, 0, 0xa31825, LOOK.paint, .003)
      .cyl(.015, .015, .013, 0, 0, 0, INK, LOOK.gloss, 10, across).mesh())
    this.gauge.position.set(-.864, 1.235, .328)
    g.add(this.gauge, this.cap)
    g.userData.stir = 0
  }

  onButton(t: Thing, at: THREE.Vector3): boolean {
    const p = t.body.translation()
    return t.state === 'home' && at.x > -.896 && at.x < -.73 &&
      Math.hypot(at.y - p.y - HEIGHT, at.z - p.z) < .159
  }

  panel(t: Thing, time: number, horn: number, h: number): void {
    const dt = time - this.pressed, age = time - Math.max(horn, this.pressed)
    const x = X - .065 * clamp(Math.min(dt / .054, 1 - (dt - .054) / .16))
    const before = this.gauge.rotation.x
    const angle = !h ? 1.28 : age < .121 ? Math.max(-.92, before - h * 20) : Math.min(1.28, before + h * 1.52)
    if (this.cap.position.x === x && this.gauge.rotation.x === angle) return
    this.cap.position.x = x
    this.gauge.rotation.x = angle
    t.spec.object!.userData.stir++
  }
}
