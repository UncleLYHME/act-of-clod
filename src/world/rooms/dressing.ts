import { LOOK } from '../../gfx/surface.ts'
import { GILT, type Item } from './item.ts'

/** The silver is inset slightly. The live reflection sits just proud
 * of it, inside the brass fillet. Dimensions in the frame's space. */
export const GLASS = { width: .766, height: 1.635, z: .044, y: .024 } as const

const OAK = 0x794024, POLISH = 0xad5b36, GOLD = 0xf0b452, SHADOW = 0x462731

export const fitting = {
  name: 'Mirror, brutally honest', value: 340, mass: 18, half: [.515, 1.013, .208], sound: 'glass',
  shapes: [
    { kind: 'box', half: [.506, .918, GLASS.z], at: [0, .032, 0] },
    { kind: 'box', half: [.507, .066, .203], at: [0, -.947, 0], massless: true },
  ],
  debris: { bit: 'shard', color: [0xd5eef2, 0xffffff], n: 50 },
  build: (b) => {
    const y = GLASS.y
    b.box(.868, 1.742, .066, 0, y, -.012, OAK, LOOK.wood, .014)
    b.box(.822, 1.698, .029, 0, y, .017, GOLD, GILT, .009)
    b.box(.792, 1.662, .021, 0, y, .025, SHADOW, LOOK.wood, .004)
    b.box(.768, 1.638, .012, 0, y, .034, 0xa6c5d4, LOOK.metal, 0)
    for (const side of [-1, 1]) {
      const x = side * .462
      b.box(.076, .091, .404, x, -.937, 0, POLISH, LOOK.wood, .02)
      for (const z of [-.157, .157]) b.ball(.039, x, -.974, z, SHADOW, LOOK.metal)
      b.cyl(.025, .032, 1.77, x, -.019, 0, OAK, LOOK.wood, 10)
      for (const h of [-.869, -.795, .789, .858]) {
        b.cyl(.04, .04, .032, x, h, 0, GOLD, GILT, 10)
      }
      b.ball(.046, x, .915, 0, GOLD, GILT)
      b.cyl(.046, .046, .092, x, .017, 0, GOLD, GILT, 12, { rz: Math.PI / 2 })
      b.box(.43, .059, .084, side * .212, .93, 0, POLISH, LOOK.wood, .009, { rz: -.195 * side })
    }
    b.box(.93, .052, .096, 0, .88, 0, OAK, LOOK.wood, .01)
    b.gem(.069, 0, 0, .943, .017, GOLD, GILT)
  },
} as const satisfies Item
