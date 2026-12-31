import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const Q = Math.PI / 2
const TURQUOISE = 0x3fa69d
const PANEL = 0x1b6c70
const DEEP_TEAL = 0x0b353a
const WELL = 0x06171a
const WELL_RIM = 0x114347
const OAK = 0xbe8852
const OAK_DARK = 0x96653c
const IVORY = 0xfff0cf
const BRASS = 0xd0a24f
const GOLD = 0xf2b946
const BOLT = 0x866239
const ROWS = [0, 1, 2, 3, 4, 5]
const COLS = [0, 1, 2, 3, 4, 5, 6]

/**
 * Park carpenters' outdoor four-in-a-row board.
 * Bounds: x +/-2.33, y 0..3.63, z -0.36..0.36, front +z.
 * Well fronts sit at z=0.151 and pushbutton fronts at z=0.36.
 */
export function dropFrame(b: Batch, draft: boolean): void {
  if (draft) {
    b.box(4.12, 2.70, .30, 0, 2.25, -.002, PANEL, LOOK.gloss, 0)
    b.box(.27, 3.02, .36, -2.195, 2.09, 0, TURQUOISE, LOOK.gloss, 0)
    b.box(.27, 3.02, .36, 2.195, 2.09, 0, TURQUOISE, LOOK.gloss, 0)
    b.box(4.66, .03, .44, 0, 3.615, 0, TURQUOISE, LOOK.gloss, 0)
    b.box(4.12, .28, .42, 0, .842, .05, TURQUOISE, LOOK.gloss, 0)
    b.box(3.8, .29, .008, 0, 3.455, .152, DEEP_TEAL, LOOK.gloss, 0)

    b.box(.28, .14, .64, -2.08, .07, -.04, OAK_DARK, LOOK.wood, 0)
    b.box(.28, .14, .64, 2.08, .07, -.04, OAK_DARK, LOOK.wood, 0)
    for (const z of [-.15, .15]) for (const x of [-2.08, 2.08]) b.box(.20, .60, .20, x, .42, z, OAK, LOOK.wood, 0)
    b.box(4.10, .12, .16, 0, .28, 0, OAK, LOOK.wood, 0)
    for (const x of [-1.55, 1.55]) b.box(.10, 1.47, .08, x, .825, -.235, OAK, LOOK.wood, 0, { rx: .089 })

    for (const row of ROWS) for (const col of COLS) {
      const x = (col - 3) * .60, y = 1.18 + row * .39
      b.spin([[.182, 0], [0, 0]], x, y, .151, WELL, LOOK.matte, 6, { rx: Q })
    }
    for (const col of COLS) {
      const x = (col - 3) * .60
      b.spin([[.108, 0], [0, 0]], x, .842, .36, GOLD, LOOK.metal, 6, { rx: Q })
    }
    for (const x of [-2.195, 2.195]) {
      b.cyl(.05, .05, .018, x, .86, .189, BOLT, LOOK.metal, 4, { rx: Q })
      b.cyl(.05, .05, .018, x, 2.08, .189, BOLT, LOOK.metal, 4, { rx: Q })
    }
    return
  }

  // Solid painted panel behind every well, with the clear dark headline strip proud of it.
  b.box(4.12, 2.70, .30, 0, 2.25, -.002, PANEL, LOOK.gloss, 0)
  b.box(3.8, .29, .008, 0, 3.455, .152, DEEP_TEAL, LOOK.gloss, 0)

  // Thick turquoise frame, rounded into the weather, and a cap beam across the top.
  for (const x of [-2.195, 2.195]) b.box(.27, 3.02, .36, x, 2.09, 0, TURQUOISE, LOOK.gloss, .025)
  b.box(4.66, .03, .44, 0, 3.615, 0, TURQUOISE, LOOK.gloss, 0)
  b.box(3.72, .012, .012, 0, 3.61, .226, IVORY, LOOK.gloss, 0)

  // Button rail, with brass end plates and ivory inner pin stripes.
  b.box(4.12, .28, .42, 0, .842, .05, TURQUOISE, LOOK.gloss, .025)
  for (const x of [-2.002, 2.002]) b.box(.05, .22, .014, x, .842, .265, BRASS, LOOK.metal, 0)
  for (const x of [-2.025, 2.025]) b.box(.032, 2.30, .010, x, 2.14, .153, IVORY, LOOK.gloss, 0)

  // Warm oak sled feet, legs, stretcher and rear brace.
  for (const x of [-2.08, 2.08]) b.box(.28, .14, .64, x, .07, -.04, OAK_DARK, LOOK.wood, .03)
  for (const x of [-2.08, 2.08]) for (const z of [-.15, .15]) b.box(.20, .60, .20, x, .42, z, OAK, LOOK.wood, .02)
  b.box(4.10, .12, .16, 0, .28, 0, OAK, LOOK.wood, 0)
  for (const x of [-1.55, 1.55]) b.box(.10, 1.47, .08, x, .825, -.235, OAK, LOOK.wood, 0, { rx: .089 })

  // Brushed brass bands, ivory outer pin stripes and domed bolt caps on the stiles.
  for (const x of [-2.195, 2.195]) {
    b.box(.27, .055, .016, x, .63, .188, BRASS, LOOK.metal, 0)
    b.box(.27, .055, .016, x, 3.545, .188, BRASS, LOOK.metal, 0)
    b.box(.022, 2.72, .010, x + Math.sign(x) * .073, 2.07, .185, IVORY, LOOK.gloss, 0)
    for (const y of [.85, 2.08, 3.38]) b.cyl(.05, .05, .018, x, y, .189, BOLT, LOOK.metal, 12, { rx: Q })
  }
  for (const x of [-2.08, 2.08]) b.cyl(.036, .036, .016, x, .30, .258, BOLT, LOOK.metal, 10, { rx: Q })

  // Forty two circular wells, each set in a shallow painted rim.
  for (const row of ROWS) for (const col of COLS) {
    const x = (col - 3) * .60, y = 1.18 + row * .39
    b.spin([[.196, 0], [0, 0]], x, y, .1495, WELL_RIM, LOOK.gloss, 14, { rx: Q })
    b.spin([[.182, 0], [0, 0]], x, y, .151, WELL, LOOK.matte, 14, { rx: Q })
  }

  // The numbered guides sit below their matching columns.
  for (const col of COLS) {
    const x = (col - 3) * .60
    b.cyl(.132, .140, .052, x, .842, .285, BRASS, LOOK.metal, 16, { rx: Q })
    b.cyl(.108, .104, .054, x, .842, .333, GOLD, LOOK.metal, 16, { rx: Q })
  }
}

/**
 * One round playing piece centred at the origin, facing +z.
 * Radius 0.166, depth 0.030, light inset ring and centre pip.
 */
export function dropCounter(b: Batch, color: number): void {
  b.cyl(.166, .166, .028, 0, 0, 0, color, LOOK.gloss, 14, { rx: Q })
  b.spin([[.138, 0], [0, 0]], 0, 0, .0147, IVORY, LOOK.gloss, 12, { rx: Q })
  b.spin([[.116, 0], [0, 0]], 0, 0, .0153, color, LOOK.gloss, 12, { rx: Q })
  b.spin([[.028, 0], [0, 0]], 0, 0, .0159, IVORY, LOOK.gloss, 8, { rx: Q })
}

/** The reverse faces Alder. A little sunset and a painted river
 * bridge identify the square from the opposite pavement. */
export function bridgePrint(b: Batch) {
  b.box(4, 2.49, .071, 0, 2.247, -.23, IVORY, LOOK.paint, 0)
    .box(3.91, 2.407, .04, 0, 2.247, -.258, 0xef845f, LOOK.matte, 0)
    .cyl(.571, .571, .024, .511, 2.232, -.28, 0xffd37b, LOOK.matte, 24, { rx: Q })
  for (let i = 0; i < 14; i++) {
    const h = .237 + Math.abs(Math.cos(i * 1.953)) ** 3 * .913
    b.box(.272, h, .017, (i - 6.5) * .276, 1.554 + h / 2, -.297, i % 2 ? 0xac5161 : 0xaf5067, LOOK.matte, 0)
  }
  b.box(3.92, .52, .024, 0, 1.308, -.304, 0x22777f, LOOK.matte, 0)
    .box(3.93, .125, .026, 0, 1.675, -.323, DEEP_TEAL, LOOK.matte, 0)
    .box(2.94, .055, .03, 0, 2.268, -.323, DEEP_TEAL, LOOK.matte, 0)
  for (const e of [-1, 1]) b.box(.165, .403, .024, 1.518 * e, 1.448, -.324, DEEP_TEAL, LOOK.matte, 0)
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * .292
    const end = i === 0 || i === 11
    b.box(.056, .65, .027, x, 1.983, -.32, DEEP_TEAL, LOOK.matte, 0, { rz: (i % 2 ? 1 : -1) * .484 })
    if (!end) b.box(.188, .04, .024, x, 1.21 + i % 3 * .09, -.331, TURQUOISE, LOOK.matte, 0)
  }
}
