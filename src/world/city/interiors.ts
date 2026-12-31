import type { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../../gfx/surface.ts'
import { HOMES } from './houses.ts'

const quarter = Math.PI / 2
const cream = 0xffebcb, coal = 0x2d3542, tan = 0xb27143, amber = 0xe7b246
const art = [0x25504a, 0xd6543c, 0x345b77, 0xde9225, 0x827395, 0xd48773, 0x569b85, 0xe5b95d]
const frame = (n: number) => art[n % art.length]!

/** Prints in adjacent rooms share an ink palette, but change from
 * abstracts to little landscapes and botanical drawings. */
function print(b: Batch, i: number) {
  const c = frame(i), accent = frame(i + 3)
  b.box(.861, 1.041, .049, 0, 0, 0, coal, LOOK.matte, 0)
    .box(.802, .986, .026, 0, 0, .026, cream, LOOK.matte, 0)
    .box(.702, .87, .015, 0, 0, .045, c, LOOK.matte, 0)
  if (i % 3 === 0) {
    b.cyl(.195, .195, .016, -.052, .157, .061, accent, LOOK.matte, 15, { rx: quarter })
    for (const e of [-1, 1]) b.box(.394, .215, .016, .114 * e, -.159, .064 + e * .009, e > 0 ? coal : cream, LOOK.matte, 0, { rz: .5 * e })
  } else if (i % 3 === 1) {
    b.box(.021, .707, .018, -.034, -.048, .058, cream, LOOK.paint, 0, { rz: -.16 })
    for (let j = 0; j < 4; j++) {
      const e = (j % 2 ? 1 : -1)
      b.cyl(.128, .128, .018, .101 * e + .026 * j - .07, -.213 + j * .152, .068, j % 2 ? accent : cream, LOOK.paint, 10,
        { rx: quarter, rz: e * .563, s: [1.21, 1, .45] })
    }
  } else {
    for (let j = 0; j < 4; j++) {
      b.box(.294, .355, .02, j % 2 ? .151 : -.151, j > 1 ? .181 : -.181, .067, j % 2 ? accent : cream, LOOK.matte, 0)
        .cyl(.111, .111, .018, j % 2 ? .151 : -.151, j > 1 ? .181 : -.181, .086, j % 2 ? cream : c, LOOK.paint, 12, { rx: quarter })
    }
  }
}

export function livingRoom(b: Batch, v: number) {
  const { shutter, trim, door } = HOMES[v]!
  const rug: Look = [.99, 0, 0, v % 3 ? PATTERN.diamonds : PATTERN.zigzag]
  for (const e of [-1, 1]) {
    b.at(e * 3.709, 0, -.017, -e * quarter, () => {
      b.box(7.39, 2.952, .039, 0, 1.566, 0, shutter, LOOK.plaster, 0)
        .box(7.43, .846, .04, 0, .449, .029, tan, LOOK.wood, 0)
        .box(7.426, .064, .064, 0, .857, .064, 0x7a442b, LOOK.wood, 0)
        .box(7.488, .139, .124, 0, 2.993, .046, cream, LOOK.wood, 0)
      for (let i = 0; i < 3; i++) b.at((i - 1) * .969, i === 1 ? 1.989 : 1.939, .067, 0, () => print(b, v + i + 1 + e))
      b.box(1.33, .056, .218, -2.463, 2.103, .093, 0x7e402a, LOOK.wood, .007)
        .cyl(.141, .115, .19, -2.298, 2.219, .1, amber, LOOK.enamel, 11)
        .ball(.185, -2.298, 2.345, .1, 0xffe6b3, LOOK.glow, { s: [1, .54, 1] })
      for (let j = 0; j < 3; j++) b.box(.334, .051, .169, -2.795, 2.155 + j * .053, .088, frame(j + v), LOOK.matte, 0)
    })
    // The curtain rod is above the breakable pane. The fabric hangs
    // down each side, leaving the window's usable width clear.
    b.box(2.19, .053, .069, e * 2.55, 2.404, 3.603, tan, LOOK.wood, .009)
    for (const j of [-1, 1]) {
      const x = e * 2.55 + j * .839
      for (let i = -1; i <= 1; i++) b.cyl(.093, .113, 1.708, x + i * .102, 1.548, 3.614 - Math.abs(i) * .052,
        i === 0 ? trim : cream, LOOK.matte, 6, { s: [1, 1, .614] })
      b.box(.378, .107, .18, x, 1.203, 3.591, door, LOOK.matte, .01)
    }
    b.box(.295, 2.92, .206, e * 3.596, 1.53, -3.605, tan, LOOK.wood, 0)
  }
  b.box(3.105, .004, 2.045, 0, .036, -.3, v % 2 ? 0xc58654 : 0xccb67e, rug, 0)
    .box(2.676, .004, 1.573, 0, .041, -.3, door, rug, 0)
    .box(7.495, .121, .132, 0, 2.958, -3.616, cream, LOOK.wood, 0)
    .cyl(.211, .211, .02, -.171, 1.939, -3.613, amber, LOOK.matte, 16, { rx: quarter })
    .cyl(.022, .022, .471, 0, 2.824, 0, coal, LOOK.metal, 6)
    .cyl(.19, .4, .224, 0, 2.562, 0, door, LOOK.paint, 12)
    .cyl(.383, .35, .044, 0, 2.438, 0, 0xffdb91, LOOK.lamp, 12)
}

export function meetingRoom(b: Batch, v: number) {
  const color = frame(v)
  b.box(13.384, 2.627, .041, 0, 1.39, -5.702, color, LOOK.plaster, 0)
  for (const e of [-1, 1]) {
    b.at(e * 6.671, 0, 0, -e * quarter, () => {
      b.box(11.306, 3.474, .106, 0, 1.869, 0, 0xffedd9, LOOK.plaster, 0)
      for (let j = -2; j <= 2; j++) {
        b.at(-2 * e + 1.084 * j, 1.99, .103, 0, () => print(b, j + v + e + 4), 1.15)
      }
    })
    b.cyl(.17, .17, 11.37, 5.621 * e, 3.373, 0, 0x828d90, LOOK.metal, 9, { rx: quarter })
    for (const z of [-3.716, -.811, 2.106]) {
      const x = e * 2.994
      b.box(3.874, .089, .208, x, 3.15, z, coal, LOOK.metal, 0)
        .box(3.846, .026, .171, x, 3.096, z, 0xfff5c3, LOOK.lamp, 0)
      for (const j of [-1, 1]) b.cyl(.014, .014, .54, x + j * 1.61, 3.437, z, coal, LOOK.metal, 5)
    }
    for (let i = 0; i < 9; i++) b.box(.074, 3.652, .139, e * (3.316 + i * .387), 1.839, -5.62, tan, LOOK.wood, 0)
    b.box(3.131, .013, 3.519, e * 4.031, .028, 2.342, 0x977058, LOOK.matte, 0)
      .box(3.015, .015, 3.399, e * 4.031, .034, 2.342, 0xeebf82, [.9, 0, 0, PATTERN.zigzag], 0)
  }
  b.box(3.178, .008, 5.528, 0, .029, 1.436, color, LOOK.matte, 0)
  for (let i = 0; i < 3; i++) b.at((i - 1) * .936, 1.967, -5.649, 0, () => print(b, i + v + 3))
}

export function loadingBay(b: Batch, v: number) {
  const c = frame(v)
  b.box(13.44, 5.559, .049, 0, 2.837, -5.674, 0x846556, LOOK.brick, 0)
    .box(5.106, 3.77, .084, 0, 1.899, -5.591, 0x697780, LOOK.metal, 0)
    .box(5.33, .31, .271, 0, 3.914, -5.541, c, LOOK.metal, 0)
  for (let i = 0; i < 12; i++) b.box(5.063, .041, .047, 0, .116 + i * .309, -5.537, 0x4b535c, LOOK.metal, 0)
  for (const e of [-1, 1]) {
    b.box(.115, 3.819, .203, e * 2.526, 1.939, -5.54, amber, LOOK.metal, 0)
    b.box(.102, .017, 11.379, e * 2.146, .032, -.05, amber, LOOK.matte, 0)
    b.box(.147, .022, 11.376, e * 2.279, .028, -.05, coal, LOOK.matte, 0)
    b.box(4.134, .728, .062, e * 4.513, 2.217, -5.56, c, LOOK.paint, 0)
    for (let i = 0; i < 5; i++) {
      b.box(1.156, 1.212, .087, e * (.578 + i * 1.156), 4.799, -5.592, 0x87afbd, LOOK.glow, 0)
      b.box(.095, 1.24, .118, e * (.578 + i * 1.156), 4.799, -5.529, coal, LOOK.metal, 0)
    }
    for (const z of [-3.814, 0, 3.814]) {
      b.box(.254, 5.601, .31, e * 6.575, 2.823, z, coal, LOOK.metal, 0)
        .box(.26, 1.13, .32, e * 6.548, .589, z, amber, [.659, .069, 0, PATTERN.stripes], 0)
        .box(6.741, .237, .233, e * 3.342, 5.485, z, coal, LOOK.metal, 0)
        .box(2.711, .202, .182, e * 5.565, 4.609, z, coal, LOOK.metal, 0, { rz: -.662 * e })
        .cyl(.024, .024, .755, e * 3.591, 5.006, z, coal, LOOK.metal, 6)
        .cyl(.151, .426, .264, e * 3.591, 4.61, z, c, LOOK.enamel, 12)
        .cyl(.416, .413, .023, e * 3.591, 4.477, z, 0xffdc92, LOOK.lamp, 12)
    }
    for (let i = -3; i <= 3; i++) {
      b.box(.17, .009, 1.145, e * 4.397 + i * .487, .021, 4.942, 0xe6b04f, LOOK.paint, 0, { ry: e * .58 })
    }
  }
}
