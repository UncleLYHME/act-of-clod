import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const PI = Math.PI, w = 1.04 * Math.sin(PI / 8), r = 1.04 * Math.cos(PI / 8)
// The eight panels meet at the crown. The underside is visible from a seat.
const cloth = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([
  0, .35, 0, -w, 0, r, w, 0, r,
  0, .35, 0, w, 0, r, -w, 0, r,
], 3))
cloth.computeVertexNormals()
const STYLES = [
  { a: 0xf2e1bb, b: 0xd6503b, top: 0xf4e8cc, base: 0x363b3f, pole: 0x8a6a4a, flower: 0xe3573f },
  { a: 0xf3ecd9, b: 0x1f8a86, top: 0xf4eee0, base: 0x344046, pole: 0x7c684f, flower: 0xf2c14e },
  { a: 0x24356e, b: 0xd6a23e, top: 0xeae0c8, base: 0x2d3042, pole: 0x3a3f6e, flower: 0xf0c35a },
] as const

/** Round pedestal bistro table with a striped octagonal parasol. The chairs are separate bodies.
 * Centred on the origin, facing +z; lowest cloth is y=2.122, table top y=.78. */
export function bistro(b: Batch, draft: boolean, style: number): void {
  const p = STYLES[Math.max(0, Math.min(2, style | 0))] ?? STYLES[0]

  for (let k = 0; k < 8; k++) {
    const a = (k + .5) * PI / 4, c = k % 2 ? p.b : p.a
    b.put(cloth, c, LOOK.matte, 0, 2.24, 0, { ry: a })
    if (!draft) b.at(Math.sin(a) * r, 0, Math.cos(a) * r, a, () => {
      b.box(w * 2, .075, .03, 0, 2.2045, 0, c, LOOK.matte, 0)
      b.cyl(.5, .5, .034, 0, 2.181, 0, c, LOOK.matte, 8, { rx: PI / 2, s: [.77, 1, .118] })
    })
  }
  if (draft) {
    b.cyl(.46, .44, .05, 0, .755, 0, p.top, LOOK.gloss, 8)
    b.cyl(.035, .30, .775, 0, .3875, 0, p.base, LOOK.metal, 4)
    b.cyl(.024, .03, 1.82, 0, 1.68, 0, p.pole, LOOK.metal, 3)
    return
  }

  // Table: rounded top at .78, accent apron, low weighted base and slim mast.
  b.spin([[0, .735], [.43, .735], [.46, .752], [.46, .766], [.437, .78], [0, .78]],
    0, 0, 0, p.top, LOOK.gloss, 16)
  b.cyl(.405, .375, .045, 0, .7105, 0, p.b, LOOK.paint, 12)
  b.spin([[0, 0], [.30, 0], [.31, .024], [.20, .058], [.07, .075], [0, .075]],
    0, 0, 0, p.base, LOOK.metal, 14)
  b.cyl(.027, .034, .64, 0, .39, 0, p.base, LOOK.metal, 10)
  b.cyl(.06, .085, .063, 0, .6995, 0, p.base, LOOK.metal, 10)

  // Slim wooden parasol pole, octagonal canvas cone and turned finial.
  b.cyl(.02, .028, 1.89, 0, 1.645, 0, p.pole, LOOK.wood, 8)
  b.cyl(.031, .063, .08, 0, 2.608, 0, p.b, LOOK.paint, 8)

  // Plate with croissant and berry roll, two cups on saucers and a tiny bud vase.
  b.cyl(.15, .125, .015, 0, .787, -.15, 0xf7f0e2, LOOK.gloss, 14)
  b.box(.075, .024, .042, -.045, .8055, -.155, 0xd99a4e, LOOK.matte, 0, { ry: .35 })
  b.box(.035, .022, .036, -.094, .805, -.178, 0xc9863f, LOOK.matte, 0, { ry: .95 })
  b.box(.035, .022, .036, .004, .805, -.132, 0xc9863f, LOOK.matte, 0, { ry: -.25 })
  b.cyl(.042, .035, .032, .06, .810, -.13, 0xc98d4e, LOOK.matte, 8)
  b.cyl(.031, .031, .008, .06, .8295, -.13, p.b, LOOK.gloss, 6)

  for (const e of [-1, 1]) {
    const x = e * .17, z = .17
    b.cyl(.078, .06, .012, x, .785, z, 0xefe4cf, LOOK.gloss, 10)
    b.cyl(.046, .032, .055, x, .818, z, 0xf8f1e2, LOOK.gloss, 10)
    b.cyl(.038, .038, .006, x, .8465, z, 0x5a331f, LOOK.gloss, 8)
    b.box(.022, .036, .024, x + e * .044, .824, z, 0xf8f1e2, LOOK.gloss, 0)
  }

  b.spin([[0, 0], [.033, 0], [.022, .075], [.031, .096], [0, .096]],
    0, .779, .06, p.b, LOOK.gloss, 8)
  b.box(.006, .085, .006, 0, .91, .06, 0x5f8a4b, LOOK.matte, 0)
  b.box(.034, .006, .016, .018, .928, .06, 0x5f8a4b, LOOK.matte, 0, { rz: .5 })
  b.gem(.028, 0, 0, .952, .06, p.flower, LOOK.paint)
}
