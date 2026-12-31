import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Yards } from '../streets/yards.ts'

const RED = 0xc43f31, DARK = 0x252b36, CREAM = 0xffebc2, BLUE = 0x175062, STEEL = 0xbcc4c0, OIL = 0xe69d28
const across = { rz: Math.PI / 2 }, front = { rx: Math.PI / 2 }

function drawers(b: Batch, w: number): void {
  b.box(w, .78, .61, 0, .551, 0, RED, LOOK.gloss, .036)
  b.box(w - .064, .691, .026, 0, .55, .303, DARK, LOOK.metal, .009)
  for (const j of [0, 1, 2, 3, 4]) {
    const y = .301 + .135 * j
    b.box(w - .092, .117, .056, 0, y, .313, j === 0 ? 0x95252a : RED, LOOK.paint, .009)
    b.box(w - .184, .026, .051, 0, y + .021, .337, STEEL, LOOK.metal, .005)
  }
  b.box(w + .035, .036, .64, 0, .946, 0, DARK, LOOK.rubber, .008)
}

function cans(b: Batch, count: number): void {
  for (let j = 0; j < count; j++) {
    const u = j * .157
    b.cyl(.06, .06, .201, u, .106, 0, [BLUE, OIL, CREAM][j % 3]!, LOOK.gloss, 9)
    b.cyl(.061, .061, .065, u, .102, 0, RED, LOOK.paint, 9)
    b.cyl(.039, .038, .029, u, .219, 0, DARK, LOOK.rubber, 9)
  }
}

function trolley(s: Site, x: number, z: number): void {
  const b = new Batch()
  b.at(0, -.492, 0, 0, () => {
    drawers(b, 1.118)
    for (const e of [-1, 1]) for (const u of [-1, 1]) {
      b.cyl(.083, .083, .076, e * .45, .088, .218 * u, DARK, LOOK.rubber, 11, front)
      b.cyl(.041, .041, .082, e * .45, .088, .218 * u, STEEL, LOOK.metal, 8, front)
    }
    b.pipe([[.541, .791, -.264], [.699, .791, -.221], [.699, .791, .235], [.541, .791, .267]], .025, STEEL, LOOK.metal)
    b.at(-.428, .964, -.143, 0, () => cans(b, 2))
    for (let i = 0; i < 5; i++) b.cyl(.048 - .004 * i, .048 - .004 * i, .096, .026 + i * .103, 1.01, .11, STEEL, LOOK.metal, 7)
  })
  s.add({ name: 'Rolling tool chest', at: [x, .512, z], ry: 1.295, cover: 'contents', nature: 'bolted',
    mass: 39, grip: 43, friction: .45, value: 285, object: b.mesh(), footprint: [1.43, .908],
    shapes: [{ kind: 'box', half: [.563, .49, .322] }],
    onKnock: t => s.sound.play('clatter', { at: t.home.p }) })
}

/** A steel bench with a vice, sockets and a board of hanging spanners. */
function bench(b: Batch): void {
  for (const e of [-1, 1]) b.at(1.039 * e, 0, 0, 0, () => {
    drawers(b, 1.17)
    b.box(1.082, .186, .58, 0, .096, 0, DARK, LOOK.metal, .006)
  })
  b.box(3.385, .111, .793, 0, .99, 0, 0xb47d4b, LOOK.wood, .031)
  b.box(3.225, 1.108, .095, 0, 1.576, -.312, BLUE, LOOK.paint, .031)
  b.box(3.046, .915, .027, 0, 1.58, -.251, 0xd6ad7a, LOOK.wood, .012)
  for (const y of [1.27, 1.823]) b.box(2.874, .042, .043, 0, y, -.222, DARK, LOOK.metal, .006)
  for (let i = 0; i < 7; i++) {
    const x = -1.269 + i * .164, len = .416 - i * .034
    b.box(.043, len, .026, x, 1.838 - len / 2, -.177, STEEL, LOOK.metal, .009)
    b.ring(.037, .017, x, 1.852, -.177, STEEL, LOOK.metal, {}, 9)
    for (const e of [-1, 1]) b.box(.021, .075, .022, x + .035 * e, 1.409 + i * .034, -.177, STEEL, LOOK.metal, .004, { rz: .38 * e })
  }
  for (let i = 0; i < 4; i++) {
    const x = .069 + i * .153
    b.cyl(.013, .014, .333, x, 1.613, -.181, STEEL, LOOK.metal, 7)
    b.cyl(.041, .039, .163, x, 1.828, -.181, i % 2 ? RED : BLUE, LOOK.gloss, 7)
  }
  // Coil and coupling.
  for (let i = 0; i < 4; i++) b.ring(.235, .022, 1.019 + .017 * i, 1.57 - .029 * i, -.184 + .037 * i, DARK, LOOK.rubber, {}, 15)
  b.pipe([[1.301, 1.532, -.07], [1.33, 1.231, -.041], [1.272, 1.191, -.041]], .023, DARK, LOOK.rubber)
  b.cyl(.037, .037, .111, 1.246, 1.19, -.041, OIL, LOOK.metal, 8, across)
  b.at(-1.5, 1.045, .045, 0, () => cans(b, 5))
  b.box(.283, .237, .252, .837, 1.157, .168, BLUE, LOOK.gloss, .039)
  for (const e of [-1, 1]) b.box(.266, .113, .097, .837, 1.297, .176 + .124 * e, STEEL, LOOK.metal, .012)
  b.cyl(.023, .023, .391, .837, 1.163, .347, STEEL, LOOK.metal, 8, { rz: .741 })
}

function stock(s: Site, x: number, z: number): void {
  const rack = new Batch()
  for (const e of [-1, 1]) for (const side of [-1, 1]) {
    rack.box(.069, 1.958, .061, e * 1.166, 0, .258 * side, BLUE, LOOK.metal, .009)
  }
  for (const y of [-.879, -.011]) {
    for (const e of [-1, 1]) {
      rack.box(2.376, .119, .071, 0, y, e * .189, OIL, LOOK.metal, .009)
      rack.box(.061, .128, .576, e * 1.167, y, 0, BLUE, LOOK.metal, .009)
    }
    for (let i = 0; i < (y < -.02 ? 8 : 6); i++) {
      const u = 1.017 - i * .252
      rack.spin([[.21, -.116], [.286, -.116], [.341, -.081], [.341, .081], [.286, .116], [.21, .116], [.21, -.116]],
        u, y + .343, 0, 0x343541, LOOK.tyre, 20, across)
      if ((i + (y < -.02 ? 0 : 1)) % 3 === 0) rack.box(.113, .163, .018, u, y + .363, .339, CREAM, LOOK.matte, 0)
    }
  }
  rack.box(2.421, .235, .557, 0, .879, 0, BLUE, LOOK.gloss, .016)
  const shop = new THREE.Group(), tags = sign(['TYRES  •  NEW & PART WORN'], 2.344, .198,
    { bg: '#185360', ink: '#fff1c7', res: 133 })
  tags.position.set(0, .881, .286)
  shop.add(rack.mesh(), tags)
  s.add({ name: 'Tyre rack', nature: 'bolted', at: [x, 1, z], ry: Math.PI / 2, cover: 'contents',
    value: 415, grip: 141, mass: 83, object: shop, footprint: [2.56, .96],
    shapes: [{ kind: 'box', half: [1.197, .971, .321] }],
    onKnock: t => s.sound.play('clatter', { at: t.home.p, k: 1.1 }) })
}

/** Tool bench under a freestanding lean-to. The service lane is open to
 * tall vehicles and the two pavements stay clear. */
export function workshop(s: Site, y: Yards, x: number, z: number): void {
  const b = new Batch(), shade = new THREE.Group()
  const shapes: Shape[] = []
  y.flags(x + 6.44, z - .135, .88, 9.12, 0x80757a, LOOK.setts)
  for (const u of [2.632, 5.47]) {
    b.box(.121, .181, 7.31, u, 2.612, .291, BLUE, LOOK.metal, .013)
    b.cyl(.065, .065, 2.65, u, 1.331, 3.847, STEEL, LOOK.metal, 12)
    shapes.push({ kind: 'post', r: .069, h: 2.65, at: [u, 1.331, 3.847] })
    for (const v of [-3.36, 3.847]) {
      b.box(.24, .241, .24, u, .128, v, DARK, LOOK.metal, .018)
      b.cyl(.076, .076, .435, u, .651, v, OIL, LOOK.paint, 12)
      b.box(.113, .113, 1.068, u, 2.303, v - Math.sign(v) * .368, BLUE, LOOK.paint, .01,
        { rx: .801 * Math.sign(v) })
    }
  }
  b.box(3.789, .143, 7.36, 4.331, 2.752, .309, CREAM, LOOK.paint, .016)
  shapes.push({ kind: 'box', half: [1.894, .131, 3.68], at: [4.331, 2.748, .309] })
  for (let j = 0; j < 16; j++) b.box(.047, .083, 7.339, 2.55 + .233 * j, 2.845, .31, 0xa93731, LOOK.metal, .015)
  for (const e of [-1, 1]) {
    const u = 4.331 + 1.854 * e
    b.box(.107, .317, 7.426, u, 2.713, .318, RED, LOOK.gloss, .022)
    b.box(.126, .044, 7.418, u, 2.606, .318, CREAM, LOOK.paint, .008)
  }
  for (const v of [-2.331, .17, 2.497]) {
    b.box(1.294, .111, .166, 4.136, 2.592, v, DARK, LOOK.metal, .019)
    for (const e of [-1, 1]) b.box(1.168, .053, .041, 4.136, 2.525, v + .046 * e, 0xffefd1, LOOK.lamp, .011)
  }
  b.box(3.828, .309, .095, 4.331, 2.696, 3.992, BLUE, LOOK.gloss, .014)
  b.at(5.488, .018, -.256, -Math.PI / 2, () => bench(b))
  shapes.push({ kind: 'box', half: [.404, .538, 1.693], at: [5.488, .554, -.256] },
    { kind: 'box', half: [.072, .537, 1.612], at: [5.8, 1.614, -.256] })
  b.box(1.386, .045, 3.428, 4.245, .041, -.256, 0x3d484b, LOOK.rubber, .009)
  for (let i = -12; i <= 12; i++) b.box(1.223, .01, .024, 4.245, .067, i * .129 - .256, DARK, LOOK.rubber, 0)
  shade.add(b.mesh())
  s.add({ name: 'Fitting shed', nature: 'fixed', at: [x, 0, z], cover: 'building', value: 0, object: shade, shapes })
  trolley(s, x - 4.341, z - 1.872)
  stock(s, x - 4.996, z + 1.11)
}
