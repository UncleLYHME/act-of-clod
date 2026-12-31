import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

type Finish = readonly [number, number, number, number]

const { PI, sin, cos } = Math
const Q = PI / 2

const CREAM = 0xf4e4c4
const CREAM_LIGHT = 0xfbf1da
const PETROL = 0x143f3b
const GOLD = 0xd9ac4c
const BRASS = 0xc7933e
const BRONZE = 0x8d623c
const BRONZE_DARK = 0x4c3b2c
const RED = 0xc04732
const WARM = 0xffdd96
const TEAL = 0x36a99d
const TEAL_LIGHT = 0x6ad4c4

/** Continuous low trim following the four canopy fascia edges, staying under y=.4. */
function edge(b: Batch, color: number, look: Finish, h: number, d: number, y: number,
  x: number, z: number, lx: number, lz: number): void {
  b.box(lx, h, d, 0, y, z, color, look, 0)
  b.box(lx, h, d, 0, y, -z, color, look, 0)
  b.box(d, h, lz, x, y, 0, color, look, 0)
  b.box(d, h, lz, -x, y, 0, color, look, 0)
}

/** Style 0: 4.8 m stepped, fluted Art Deco cream tower with petrol-green flutes and a golden/teal star finial. */
function deco(b: Batch): void {
  // Low fascia trim ties the beacon to the canopy rim without touching the collider volume.
  edge(b, PETROL, LOOK.paint, .11, .10, .055, 3.47, 3.93, 7.0, 7.84)
  edge(b, GOLD, LOOK.metal, .045, .055, .1325, 3.505, 3.965, 6.84, 7.80)

  // Stepped cream, petrol and gold plinth, all within x +/- .79, z +/- .77.
  b.box(1.58, .20, 1.54, 0, .10, 0, CREAM, LOOK.paint, 0)
  b.box(1.46, .12, 1.42, 0, .26, 0, PETROL, LOOK.paint, 0)
  b.box(1.38, .04, 1.34, 0, .34, 0, GOLD, LOOK.metal, 0)
  b.box(1.28, .18, 1.24, 0, .45, 0, CREAM_LIGHT, LOOK.paint, 0)
  b.box(1.16, .08, 1.12, 0, .58, 0, PETROL, LOOK.paint, 0)

  // Lower shaft: cream core, corner piers, recessed vertical flutes on all four faces.
  b.box(.94, 1.04, .88, 0, 1.14, 0, CREAM, LOOK.paint, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(.105, 1.08, .105, sx * .45, 1.14, sz * .42, CREAM_LIGHT, LOOK.paint, 0)
  }
  for (const e of [-1, 1]) {
    for (const x of [-.26, 0, .26]) {
      const gold = x === 0
      b.box(.10, .88, .035, x, 1.14, e * .458, gold ? GOLD : PETROL, gold ? LOOK.metal : LOOK.paint, 0)
    }
    for (const z of [-.23, 0, .23]) {
      const gold = z === 0
      b.box(.035, .88, .10, e * .488, 1.14, z, gold ? GOLD : PETROL, gold ? LOOK.metal : LOOK.paint, 0)
    }
  }
  b.box(1.03, .055, .98, 0, 1.04, 0, GOLD, LOOK.metal, 0)

  // First setback with deep petrol slab and gold lip.
  b.box(1.16, .12, 1.06, 0, 1.72, 0, PETROL, LOOK.paint, 0)
  b.box(1.21, .045, 1.11, 0, 1.6825, 0, GOLD, LOOK.metal, 0)

  // Middle shaft, smaller and taller-proportioned, with twin gold bands.
  b.box(.78, .92, .72, 0, 2.24, 0, CREAM, LOOK.paint, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(.09, .96, .09, sx * .375, 2.24, sz * .345, CREAM_LIGHT, LOOK.paint, 0)
  }
  for (const e of [-1, 1]) {
    for (const x of [-.21, 0, .21]) {
      const gold = x === 0
      b.box(.08, .78, .032, x, 2.24, e * .376, gold ? GOLD : PETROL, gold ? LOOK.metal : LOOK.paint, 0)
    }
    for (const z of [-.18, 0, .18]) {
      const gold = z === 0
      b.box(.032, .78, .08, e * .406, 2.24, z, gold ? GOLD : PETROL, gold ? LOOK.metal : LOOK.paint, 0)
    }
  }
  b.box(.86, .05, .80, 0, 2.08, 0, GOLD, LOOK.metal, 0)
  b.box(.84, .05, .78, 0, 2.44, 0, RED, LOOK.paint, 0)

  // Second setback with a warm red accent band.
  b.box(.98, .12, .90, 0, 2.76, 0, PETROL, LOOK.paint, 0)
  b.box(1.03, .04, .95, 0, 2.715, 0, RED, LOOK.paint, 0)

  // Upper shaft.
  b.box(.58, .74, .54, 0, 3.19, 0, CREAM, LOOK.paint, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(.075, .78, .075, sx * .2775, 3.19, sz * .2575, CREAM_LIGHT, LOOK.paint, 0)
  }
  for (const e of [-1, 1]) {
    for (const x of [-.15, 0, .15]) {
      const gold = x === 0
      b.box(.065, .62, .028, x, 3.19, e * .285, gold ? GOLD : PETROL, gold ? LOOK.metal : LOOK.paint, 0)
    }
    for (const z of [-.12, 0, .12]) {
      const gold = z === 0
      b.box(.028, .62, .06, e * .302, 3.19, z, gold ? GOLD : PETROL, gold ? LOOK.metal : LOOK.paint, 0)
    }
  }
  b.box(.65, .045, .60, 0, 3.08, 0, GOLD, LOOK.metal, 0)

  // Stepped crown and glowing teal lantern.
  b.box(.78, .13, .72, 0, 3.625, 0, PETROL, LOOK.paint, 0)
  b.box(.84, .04, .78, 0, 3.58, 0, GOLD, LOOK.metal, 0)
  b.box(.56, .13, .50, 0, 3.755, 0, CREAM_LIGHT, LOOK.paint, 0)
  b.box(.48, .04, .44, 0, 3.84, 0, GOLD, LOOK.metal, 0)
  b.box(.40, .11, .36, 0, 3.915, 0, TEAL_LIGHT, LOOK.glow, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(.04, .12, .04, sx * .18, 3.915, sz * .16, GOLD, LOOK.metal, 0)
  }
  b.box(.50, .05, .44, 0, 3.995, 0, GOLD, LOOK.metal, 0)

  // Gold stem and eight-point star: warm glowing cardinal rays, teal diagonal rays and gem.
  b.spin([[.13, 0], [.16, .05], [.11, .09], [.055, .16], [.07, .24], [.10, .30], [.055, .36]],
    0, 4.02, 0, GOLD, LOOK.metal, 8)
  b.gem(.155, 0, 0, 4.46, 0, TEAL_LIGHT, LOOK.lamp, { s: [1, 1, .85] })
  b.cyl(0, .06, .34, 0, 4.63, 0, GOLD, LOOK.lamp, 6)
  b.cyl(0, .06, .34, 0, 4.29, 0, GOLD, LOOK.lamp, 6, { rz: PI })
  b.cyl(0, .06, .33, .165, 4.46, 0, GOLD, LOOK.lamp, 6, { rz: -Q })
  b.cyl(0, .06, .33, -.165, 4.46, 0, GOLD, LOOK.lamp, 6, { rz: Q })
  for (const a of [PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4]) {
    b.cyl(0, .045, .28, cos(a) * .14, 4.46 + sin(a) * .14, 0, TEAL_LIGHT, LOOK.glow, 6, { rz: a - Q })
  }
}

/** Style 1: 2.6 m retro round open-cutout emblem on a turned pedestal, warm red and gold. */
function retro(b: Batch): void {
  edge(b, RED, LOOK.paint, .105, .10, .06, 3.47, 3.93, 7.0, 7.84)
  edge(b, GOLD, LOOK.metal, .045, .055, .135, 3.505, 3.965, 6.84, 7.80)

  // Turned cream base drum with red and gold bands.
  b.spin([[.76, 0], [.76, .16], [.71, .20], [.68, .40], [.62, .44], [.58, .48]],
    0, 0, 0, CREAM, LOOK.paint, 14)
  b.cyl(.775, .775, .10, 0, .07, 0, RED, LOOK.paint, 14)
  b.cyl(.73, .73, .04, 0, .205, 0, GOLD, LOOK.metal, 14)
  b.cyl(.605, .605, .045, 0, .42, 0, RED, LOOK.paint, 14)

  // Flared red foot, gold collars and cream column with petrol-green inlay.
  b.cyl(.27, .40, .20, 0, .58, 0, RED, LOOK.paint, 14)
  b.cyl(.31, .31, .05, 0, .705, 0, GOLD, LOOK.metal, 14)
  b.cyl(.22, .27, .34, 0, .90, 0, CREAM_LIGHT, LOOK.paint, 12)
  b.cyl(.275, .275, .065, 0, 1.1025, 0, GOLD, LOOK.metal, 12)
  for (const e of [-1, 1]) b.box(.13, .27, .045, 0, .93, e * .232, PETROL, LOOK.paint, 0)

  // Stepped retro wings under the roundel.
  b.box(.84, .075, .28, 0, 1.00, 0, CREAM_LIGHT, LOOK.paint, 0)
  b.box(.72, .035, .22, 0, 1.0525, 0, RED, LOOK.paint, 0)
  b.box(.36, .05, .34, 0, 1.095, 0, GOLD, LOOK.metal, 0)

  // Open roundel cutout: chamfered red enamel annulus, gold inner rim, eight-ray sunburst.
  const cy = 1.80
  b.spin([[.615, -.060], [.645, -.085], [.742, -.060], [.750, 0], [.742, .060],
    [.645, .085], [.615, .060], [.615, -.060]], 0, cy, 0, RED, LOOK.paint, 14, { rx: Q })
  b.spin([[.505, -.05], [.63, -.05], [.63, .05], [.505, .05], [.505, -.05]],
    0, cy, 0, GOLD, LOOK.metal, 14, { rx: Q })

  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    b.cyl(0, .05, .26, cos(a) * .34, cy + sin(a) * .34, 0, GOLD, LOOK.glow, 6, { rz: a - Q })
  }
  b.cyl(.225, .225, .15, 0, cy, 0, GOLD, LOOK.metal, 14, { rx: Q })
  for (const e of [-1, 1]) {
    b.cyl(.105, .105, .045, 0, cy, e * .0875, TEAL, LOOK.lamp, 12, { rx: Q })
  }

  // Small faceted gold cap at the apex, total height 2.60.
  b.box(.07, .07, .12, 0, 2.5505, 0, GOLD, LOOK.metal, 0, { rz: PI / 4 })
}

/** Style 2: 1.55 m squat industrial bronze lamp: octagonal flanges, cage ribs and glowing glass cap. */
function lamp(b: Batch): void {
  edge(b, BRONZE_DARK, LOOK.metal, .10, .10, .055, 3.47, 3.93, 7.0, 7.84)
  edge(b, BRASS, LOOK.metal, .04, .055, .125, 3.505, 3.965, 6.84, 7.80)
  for (const x of [-2.55, 0, 2.55]) for (const e of [-1, 1]) {
    b.box(.10, .035, .07, x, .155, e * 3.955, BRASS, LOOK.metal, 0)
  }
  for (const z of [-2.7, 0, 2.7]) for (const e of [-1, 1]) {
    b.box(.07, .035, .10, e * 3.495, .155, z, BRASS, LOOK.metal, 0)
  }

  // Heavy octagonal bronze base flange, stepped drum, brass lip and eight bolt heads.
  b.cyl(.72, .78, .13, 0, .065, 0, BRONZE_DARK, LOOK.metal, 8, { ry: PI / 8 })
  b.cyl(.60, .68, .10, 0, .18, 0, BRONZE, LOOK.metal, 8, { ry: PI / 8 })
  b.cyl(.63, .63, .035, 0, .235, 0, BRASS, LOOK.metal, 8, { ry: PI / 8 })
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    b.box(.07, .07, .07, sin(a) * .70, .145, cos(a) * .70, BRASS, LOOK.metal, 0, { ry: a })
  }

  // Lower drum with wide brass belt.
  b.cyl(.50, .56, .19, 0, .345, 0, BRONZE, LOOK.metal, 12)
  b.cyl(.53, .53, .045, 0, .34, 0, BRASS, LOOK.metal, 12)
  b.cyl(.56, .56, .12, 0, .50, 0, BRONZE, LOOK.metal, 8, { ry: PI / 8 })

  // Main octagonal flange, brass lip and second ring of bolts.
  b.cyl(.68, .68, .08, 0, .60, 0, BRONZE_DARK, LOOK.metal, 8, { ry: PI / 8 })
  b.cyl(.70, .70, .035, 0, .6375, 0, BRASS, LOOK.metal, 8, { ry: PI / 8 })
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    b.box(.065, .07, .065, sin(a) * .615, .665, cos(a) * .615, BRASS, LOOK.metal, 0, { ry: a })
  }

  // Tapered neck, brass collar and eight external cage struts.
  b.cyl(.42, .50, .36, 0, .82, 0, BRONZE, LOOK.metal, 12)
  b.cyl(.435, .435, .055, 0, .84, 0, BRASS, LOOK.metal, 12)
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    b.box(.055, .33, .075, sin(a) * .475, .83, cos(a) * .475, BRONZE_DARK, LOOK.metal, 0, { ry: a })
  }

  // Upper glass seat flange, glass cap, cage ribs and top vent.
  b.cyl(.56, .56, .08, 0, 1.04, 0, BRONZE_DARK, LOOK.metal, 8, { ry: PI / 8 })
  b.cyl(.585, .585, .035, 0, 1.085, 0, BRASS, LOOK.metal, 8, { ry: PI / 8 })
  b.spin([[.37, 0], [.42, .045], [.435, .115], [.40, .185], [.31, .245], [.17, .275], [.025, .28]],
    0, 1.08, 0, WARM, LOOK.lamp, 12)
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    b.box(.05, .28, .05, sin(a) * .465, 1.22, cos(a) * .465, BRONZE_DARK, LOOK.metal, 0, { ry: a })
  }
  b.cyl(.49, .49, .07, 0, 1.395, 0, BRONZE, LOOK.metal, 8, { ry: PI / 8 })
  b.cyl(.515, .515, .03, 0, 1.365, 0, BRASS, LOOK.metal, 8, { ry: PI / 8 })
  b.cyl(.25, .32, .06, 0, 1.46, 0, BRONZE_DARK, LOOK.metal, 10)
  b.cyl(.20, .25, .03, 0, 1.505, 0, BRASS, LOOK.metal, 10)
  b.cyl(0, .095, .03, 0, 1.535, 0, BRASS, LOOK.metal, 8)
}

/** Rooftop beacon for the petrol canopy. style 0 deco, 1 retro roundel, 2 bronze industrial lamp. */
export function beacon(b: Batch, style: number): void {
  if (style === 1) retro(b)
  else if (style === 2) lamp(b)
  else deco(b)
}
