import { makeRng } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'

const WOOD = 0xa56742, GILT = 0xf9b54b, RED = 0xa53d2e, CREAM = 0xffe8ac

/** Half bushels of cabbages and squash on the ground beside the
 * fruit, in split willow bound with a pair of green hoops. */
export function bushel(s: Site, x: number, z: number, cabbage: boolean): void {
  const food = cabbage ? [0x4f8535, 0xacc644, 0x87b54a] as const : [0xd96c13, 0xf58713, 0xf8b423] as const
  const b = prototype('bushel-' + cabbage, b => {
    b.cyl(.379, .319, .411, 0, -.064, 0, WOOD, LOOK.wood, 16)
    for (let i = 0; i < 18; i++) {
      const a = Math.PI * i / 9
      b.at(0, 0, 0, a, () => {
        b.box(.11, .488, .027, 0, -.031, .356, i % 3 === 0 ? 0xd3a365 : 0xe2b075, LOOK.wood, .006, { rx: .136 })
      })
    }
    for (const e of [-1, 1]) {
      b.cyl(.381 + e * .022, .374 + e * .022, .037, 0, -.033 + e * .167, 0, 0x476234, LOOK.paint, 21)
    }
    for (let j = 0; j < 4; ++j) {
      const a = j * 2.094, radius = j < 3 ? .172 : 0, y = j < 3 ? .21 : .411
      b.at(radius * Math.sin(a), y, radius * Math.cos(a), a, () => {
        b.gem(.169, 1, 0, 0, 0, food[j % 3]!, LOOK.matte, { s: [1, .823, 1] })
        if (!cabbage) b.cyl(.013, .026, .079, .017, .148, 0, 0x5a5925, LOOK.wood, 6, { rz: -.373 })
        for (let k = 0; k < 5; k++) {
          const turn = k * Math.PI * .4
          b.gem(.092, 0, Math.sin(turn) * .119, .016, Math.cos(turn) * .119, food[cabbage ? k % 3 : j % 3]!,
            LOOK.matte, { s: [1.1, 1.54, cabbage ? .5 : .788], ry: turn, rz: cabbage ? .325 : 0 })
        }
      })
    }
  })
  s.add({ name: cabbage ? 'Cabbages' : 'Squash', at: [x, .293, z], cover: 'food', value: 46, nature: 'bolted',
    mass: 6.9, grip: 11, object: b, shapes: [{ kind: 'post', r: .382, h: .682, at: [0, .064, 0] }],
    debris: { bit: 'leaf', color: food, n: 8 }, onKnock: t => s.sound.play('crunch', { at: t.home.p, k: .56 }) })
}

/** Bottled cordial on one side, preserves and waxed cheese on the other. */
export function pantry(s: Site, x: number, z: number, juice: boolean): void {
  const r = makeRng(juice ? 318 : 578)
  const object = prototype('jam-shelf-' + juice, b => {
    const label = juice ? 0x287650 : RED
    b.box(2.962, 1.914, .076, 0, .009, -.223, 0x764327, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      b.box(.112, 2.08, .536, 1.497 * e, 0, 0, label, LOOK.paint, .011)
        .box(1.38, .624, .42, .719 * e, -.711, .015, WOOD, LOOK.wood, .011)
        .box(.523, .082, .031, .727 * e, -.594, .229, CREAM, LOOK.paint, .008)
    }
    b.box(3.173, .312, .612, 0, .976, 0, label, LOOK.paint, .019)
      .box(2.84, .046, .057, 0, .812, .241, 0xffcc73, LOOK.lamp, .005)
    for (let k = 0; k < 3; ++k) {
      const y = -.387 + k * .421
      b.box(2.942, .046, .486, 0, y, 0, 0xd8a066, LOOK.wood, 0)
      for (let j = -5; j <= 5; j++) {
        if (r() < .126) continue
        const u = j * .247, h = y + .023, v = r.range(-.022, .108)
        const c = [0xcc5623, 0xf2ad2e, 0xa22a28, 0x729243, 0x661f37][(k + Math.floor((j + 5) / 3)) % 5]!
        if (!juice && k === 0) {
          b.cyl(.099, .1, .221, u, h + .112, v, 0xf1ac1a, LOOK.gloss, 8)
            .cyl(.102, .104, .041, u, h + .092, v, RED, LOOK.paint, 8)
        } else {
          const size = juice ? .24 : .201
          b.cyl(.081, .081, size, u, h + size / 2, v, c, LOOK.gloss, 9)
            .cyl(.084, .084, .089, u, h + .113, v, CREAM, LOOK.paint, 9)
            .box(.086, .039, .013, u, h + .111, v + .082, c, LOOK.gloss, 0)
          if (juice) b.cyl(.034, .082, .069, u, h + .273, v, c, LOOK.gloss, 9)
          const radius = juice ? .041 : .086
          b.cyl(radius, radius, .039, u, h + (juice ? .321 : .222), v, j % 2 ? GILT : RED, LOOK.metal, 9)
        }
      }
    }
  })
  const title = sign([juice ? 'APPLE  ·  PEAR  ·  PLUM' : 'LOCAL  JAMS  &  CHEESE'], 2.795, .237, {
    bg: juice ? '#21563d' : '#872a23', ink: '#ffefc2', backlit: true, res: 196,
  })
  title.position.set(0, .976, .312)
  object.add(title)
  s.add({ name: juice ? 'Fruit cordial' : 'Preserves', cover: 'food', nature: 'bolted', grip: 62, mass: 44, value: 213,
    at: [x, 1.057, z], ry: -Math.PI / 2, shapes: [{ kind: 'box', half: [1.552, 1.063, .264] }], object,
    debris: { bit: 'shard', color: [0xc4eae9, 0xde8942, 0xf9d685], n: 17 },
    onKnock: t => s.sound.play('glass', { at: t.home.p, k: .73 }) })
}
