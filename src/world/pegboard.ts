import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { place, type Site } from './context.ts'

const OAK = 0xb8804a, IRON = 0x454354, STEEL = 0x858897, RED = 0xca4b32

/** The potting bench, tools and rafters come down with the shed. */
export function workshop(b: Batch): void {
  for (const x of [-1.51, -.254]) {
    for (const z of [-1.481, -.996]) b.box(.089, .87, .089, x, .44, z, 0x77442f, LOOK.wood, 0)
    b.box(.106, 2.35, .081, x, 1.223, -1.552, OAK, LOOK.wood, 0)
  }
  for (let j = 0; j < 4; j++) b.box(1.55, .093, .178, -.879, .875, -1.514 + j * .18, OAK, LOOK.wood, .01)
  b.box(1.4, .072, .579, -.879, .235, -1.237, 0x976740, LOOK.wood, .008)
  b.box(1.476, .096, .075, -.879, 1.766, -1.51, 0x723e2a, LOOK.wood, .008)
  for (let j = 0; j < 5; j++) {
    const x = -1.383 + j * .247
    b.cyl(.021, .021, .128, x, 1.766, -1.433, IRON, LOOK.metal, 6, { rx: Math.PI / 2 })
    b.cyl(.026, .023, .456, x, 1.506, -1.42, OAK, LOOK.wood, 7)
    b.cyl(.042, .038, .162, x, 1.684, -1.42, j % 2 ? IRON : RED, LOOK.gloss, 7)
    if (j % 2) {
      b.box(.133, .058, .063, x, 1.31, -1.42, STEEL, LOOK.metal, .01)
      for (let i = -1; i < 2; i++) b.cyl(.008, .004, .132, x + i * .049, 1.231, -1.42, STEEL, LOOK.metal, 5)
    } else b.gem(.128, 1, x, 1.25, -1.42, STEEL, LOOK.metal, { s: [.55, 1, .23], rx: .2 })
  }
  // Tins of wood stain and a drip down the front.
  for (let i = 0; i < 3; i++) {
    const x = -1.324 + i * .318, color = [0xba4931, 0xdb992a, 0x226482][i]!
    b.cyl(.135, .135, .304, x, .422, -1.193, STEEL, LOOK.metal, 10)
    b.cyl(.138, .138, .224, x, .422, -1.193, color, LOOK.paint, 10)
    b.box(.159, .085, .018, x, .443, -1.063, 0xffe6aa, LOOK.matte, 0)
    b.cyl(.123, .123, .036, x, .588, -1.193, color, LOOK.gloss, 10)
    b.box(.023, .116, .024, x, .539, -1.067, color, LOOK.gloss, .007)
  }
  for (let j = 0; j < 4; j++) b.ring(.306 - j * .038, .023, 1.022, 1.61, -1.516 + .029 * j, 0x327961, LOOK.gloss, {}, 15)
  b.pipe([[1.323, 1.61, -1.516], [1.296, 1.103, -1.421], [1.091, .78, -1.42]], .025, 0x327961, LOOK.gloss, 6)
  b.cyl(.047, .032, .13, 1.071, .76, -1.42, 0xeb9f42, LOOK.metal, 8, { rz: -.54 })
  b.box(.076, .139, .23, 1.022, 1.908, -1.491, IRON, LOOK.metal, .015)
  for (const z of [-.81, .81]) b.box(3.338, .112, .087, 0, 2.416, z, OAK, LOOK.wood, .008)
}

export function wateringCan(s: Site, x: number, z: number, ry: number): Thing {
  return s.add({
    name: 'Watering can', nature: 'loose', cover: 'contents', value: 85, at: place(x, z, ry)(-.988, 1.136, -1.189),
    ry: ry + .27, mass: 3.4, friction: .74, bounce: .24,
    shapes: [{ kind: 'post', h: .406, r: .187 }, { kind: 'ball', at: [.498, .17, 0], r: .061 }],
    object: prototype('wateringcan', b => {
      const c = 0x479591
      b.spin([[0, -.199], [.181, -.199], [.187, -.16], [.167, .174], [.105, .21], [.082, .206], [.09, .15]], 0, 0, 0, c, LOOK.gloss)
      b.cyl(.101, .094, .012, 0, .171, 0, 0x193e58, LOOK.gloss, 12)
      for (const h of [-.145, .137]) b.cyl(h > 0 ? .175 : .192, h > 0 ? .175 : .192, .021, 0, h, 0, 0x297164, LOOK.gloss, 14)
      b.pipe([[.103, -.102, 0], [.233, -.09, 0], [.487, .175, 0]], .038, c, LOOK.gloss, 9)
      b.cyl(.089, .034, .091, .473, .16, 0, 0xecab42, LOOK.metal, 12, { rz: -.941 })
      b.pipe([[-.151, -.077, 0], [-.324, -.077, 0], [-.353, .114, 0], [-.164, .172, 0]], .029, 0x32736e, LOOK.gloss, 7)
      b.pipe([[-.154, .15, 0], [-.092, .343, 0], [.118, .343, 0], [.15, .14, 0]], .029, 0x32736e, LOOK.gloss, 7)
    }),
    onKnock: t => {
      const at = t.body.translation()
      s.sound.play('splash', { k: .51, at })
      s.particles.burst('shard', at, { color: [0xa8deda, 0x81cbff], speed: 3.1, n: 23, life: .84, size: .029 })
    },
  })
}
