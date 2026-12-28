import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { sign } from '../gfx/signs.ts'

const CREAM = 0xfff4d4, GOLD = 0xf3ac20, CHERRY = 0xc62330, DARK = 0x1b2e48
const STEEL = 0xb6ced6, RIM = 0x618091, SOLE = 0x313341
const { sin, cos, PI } = Math
const sideways = { rz: PI / 2 }, out = { rx: PI / 2 }
export const PANS = [-.851, -.632, -.413, -.194]
export const SAUCES = [0xd02e18, 0xffbb17]
export const TOP = .397
const AXLE = .357

/** Bright stainless steel lip, a brake stand and two wire-spoked wheels. */
function cabinet(b: Batch) {
  b.box(2.081, .677, 1, 0, -.035, 0, GOLD, LOOK.gloss, .054)
    .box(2.108, .123, 1.024, 0, -.294, 0, CHERRY, LOOK.gloss, .034)
    .box(2.119, .034, 1.027, 0, -.217, 0, CREAM, LOOK.gloss, .012)
    .box(2.213, .102, 1.116, 0, TOP - .051, 0, STEEL, LOOK.metal, .023)
    .box(2.216, .017, 1.119, 0, TOP - .074, 0, RIM, LOOK.metal, .007)
  const c = -.401
  b.cyl(.046, .046, 1.21, .689, c, 0, DARK, LOOK.metal, 9, out)
  for (const e of [-1, 1]) {
    const z = e * .564
    b.ring(.289, .04, .689, c, z, SOLE, LOOK.tyre, {}, 26)
    b.ring(.248, .018, .689, c, z, STEEL, LOOK.metal, {}, 24)
    b.cyl(.077, .077, .093, .689, c, z, CHERRY, LOOK.gloss, 10, out)
    b.cyl(.042, .042, .126, .689, c, z, STEEL, LOOK.metal, 8, out)
    for (let i = 0; i < 8; i++) b.cyl(.009, .009, .492, .689, c, z, STEEL, LOOK.metal, 5, { rz: i * PI / 8 })
    b.box(.082, .393, .082, -.814, -.51, e * .338, STEEL, LOOK.metal, .011)
    b.box(.114, .049, .117, -.814, -.705, e * .338, SOLE, LOOK.rubber, .009)
    b.box(.174, .056, .057, -1.132, .195, e * .37, RIM, LOOK.metal, .012)
    for (let i = 0; i < 19; i++) b.box(.052, .047, .015, (i - 9) * .104, .228, .506 * e, CHERRY, LOOK.gloss, 0)
    for (let i = 0; i < 5; i++) b.box(.011, .018, .237, 1.042 * e, -.086 + .054 * i, -.208, DARK, LOOK.rubber, 0)
  }
  b.cyl(.043, .043, .822, -1.213, .195, 0, DARK, LOOK.rubber, 9, out)
  // A deep warming well with a rim. The four lifting paddles nest in it.
  b.box(.988, .055, .771, -.524, TOP + .026, .01, RIM, LOOK.metal, .018)
    .box(.928, .047, .701, -.524, TOP + .033, .01, DARK, LOOK.rubber, .017)
  for (let i = 0; i <= 4; i++) b.box(.022, .077, .678, -.96 + i * .219, TOP + .043, .008, STEEL, LOOK.metal, .008)
  b.cyl(.03, .03, .964, -.52, TOP + .08, AXLE, STEEL, LOOK.metal, 9, sideways)
  // A stack of serving boats, tongs and a cooling rack for the sauces.
  for (let i = 0; i < 5; i++) b.box(.42, .022, .259, .722, TOP + .016 + i * .023, -.272, i % 2 ? CREAM : 0xd7a576, LOOK.matte, .011)
  for (const e of [-1, 1]) {
    b.box(.038, .027, .502, .279 + .048 * e, TOP + .019, -.18, STEEL, LOOK.metal, .007, { ry: .178 * e })
    b.box(.071, .038, .119, .279 + .088 * e, TOP + .034, .044, DARK, LOOK.rubber, .01)
  }
  b.box(.667, .027, .311, .673, TOP + .014, .354, RIM, LOOK.metal, .009)
  for (let i = 0; i < 14; i++) b.box(.021, .025, .294, .385 + i * .044, TOP + .024, .354, STEEL, LOOK.metal, .005)
}

function snack(b: Batch, k: number, portable: boolean) {
  const roll = new THREE.CapsuleGeometry(.064, .242, 4, 10)
  for (const e of [-1, 1]) {
    b.put(roll, 0xc47135, LOOK.matte, e * .038 * k, 0, 0, { ...out, s: [.763 * k, k, k] })
    b.put(roll, 0xffbf65, LOOK.matte, e * .03 * k, .014 * k, 0, { ...out, s: [.751 * k, k, .85 * k] })
  }
  b.put(new THREE.CapsuleGeometry(.045, .339, 4, 9), 0x9c3016, LOOK.gloss, 0, .053 * k, 0, { ...out, s: [k, k, k] })
  b.pipe(Array.from({ length: 13 }, (_, i) => [(i % 2 ? -.022 : .022) * k, .097 * k, .026 * (i - 6) * k] as const),
    .011 * k, GOLD, LOOK.gloss, 21)
  if (!portable) return
  for (let i = -2; i <= 2; i++) for (const e of [-1, 1]) {
    b.box(.009, .005, .017, e * .045, .066, .051 * i + .003 * e, CREAM, LOOK.matte, 0, { ry: i })
  }
}

export function frank() {
  const bun = prototype('fresh-frank', b => snack(b, 1, true))
  for (const [i, color] of SAUCES.entries()) {
    const dash = prototype('drizzle' + i, b => b.pipe([
      [-.054, .04, 0], [-.036, .092, .003], [.004, .109, 0],
      [.043, .093, -.003], [.061, .064, .006],
    ], .016, color, LOOK.gloss, 9))
    dash.position.z = i ? -.05 : .05
    dash.visible = false
    bun.add(dash)
  }
  return bun
}

function parasol(b: Batch) {
  b.cyl(.027, .031, 1.726, .064, 1.228, -.103, STEEL, LOOK.metal, 10)
  b.cyl(.073, .081, .165, .064, .483, -.103, RIM, LOOK.metal, 10)
  b.cyl(.054, .054, .183, .064, 1.84, -.103, CHERRY, LOOK.gloss, 10)
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6, color = i % 2 ? CREAM : CHERRY
    // Two pitches, a stitched edge and a short scalloped valance.
    for (const [y, r, q, h] of [[2.077, .06, .671, .188], [1.859, .671, 1.341, .248], [1.671, 1.341, 1.342, .128]] as const) {
      const sector = new THREE.CylinderGeometry(r, q, h, 3, 1, true, a, PI / 6)
      b.put(sector, color, LOOK.matte, .064, y, -.103)
      const lining = sector.clone()
      lining.index!.array.reverse()
      lining.computeVertexNormals()
      b.put(lining, i % 2 ? 0xffdfac : 0xb62e41, LOOK.matte, .064, y, -.103)
    }
    const u = (r: number) => .064 + sin(a) * r, v = (r: number) => -.103 + cos(a) * r
    b.pipe([[.064, 1.951, -.103], [u(.665), 1.956, v(.665)], [u(1.331), 1.72, v(1.331)]], .015, DARK, LOOK.metal, 6)
    b.ball(.027, u(1.331), 1.609, v(1.331), GOLD, LOOK.gloss)
  }
  b.cyl(.078, .09, .238, .064, 2.202, -.103, GOLD, LOOK.gloss, 10)
}

export function dispenser(i: number) {
  return prototype('sauce' + i, b => {
    b.spin([[0, 0], [.084, .004], [.094, .046], [.089, .258], [.08, .275], [.052, .296], [.049, .327], [0, .327]], 0, 0, 0, SAUCES[i]!, LOOK.gloss, 12)
    b.cyl(.094, .095, .122, 0, .143, 0, CREAM, LOOK.matte, 14)
    b.cyl(.053, .054, .053, 0, .322, 0, DARK, LOOK.rubber, 10)
    b.cyl(.018, .039, .113, -.058, .356, 0, SAUCES[i]!, LOOK.gloss, 9, { rz: 1.12 })
    b.ball(.035, 0, .148, .091, i ? GOLD : CHERRY, LOOK.gloss, { s: [1.28, 1, .22] })
  })
}

export function counter() {
  const o = new THREE.Group()
  o.userData.stir = 0
  const name = sign(["FRANK'S FRANKS"], 1.289, .321, { bg: '#af202d', border: '#ffedb6', ink: '#fff5cc', res: 178 })
  name.position.set(-.341, .001, .516)
  const crest = prototype('frank-emblem', b => snack(b, 3.58, false))
  crest.position.set(.064, 2.501, -.103)
  crest.rotation.set(.534, Math.PI / 2, 0)
  const shade = prototype('frank-shade', parasol)
  shade.add(crest)
  o.add(prototype('frank-cart', cabinet), shade, name)
  const paddles = PANS.map(x => {
    const lever = prototype('turner', b => {
      b.box(.186, .023, .588, 0, 0, -.303, STEEL, LOOK.metal, .008)
      for (let j = -1; j <= 1; j++) b.box(.016, .01, .243, .049 * j, .012, -.297, RIM, LOOK.metal, .003)
      b.box(.039, .032, .249, 0, 0, .093, RIM, LOOK.metal, .012)
      b.box(.144, .071, .134, 0, .003, .152, CHERRY, LOOK.gloss, .032)
      b.box(.098, .006, .026, 0, .04, .151, CREAM, LOOK.paint, .002)
    })
    lever.position.set(x, TOP + .089, AXLE)
    const roll = frank()
    roll.position.set(0, .082, -.28)
    lever.add(roll)
    o.add(lever)
    return { lever, roll }
  })
  const bottles = SAUCES.map((_, i) => {
    const bottle = dispenser(i)
    bottle.position.set(.532 + i * .293, TOP + .038, .368)
    const key = prototype('pump-key' + i, b => {
      b.box(.18, .117, .081, 0, 0, 0, SAUCES[i]!, LOOK.gloss, .029)
        .box(.13, .026, .009, 0, 0, .041, CREAM, LOOK.matte, .005)
    })
    key.position.set(bottle.position.x, TOP + .092, .526)
    o.add(bottle, key)
    const jet = Array.from({ length: 14 }, () => {
      const drop = prototype('dollop' + i, b => b.ball(.026, 0, 0, 0, SAUCES[i]!, LOOK.gloss))
      drop.visible = false
      o.add(drop)
      return drop
    })
    return { bottle, key, jet }
  })
  return { o, shade, paddles, bottles }
}
