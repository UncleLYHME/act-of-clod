import { Vector3 } from 'three'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'

/** A yellow shutter at each landing. The two metres above it are
 * reserved for its travel. Never push a person out over the tracks. */
export class Gate {
  private readonly rail: Thing
  private readonly s: Site
  private readonly id: number
  private readonly bar = new Vector3()
  private gap = -1

  constructor(s: Site, x: number, y: number, z: number, turn: number) {
    this.s = s
    const at = [x, y, z] as const
    this.id = s.goods.of('station-shutter', b => {
      for (const h of [.17, .48, .78, 1.07])
        b.box(2.15, .083, .077, 0, h, 0, 0xffbe32, LOOK.enamel, .013)
      for (const e of [-1, 1]) {
        b.box(.074, 1.08, .081, e * 1.023, .588, 0, 0x314748, LOOK.metal, .013)
        for (let i = 0; i < 4; i++)
          b.box(.156, .091, .082, e * (.11 + i * .27), 1.07, 0, 0x353b3e, LOOK.metal, .007)
      }
    }, at, turn)
    this.rail = s.add({ name: 'Safety gate', nature: 'fixed', at, ry: turn, value: 0, cover: 'street',
      // The kit is baked after construction. Put already-open gates
      // back at the raised position on the very first reset, too.
      onReset: () => { const k = this.gap; this.gap = -1; this.open(Math.max(0, k)) },
      shapes: [{ kind: 'box', half: [1.075, .56, .044], at: [0, .56, 0] }] })
  }

  open(k: number) {
    if (this.gap === k) return
    this.gap = k
    const lift = k * k * (3 - 2 * k) * 2.22
    this.rail.colliders[0]!.setTranslationWrtParent(this.bar.set(0, .56 + lift, 0))
    this.bar.copy(this.rail.home.p).y += lift
    this.s.goods.place(this.id, this.bar, this.rail.home.q)
  }
}
