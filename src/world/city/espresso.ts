import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const Q = Math.PI / 2
const WALNUT = [0x6d422b, 0x7d4e34, 0x5d3826, 0x87573a] as const
const BRICK = 0xb93b2c, DARK = 0x252a2e, BRASS = 0xd8a64b
const CREAM = 0xf0e6d1, TEAL = 0x2f7e7a, GOLD = 0xd7a23a, PALE = 0xd8d1c3

// Tray at .975 m. Leave the gap at (0, .47) clear up to the
// spout tip at 1.25 m for the cup and the stream of coffee.
export function coffeeBar(b: Batch, draft: boolean): void {
  if (draft) {
    // 9 primitives: chunky counter, walnut apron, red machine, tray, spout, wand, till, button.
    b.box(3.8, .08, 1.22, 0, .92, 0, PALE, LOOK.metal, .03)
    b.box(3.64, .88, 1.06, 0, .44, 0, DARK, LOOK.metal, .02)
    b.box(3.76, .30, .07, 0, .73, .575, WALNUT[1], LOOK.wood, .015)
    b.box(1.10, .52, .38, 0, 1.22, .12, BRICK, LOOK.gloss, .05)
    b.box(.66, .05, .26, 0, .95, .47, 0x2c3034, LOOK.metal, .018)
    b.cyl(.14, .018, .23, 0, 1.365, .47, BRASS, LOOK.metal, 10)
    b.pipe([[-.46, 1.39, .29], [-.62, 1.37, .37], [-.67, 1.22, .45], [-.64, 1.06, .50]], .016, BRASS, LOOK.metal, 12)
    b.box(.44, .36, .06, 1.38, 1.14, .17, 0xa5dcd2, LOOK.glow, .03, { rx: -.32 })
    b.cyl(.034, .034, .03, .24, 1.34, .50, 0x5fe089, LOOK.lamp, 10, { rx: Q })
    return
  }

  // Counter: dark metal base, pale brushed top at y=.96, horizontal walnut slats.
  b.box(3.56, .10, 1.02, 0, .05, 0, 0x15191c, LOOK.matte, .015)
  b.box(3.68, .79, 1.08, 0, .485, 0, DARK, LOOK.metal, .025)
  b.box(3.8, .08, 1.22, 0, .92, 0, PALE, LOOK.metal, .03)
  for (let i = 0; i < 4; i++) b.box(3.76, .058, .07, 0, .63 + i * .07, .575, WALNUT[i]!, LOOK.wood, .012)
  for (const e of [-1, 1]) b.box(.06, .47, 1.02, e * 1.86, .635, 0, WALNUT[1], LOOK.wood, .018)
  b.cyl(.018, .018, 3.4, 0, .53, .585, BRASS, LOOK.metal, 12, { rz: Q })

  // Recessed drip tray: plate top y=.975, raised rims kept outside the .145 cup radius.
  b.box(.66, .05, .26, 0, .95, .47, 0x2c3034, LOOK.metal, .018)
  b.box(.78, .04, .04, 0, .985, .30, 0x3a3e43, LOOK.metal, .012)
  for (const e of [-1, 1]) b.box(.04, .04, .28, e * .37, .985, .46, 0x3a3e43, LOOK.metal, .012)

  // Retro brick-red machine, stepped top and brass rail.
  b.box(1.14, .07, .38, 0, .995, .125, 0x24282c, LOOK.metal, .02)
  b.box(1.10, .38, .36, 0, 1.21, .12, BRICK, LOOK.gloss, .055)
  b.box(1.10, .14, .34, 0, 1.44, .10, BRICK, LOOK.gloss, .035)
  b.box(1.02, .025, .30, 0, 1.5225, .10, DARK, LOOK.metal, .01)
  b.pipe([[-.48, 1.535, .20], [-.48, 1.595, .20], [.48, 1.595, .20], [.48, 1.535, .20]], .012, BRASS, LOOK.metal, 14)
  b.box(1.085, .022, .028, 0, 1.385, .295, BRASS, LOOK.metal, .006)

  // Group head, brass ring and the single downward brew spout at the exact anchor.
  b.cyl(.075, .075, .16, 0, 1.355, .39, DARK, LOOK.metal, 14, { rx: Q })
  b.cyl(.086, .086, .022, 0, 1.355, .462, BRASS, LOOK.metal, 16, { rx: Q })
  b.cyl(.024, .016, .09, 0, 1.295, .47, BRASS, LOOK.metal, 10)

  // Pressure dial: brass rim, cream face, dark needle and hub.
  b.cyl(.08, .08, .04, -.35, 1.32, .31, BRASS, LOOK.metal, 16, { rx: Q })
  b.cyl(.061, .061, .01, -.35, 1.32, .33, 0xf4ecd9, LOOK.gloss, 16, { rx: Q })
  b.box(.009, .05, .006, -.357, 1.333, .338, 0x23211d, LOOK.matte, .002, { rz: .55 })
  b.cyl(.012, .012, .012, -.35, 1.32, .343, BRASS, LOOK.metal, 8, { rx: Q })

  // Dark knobs with brass pointers.
  for (const e of [-1, 1]) {
    b.cyl(.052, .052, .04, e * .37, 1.13, .322, 0x23272b, LOOK.gloss, 12, { rx: Q })
    b.box(.010, .05, .008, e * .37, 1.13, .345, BRASS, LOOK.metal, .002, { rz: e * .5 })
  }

  // Control pod and green start button; button centre is exactly (.24, 1.34, .50).
  b.box(.34, .18, .19, .33, 1.32, .395, 0x24292e, LOOK.metal, .022)
  b.cyl(.030, .030, .03, .24, 1.34, .50, 0x55d67a, LOOK.lamp, 12, { rx: Q })
  b.ring(.038, .006, .24, 1.34, .496, BRASS, LOOK.metal, {}, 16)
  b.cyl(.011, .011, .016, .43, 1.34, .496, 0xffb347, LOOK.lamp, 8, { rx: Q })

  // Brass steam wand and dark nozzle on the left.
  b.pipe([[-.47, 1.39, .29], [-.62, 1.38, .36], [-.67, 1.23, .44], [-.64, 1.06, .50]], .013, BRASS, LOOK.metal, 18)
  b.cyl(.020, .014, .07, -.64, 1.035, .50, 0x292d31, LOOK.metal, 10)

  // One cup warming on the machine top.
  b.cyl(.064, .046, .08, -.32, 1.575, .08, CREAM, LOOK.gloss, 14)
  b.ring(.026, .007, -.238, 1.586, .08, CREAM, LOOK.gloss, {}, 14)

  // Stack of four nested cups on a saucer, left end of counter.
  b.cyl(.105, .085, .018, -1.38, .969, .08, 0xe9dfca, LOOK.gloss, 16)
  const cupColours = [CREAM, TEAL, CREAM, GOLD] as const
  for (let i = 0; i < 4; i++) b.cyl(.074, .050, .09, -1.38, 1.023 + i * .054, .08, cupColours[i]!, LOOK.gloss, 14)
  b.ring(.028, .008, -1.302, 1.197, .08, GOLD, LOOK.gloss, {}, 14)

  // Useful till on the right: drawer, neck, tilted housing and glowing screen.
  b.box(.46, .12, .34, 1.38, 1.02, .12, 0x2c3137, LOOK.metal, .025)
  b.box(.18, .022, .025, 1.38, 1.02, .298, BRASS, LOOK.metal, .008)
  b.box(.09, .16, .08, 1.38, 1.15, .10, 0x23282d, LOOK.metal, .02)
  b.box(.44, .28, .055, 1.38, 1.31, .16, 0x20252a, LOOK.gloss, .025, { rx: -.32 })
  b.box(.36, .20, .012, 1.38, 1.321, .193, 0xa8dfd4, LOOK.glow, .004, { rx: -.32 })
  b.box(.26, .022, .006, 1.38, 1.383, .182, 0xf6efe0, LOOK.matte, .002, { rx: -.32 })
  b.box(.17, .018, .006, 1.335, 1.300, .209, 0x2f7a76, LOOK.matte, .002, { rx: -.32 })
  b.box(.07, .018, .006, 1.445, 1.300, .209, GOLD, LOOK.matte, .002, { rx: -.32 })
}
