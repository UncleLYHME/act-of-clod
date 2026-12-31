import type { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../../gfx/surface.ts'

const oak = 0xb57b4d, walnut = 0x613b29, ink = 0x223441, brass = 0xe8b155, cream = 0xffedca
const rails = [0xaf3928, 0x257170, 0x263357, 0x432f37, 0x663c26, 0x29513f, 0x243e6d, 0x3f713f]
const lino: Look = [.9, 0, 0, PATTERN.checks]
const Q = Math.PI / 2

function lamp(b: Batch, x: number, z: number, c: number, low = 2.66) {
  const cord = 3.55 - low
  b.cyl(.016, .016, cord, x, 3.65 - cord / 2, z, ink, LOOK.metal, 6)
    .cyl(.081, .103, .132, x, low + .222, z, brass, LOOK.metal, 9)
    .cyl(.096, .309, .21, x, low + .105, z, c, LOOK.enamel, 14)
    .cyl(.295, .294, .023, x, low, z, 0xffe6a3, LOOK.lamp, 14)
    .ball(.087, x, low, z, cream, LOOK.lamp)
}

function brewer(b: Batch, bakery: boolean) {
  const trim = bakery ? 0x962f2b : 0x355658
  for (let i = 0; i < 4; i++) {
    const x = -4.438 + i * .969
    lamp(b, x, -1.453, bakery ? ink : 0xb76636, 2.48)
    // The menu boards line up over the worktops.
    b.box(.898, .96, .084, x, 2.137, -5.574, oak, LOOK.wood, .008)
      .box(.815, .874, .019, x, 2.137, -5.521, trim, LOOK.matte, 0)
      .box(.481, .084, .021, x, 2.426, -5.504, brass, LOOK.matte, 0)
    for (let j = 0; j < 5; j++) {
      b.box(.299 + ((i + j) % 3) * .063, .024, .012, x - .117, 2.273 - .111 * j, -5.501, cream, LOOK.matte, 0)
      b.box(.099, .024, .012, x + .25, 2.273 - .111 * j, -5.501, cream, LOOK.matte, 0)
    }
  }
  // Flat white tiles and a wall rack for coffee tins.
  b.box(5.15, 2.695, .049, -2.934, 1.386, -5.694, bakery ? 0xf4e7ce : 0xd6e4e0, LOOK.tiles, 0)
  for (let i = 0; i < 3; i++) {
    const y = 1.299 + .449 * i
    b.box(3.346, .07, .345, 2.447, y, -5.516, walnut, LOOK.wood, .009)
    for (let j = 0; j < 8; j++) {
      const x = 1.254 + j * .342, c = [0x984e39, 0x294651, 0xe2b96a][(i + (j >> 1)) % 3]!
      b.cyl(.112, .112, .29, x, y + .178, -5.441, c, LOOK.matte, 9)
        .cyl(.113, .113, .04, x, y + .298, -5.441, cream, LOOK.matte, 9)
    }
  }
  for (const x of [2.903, 3.857]) for (const z of [-1.917, 2.55]) lamp(b, x, z, trim, 2.81)
  b.box(4.1, .012, 6.512, -3.01, .031, -2.222, bakery ? 0xd59456 : 0x937351, LOOK.wood, 0)
}

function vinyl(b: Batch) {
  b.box(11.5, .041, 11.56, 0, 3.661, 0, 0x9c3025, LOOK.paint, 0)
  for (const x of [-2.53, 0, 2.53]) {
    b.cyl(.015, .015, .569, x, 3.305, .124, ink, LOOK.metal, 5)
      .ring(.28, .038, x, 2.97, .124, 0xf98b4a, LOOK.lamp)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      b.ball(.054, x + .29 * Math.cos(a), 2.97 + .29 * Math.sin(a), .166, cream, LOOK.lamp)
    }
  }
  const tones = [0xf05f4a, 0xe69c29, 0x249f98, 0xdb6291, 0x589dce]
  for (const e of [-1, 1]) b.at(e * 5.642, 0, .19, -e * Q, () => {
    b.box(10.961, 2.91, .077, 0, 1.471, 0, 0x493849, LOOK.wood, 0)
    for (let i = -4; i <= 4; i++) {
      const x = i * 1.126, y = i % 2 ? 2.27 : 2.012, color = tones[(i + 5 + e) % 5]!
      b.box(.959, 1.169, .049, x, y, .049, cream, LOOK.matte, 0)
        .box(.883, 1.089, .031, x, y, .084, color, LOOK.paint, 0)
        .cyl(.304, .304, .021, x, y + .093, .108, ink, LOOK.gloss, 16, { rx: Q })
        .cyl(.109, .109, .022, x, y + .093, .124, cream, LOOK.matte, 10, { rx: Q })
        .box(.596, .066, .016, x, y - .377, .107, cream, LOOK.matte, 0)
    }
  })
  b.box(5.594, 2.688, .076, 0, 1.389, -5.662, 0x4f3646, LOOK.wood, 0)
    .box(4.84, .015, 3.66, 0, .024, -3.728, 0xac5148, LOOK.matte, 0)
  for (const e of [-1, 1]) for (const z of [-2.548, .092, 2.708]) lamp(b, e * 3.491, z, tones[z < 0 ? 0 : e + 2]!)
}

function plants(b: Batch) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.157, y = 2.98 - Math.abs(i % 2) * .11, z = 1.783 - (i % 2) * 1.4
    if (i === 0) continue
    b.cyl(.017, .017, 3.716 - y, x, (3.716 + y) / 2, z, walnut, LOOK.matte, 5)
      .cyl(.216, .145, .238, x, y - .095, z, 0xbd6840, LOOK.matte, 9)
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4, drop = .349 + .074 * (j % 3)
      b.ball(.164, x + Math.sin(a) * .21, y + .034, z + Math.cos(a) * .21,
        j % 2 ? 0x4e943b : 0x317448, LOOK.matte, { ry: a, rx: .283, s: [.553, .4, 1.57] })
      if (j % 2) b.ball(.099, x + Math.sin(a) * .321, y - drop * .354, z + Math.cos(a) * .321,
        0x75ad57, LOOK.matte, { ry: a, rx: -.21, s: [.641, drop * 4.59, .44] })
    }
  }
}

/** Ground-floor fittings are shared by all addresses of a trade.
 * Leave the central path, signs, doors and window displays clear. */
export function shopWalls(b: Batch, v: number) {
  const trim = rails[v]!
  const dark = v === 3, greenhouse = v === 5
  const walls = greenhouse ? 0xf0ede1 : dark ? 0x4b403e : v === 6 ? 0xf1ede5 : 0xdec49e
  const floor = v === 4 ? 0x897f75 : v === 3 ? 0x855b41 : v === 5 ? 0xa96248 : v === 6 ? 0xccbfae : 0xcb9e6e
  b.box(11.426, .009, 11.446, 0, .019, 0, floor, greenhouse ? LOOK.brick : v === 4 || v === 6 ? LOOK.paving : LOOK.wood, 0)
  for (const e of [-1, 1]) {
    b.box(.035, 3.507, 11.401, e * 5.728, 1.781, 0, walls, greenhouse || v === 1 ? LOOK.brick : LOOK.plaster, 0)
      .box(.036, 1.116, 11.391, e * 5.699, .584, 0, trim, LOOK.wood, 0)
      .box(.104, .063, 11.402, e * 5.674, 1.15, 0, oak, LOOK.wood, 0)
      .box(.194, .077, 11.532, e * 5.64, 3.21, 0, trim, LOOK.paint, 0)
    for (const z of [-4.84, -2.382, .08, 2.54, 4.995]) b.box(.112, 3.28, .127, e * 5.62, 1.69, z, trim, LOOK.wood, 0)
  }
  for (let j = -3; j <= 3; j++) {
    const z = j * 1.727
    b.box(11.519, .166, .177, 0, 3.563, z, v === 6 ? cream : greenhouse ? 0x754529 : walnut, LOOK.wood, 0)
    if (v === 1 || v === 6 || v === 7) b.box(5.618, .042, .125, 0, 3.462, z, cream, LOOK.lamp, 0)
  }
  if (v === 0 || v === 4) brewer(b, v === 0)
  if (v === 3) vinyl(b)
  if (v === 5) plants(b)
  if (v === 1 || v === 7) {
    b.box(4.243, .006, 8.48, 0, .027, -.797, 0xdbd6b4, lino, 0)
    for (const e of [-1, 1]) b.box(.236, .01, 8.51, 2.12 * e, .028, -.8, trim, LOOK.matte, 0)
  }
  if (v === 1) for (const e of [-1, 1]) {
    b.box(1.025, .294, .088, e * 4.518, 2.456, -5.585, 0x2f9c5b, LOOK.glow, 0)
    b.box(.293, 1.027, .089, e * 4.518, 2.456, -5.581, 0x2f9c5b, LOOK.glow, 0)
  }
}
