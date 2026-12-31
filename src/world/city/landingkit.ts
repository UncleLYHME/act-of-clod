import { BufferAttribute, BufferGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const TEAL = 0x145f66, GOLD = 0xe7b04b, CREAM = 0xfff0cf
const ROOF = 0x55ad9b, WOOD = 0xbf8751, LAMP = 0xffe9b5, ORANGE = 0xf2613a
const WAY = 0x1f6b52, WAY_DARK = 0x154c3d, CALL = 0xf05432
const Q = Math.PI / 2
const HX = 3.6, HZ = 1.75, EAVE = 3.16, PEAK = 4.12, RIDGE = 1.85
const PX = 3.26, PZ = 1.39
const POSTS = [[-PX, -PZ], [PX, -PZ], [PX, PZ], [-PX, PZ]] as const
const LAMPS = [[-1.85, -1.55], [1.85, -1.55], [1.85, 1.55], [-1.85, 1.55]] as const

type V3 = readonly [number, number, number]
type Tri = readonly [V3, V3, V3]

function hipRoof(): BufferGeometry {
  const a: V3 = [-HX, EAVE, -HZ], b: V3 = [HX, EAVE, -HZ], c: V3 = [HX, EAVE, HZ], d: V3 = [-HX, EAVE, HZ]
  const e: V3 = [-RIDGE, PEAK, 0], f: V3 = [RIDGE, PEAK, 0]
  const tris: readonly Tri[] = [
    [d, c, f], [d, f, e],
    [b, a, e], [b, e, f],
    [a, d, e], [c, b, f],
    [a, b, c], [a, c, d],
  ]
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(tris.flat(2)), 3))
  geo.computeVertexNormals()
  return geo
}
const ROOF_GEO = hipRoof()

/**
 * Open embankment pavilion, roof 7.2 m across X and 3.5 m deep in Z.
 * Bounds: x +/-3.6, y 0..4.12 (eave 3.16, ridge 4.12), z +/-1.75.
 * Four r=.11 cast-iron posts stand at (+/-3.26, +/-1.39).
 */
export function landingShelter(b: Batch, draft: boolean): void {
  b.put(ROOF_GEO, ROOF, LOOK.metal)

  if (draft) {
    b.box(7.2, .13, 3.5, 0, 3.095, 0, CREAM, LOOK.gloss, 0)
    for (const [x, z] of POSTS) b.cyl(.11, .11, 3.03, x, 1.515, z, TEAL, LOOK.gloss, 6)
    for (const [x, z] of LAMPS) b.cyl(.05, .065, .10, x, 2.98, z, LAMP, LOOK.lamp, 5)
    return
  }

  // Cream eave fascia, teal valance, orange bead, and warm timber soffit.
  for (const sz of [-1, 1]) {
    b.box(7.2, .13, .07, 0, 3.095, sz * 1.715, CREAM, LOOK.gloss, .018)
    b.box(7.2, .05, .04, 0, 3.005, sz * 1.73, TEAL, LOOK.gloss, .01)
    b.box(7.0, .022, .012, 0, 3.095, sz * 1.744, ORANGE, LOOK.gloss, 0)
  }
  for (const sx of [-1, 1]) {
    b.box(.07, .13, 3.36, sx * 3.565, 3.095, 0, CREAM, LOOK.gloss, .018)
    b.box(.04, .05, 3.42, sx * 3.58, 3.005, 0, TEAL, LOOK.gloss, .01)
    b.box(.012, .022, 3.476, sx * 3.594, 3.095, 0, ORANGE, LOOK.gloss, 0)
  }
  b.box(7.06, .05, 3.36, 0, 3.045, 0, WOOD, LOOK.wood, 0)
  for (const z of [-1.12, 0, 1.12]) b.box(7.0, .06, .11, 0, 2.99, z, WOOD, LOOK.wood, 0)

  // Four individual cast-iron posts with flared feet, golden collars and capitals.
  for (const [x, z] of POSTS) {
    b.cyl(.155, .165, .10, x, .05, z, TEAL, LOOK.gloss, 12)
    b.cyl(.13, .13, .055, x, .125, z, GOLD, LOOK.metal, 12)
    b.cyl(.11, .11, 2.78, x, 1.535, z, TEAL, LOOK.gloss, 14)
    b.cyl(.135, .135, .075, x, 2.84, z, GOLD, LOOK.metal, 12)
    b.cyl(.15, .125, .15, x, 2.955, z, TEAL, LOOK.gloss, 12)
  }

  // Integrated pendant lamps under the eave soffit. Everything stays above y=2.94.
  for (const [x, z] of LAMPS) {
    b.cyl(.078, .078, .028, x, 3.0, z, GOLD, LOOK.metal, 12)
    b.cyl(.05, .065, .10, x, 2.99, z, LAMP, LOOK.lamp, 12)
  }

  // Dark ridge cap and gilded finial keep the peak at exactly y=4.12.
  b.box(3.7, .07, .11, 0, 4.085, 0, TEAL, LOOK.metal, .018)
  b.ball(.055, 0, 4.065, 0, GOLD, LOOK.metal)
}

/**
 * Green call post. Its button faces +Z, centred (0, 1.057, .259).
 * Bounds: x +/-0.285, y 0..1.42, z -0.235..0.265 (0.57 x 1.42 x 0.50).
 */
export function ferryButton(b: Batch, draft: boolean): void {
  if (draft) {
    b.box(.57, .075, .50, 0, .0375, .015, WAY_DARK, LOOK.gloss, 0)
    b.box(.44, .085, .42, 0, .1175, .01, WAY_DARK, LOOK.gloss, 0)
    b.box(.38, 1.03, .40, 0, .675, .01, WAY, LOOK.gloss, 0)
    b.box(.42, .05, .44, 0, 1.205, .01, GOLD, LOOK.metal, 0)
    b.box(.20, .42, .018, 0, .49, .216, CREAM, LOOK.gloss, 0)
    b.cyl(.106, .106, .026, 0, 1.057, .240, GOLD, LOOK.metal, 8, { rx: Q })
    b.cyl(.074, .080, .012, 0, 1.057, .259, CALL, LOOK.lamp, 8, { rx: Q })
    b.box(.30, .06, .32, 0, 1.26, .01, WAY_DARK, LOOK.gloss, 0)
    b.cyl(.048, .048, .10, 0, 1.335, .01, LAMP, LOOK.lamp, 6)
    b.cyl(.03, .118, .042, 0, 1.399, .01, WAY_DARK, LOOK.metal, 6)
    return
  }

  // Stepped base, rounded green post and ringed cast collars.
  b.box(.57, .075, .50, 0, .0375, .015, WAY_DARK, LOOK.gloss, .022)
  b.box(.44, .085, .42, 0, .1175, .01, WAY_DARK, LOOK.gloss, .018)
  b.box(.38, 1.03, .40, 0, .675, .01, WAY, LOOK.gloss, .045)
  b.cyl(.19, .20, .055, 0, .19, .01, GOLD, LOOK.metal, 14)
  b.cyl(.205, .215, .055, 0, 1.2075, .01, GOLD, LOOK.metal, 16)

  // Blank cream wayfinding panel with a teal diamond and gold rule.
  b.box(.20, .42, .018, 0, .49, .216, CREAM, LOOK.gloss, .012)
  b.box(.25, .028, .018, 0, .745, .215, GOLD, LOOK.metal, 0)
  b.box(.085, .085, .012, 0, .51, .230, TEAL, LOOK.gloss, 0, { rz: Math.PI / 4 })

  // Layered cream and gold halo around the large glowing orange-red button.
  b.cyl(.135, .135, .018, 0, 1.057, .219, CREAM, LOOK.gloss, 24, { rx: Q })
  b.cyl(.106, .106, .026, 0, 1.057, .240, GOLD, LOOK.metal, 24, { rx: Q })
  b.cyl(.074, .080, .012, 0, 1.057, .259, CALL, LOOK.lamp, 24, { rx: Q })

  // Lantern cornice, warm globe and green cap. Cap top is y=1.42.
  b.cyl(.17, .155, .06, 0, 1.26, .01, WAY_DARK, LOOK.gloss, 16)
  b.ball(.052, 0, 1.335, .01, LAMP, LOOK.lamp)
  b.cyl(.03, .118, .042, 0, 1.399, .01, WAY_DARK, LOOK.metal, 16)
}
