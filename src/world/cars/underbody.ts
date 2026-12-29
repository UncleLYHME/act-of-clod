import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const FRAME = 0x444453, PRESS = 0x565360, DARK = 0x2a2831, STEEL = 0x8a8482, ZINC = 0xbbb5aa
const across = { rz: Math.PI / 2 }, along = { rx: Math.PI / 2 }

/** The casing, brake lines and suspension live in the same batch as
 * the wings. Crush the pipe with the tail and pull it back on the jig.
 * Heights below are relative to the bottom of the centre floor pan. */
export function underbody(b: Batch, van: boolean, electric: boolean, rear: number, front: number): void {
  const track = van ? .902 : .812
  for (const side of [-1, 1]) {
    const x = side * (van ? .554 : .502)
    b.box(.116, .085, front - rear + .718, x, -.003, .038, FRAME, LOOK.metal)
    b.box(.052, .022, front - rear - .27, x, -.043, .018, DARK, LOOK.rubber)
    for (const z of [rear, front]) {
      // The wishbones meet the inside face of each hub, leaving the
      // moving outer steering joint clear even at full lock.
      const dz = z < 0 ? 1 : -1
      b.box(.104, .068, .51, side * .551, -.029, z + .16 * dz, 0x615b60, LOOK.metal, 0, { ry: -.71 * side * dz })
      b.cyl(.053, .053, .088, x, -.034, z + .296 * dz, DARK, LOOK.rubber, 8)
      b.cyl(.023, .023, .013, x, -.081, z + .296 * dz, ZINC, LOOK.metal, 6)
    }
  }
  // On the hatch the back axle is a pressed twist beam. Delivery vans
  // have a driven rear axle and a casing around the differential.
  b.cyl(.045, .045, 2 * track - .142, 0, -.016, front, FRAME, LOOK.metal, 8, across)
  if (van) {
    b.cyl(.061, .061, 2 * track - .132, 0, -.021, rear, FRAME, LOOK.metal, 10, across)
    b.cyl(.139, .112, .223, 0, -.012, rear, 0x5c575b, LOOK.metal, 12, along)
    b.cyl(.146, .147, .03, 0, -.012, rear - .072, DARK, LOOK.rubber, 12, along)
    if (!electric) {
      b.cyl(.047, .047, front - rear - .516, 0, -.041, -.142, 0x827978, LOOK.metal, 8, along)
      b.cyl(.139, .077, .289, 0, -.022, front - .386, PRESS, LOOK.metal, 8, along)
    }
  } else {
    b.box(1.495, .108, .13, 0, -.001, rear, FRAME, LOOK.metal)
    b.box(1.136, .019, .059, 0, -.057, rear, 0x6b6160, LOOK.metal)
  }
  b.box(.887, .095, .617, 0, -.015, front, PRESS, LOOK.metal)
  for (let j = -2; j <= 2; j++) b.box(.046, .027, .433, j * .122, -.067, front, FRAME, LOOK.metal, 0)
  for (const e of [-1, 1]) {
    b.box(.792, .031, .078, 0, -.063, front + e * .212, DARK, LOOK.rubber)
    for (const side of [-1, 1]) b.cyl(.023, .023, .026, side * .348, -.081, front + e * .212, STEEL, LOOK.metal, 6)
  }
  if (electric) return battery(b)
  const mid = van ? .241 : .014, y = van ? -.017 : .015
  for (const side of [-1, 1]) {
    const x = side < 0 ? -.294 : van ? .405 : .313
    b.box(.07, .031, 1.332, x, -.01, .023, FRAME, LOOK.metal)
    b.box(.026, .029, 1.167, x, -.018, .034, PRESS, LOOK.metal)
  }
  for (const x of [-.399, -.428]) b.box(.014, .027, 1.743, x, -.016, -.062, 0x987461, LOOK.metal)
  // A strapped tank beside the tunnel. The exhaust passes over the
  // rear axle before joining the transverse silencer, clear of the shaft.
  b.box(.283, .101, .847, -.243, -.028, -.12, 0x3b3c46, LOOK.rubber)
  for (const z of [-.371, .131]) b.box(.331, .037, .054, -.243, -.066, z, PRESS, LOOK.metal, 0)
  const can = rear - .301, inlet = van ? .23 : -.031
  b.pipe([[mid, .003, front - .169], [mid, -.092, front - .343], [mid, -.054, .127],
    [mid, -.056, -.299], [inlet + .137, -.047, rear + .354], [inlet, .079, rear + .081],
    [inlet, .079, rear - .083], [inlet, -.035, can]], .032, 0x94847c, LOOK.metal, 18)
  b.cyl(.063, .062, .377, mid, -.066, .314, STEEL, LOOK.metal, 9, along)
  b.cyl(.096, .096, .694, .048, -.018, can, 0x979290, LOOK.metal, 10, { ...across, s: [1, 1, 1.35] })
  for (const side of [-1, 1]) {
    b.cyl(.1, .1, .038, .048 + .271 * side, -.018, can, FRAME, LOOK.metal, 10, { ...across, s: [1, 1, 1.396] })
  }
  b.pipe([[.355, -.023, can], [.485, -.028, can - .022], [.524, y, can - .131], [.524, y, rear - .664]],
    .041, STEEL, LOOK.metal, 8)
}

function battery(b: Batch): void {
  b.box(1.052, .112, 1.694, 0, -.028, 0, FRAME, LOOK.metal)
  for (const side of [-1, 1]) {
    const x = side * .248
    b.box(.451, .063, 1.524, x, -.074, .012, STEEL, LOOK.metal)
    for (let j = -3; j <= 3; j++) b.box(.393, .019, .039, x, -.107, j * .195, 0x686772, LOOK.metal, 0)
    b.pipe([[x, -.054, -.732], [x, -.064, -.917], [x * .76, -.089, -.983], [x * .422, -.062, -1.212]],
      .019, 0xdd6d27, LOOK.rubber, 8)
  }
}
