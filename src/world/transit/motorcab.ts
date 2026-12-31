import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const IVORY = 0xfff0d2, ROOF = 0xf7e7c7
const TEAL = 0x0d515b, TEAL_DARK = 0x08363e, TEAL_LIGHT = 0x176b74
const TANGERINE = 0xf26a2b
const GLASS = 0x235d7c, GLASS_LIGHT = 0x5d9bb7
const GASKET = 0x182a30
const DARK_STEEL = 0x27343a, GUNMETAL = 0x3c4b50
const UNDER = 0x1c272b, STEEL = 0xb3bdb8, CHROME = 0xd7ded8, BRASS = 0xd7a64e
const ROOF_UNIT = 0xd6d1c1, ROOF_BASE = 0x84918d
const WARM = 0xffe5a0, RED = 0xf04a38

const SCREEN_RX = -0.52
const SIDES = [-1, 1] as const
const AXLES = [-2.68, -1.64, 1.64, 2.68] as const
const BOGIES = [-2.16, 2.16] as const
const SALOON_MULLIONS = [-2.58, -1.82, -1.06, -0.30, 0.46] as const
const DOOR_SEAMS = [1.14, 1.75, 2.36] as const
const QZ = Math.PI / 2

/**
 * Sealed scenic electric interurban control coach.
 * Floor y = 0, nose +Z, body 2.52 x 6.80, roof top 2.86,
 * wheel bottoms -0.68, wheel centres x = +/-0.765.
 * Everything, including fittings, stays inside x +/-1.28, z +/-3.42, y -0.68..3.13.
 */
export function motorcab(b: Batch, draft = false): void {
  if (draft) {
    // Simplified silhouette: shell, cab, lamps, ribbon, one seam per side, bogies and wheels.
    b.box(2.50, 1.31, 6.64, 0, .695, -.02, TEAL, LOOK.gloss, .10)
    b.box(2.52, .13, 6.78, 0, 1.36, -.01, TANGERINE, LOOK.gloss, .04)
    b.box(2.48, 1.36, 6.04, 0, 2.10, -.32, IVORY, LOOK.gloss, .10)
    b.box(2.44, .11, 6.26, 0, 2.805, -.23, ROOF, LOOK.gloss, .05)

    b.box(2.22, 1.16, .07, 0, 2.06, 2.97, GASKET, LOOK.rubber, .02, { rx: SCREEN_RX })
    for (const s of SIDES) {
      b.box(.95, 1.00, .092, s * .535, 2.06, 2.97, GLASS, LOOK.gloss, 0, { rx: SCREEN_RX })
      b.box(.17, 1.16, .13, s * 1.12, 2.06, 2.99, IVORY, LOOK.gloss, .04, { rx: SCREEN_RX })
    }
    b.box(.13, 1.16, .14, 0, 2.06, 2.97, IVORY, LOOK.gloss, .02, { rx: SCREEN_RX })
    b.box(2.34, .16, .62, 0, 1.50, 3.045, TEAL, LOOK.gloss, .05)
    b.box(2.34, .16, .085, 0, .25, 3.365, DARK_STEEL, LOOK.metal, .05)
    for (const s of SIDES) b.cyl(.135, .135, .075, s * .86, 1.00, 3.345, WARM, LOOK.lamp, 12, { rx: QZ })
    for (const s of SIDES) {
      b.box(.034, .64, 5.36, s * 1.252, 2.04, -.32, GLASS, LOOK.gloss, .01)
      b.box(.04, .78, .085, s * 1.256, 2.04, -1.45, IVORY, LOOK.gloss, .01)
      b.box(.028, 2.15, .045, s * 1.262, 1.40, 1.75, GASKET, LOOK.rubber, .008)
    }
    b.box(2.08, .16, 6.05, 0, -.02, -.02, UNDER, LOOK.metal, .02)
    for (const z of BOGIES) b.box(1.34, .20, 1.38, 0, -.36, z, DARK_STEEL, LOOK.metal, .04)
    b.box(1.10, .24, 1.92, 0, 2.99, -.55, ROOF_UNIT, LOOK.gloss, .05)
    for (const z of AXLES) for (const s of SIDES) {
      b.cyl(.32, .32, .14, s * .765, -.36, z, DARK_STEEL, LOOK.metal, 14, { rz: QZ })
    }
    return
  }

  // Ivory upper shell, deep petrol lower shell, sill, tangerine waist rail, roof and cab brow.
  b.box(2.50, 1.19, 6.64, 0, .755, -.02, TEAL, LOOK.gloss, .11)
  b.box(2.44, .11, 6.50, 0, .125, -.04, TEAL_DARK, LOOK.gloss, .03)
  b.box(2.52, .13, 6.78, 0, 1.36, -.01, TANGERINE, LOOK.gloss, .045)
  b.box(2.48, 1.36, 6.04, 0, 2.10, -.32, IVORY, LOOK.gloss, .10)
  b.box(2.44, .11, 6.26, 0, 2.805, -.23, ROOF, LOOK.gloss, .05)
  b.box(2.30, .075, .16, 0, 2.705, 2.80, TANGERINE, LOOK.gloss, .03)

  // Slanted two-pane cab windscreen, gasket, centre pillar, corner posts, reflections and wipers.
  b.box(2.22, 1.16, .07, 0, 2.06, 2.97, GASKET, LOOK.rubber, .02, { rx: SCREEN_RX })
  for (const s of SIDES) {
    b.box(.95, 1.00, .092, s * .535, 2.06, 2.97, GLASS, LOOK.gloss, 0, { rx: SCREEN_RX })
    b.box(.075, .68, .012, s * .67, 2.085, 3.013, GLASS_LIGHT, LOOK.gloss, 0, { rx: SCREEN_RX, rz: .28 })
    b.box(.17, 1.16, .13, s * 1.12, 2.06, 2.99, IVORY, LOOK.gloss, .045, { rx: SCREEN_RX })
    b.box(.028, .34, .016, s * .63, 1.842, 3.154, GASKET, LOOK.rubber, .006, { rx: SCREEN_RX, rz: s * -.58 })
  }
  b.box(.13, 1.16, .14, 0, 2.06, 2.97, IVORY, LOOK.gloss, .025, { rx: SCREEN_RX })
  b.box(.04, 1.10, .152, 0, 2.06, 2.97, TANGERINE, LOOK.gloss, .012, { rx: SCREEN_RX })
  b.box(2.34, .16, .62, 0, 1.50, 3.045, TEAL, LOOK.gloss, .05)

  // Front apron: wraparound bumper, centre grille, coupler and ringed headlamps.
  b.box(2.34, .16, .085, 0, .25, 3.365, DARK_STEEL, LOOK.metal, .05)
  b.box(1.50, .032, .092, 0, .293, 3.369, TANGERINE, LOOK.gloss, .012)
  b.box(.18, .12, .12, 0, .115, 3.335, DARK_STEEL, LOOK.metal, .02)
  b.box(.58, .30, .05, 0, .68, 3.32, TEAL_DARK, LOOK.gloss, .04)
  for (const y of [.61, .68, .75] as const) b.box(.46, .026, .035, 0, y, 3.346, STEEL, LOOK.metal, .008)
  for (const s of SIDES) {
    b.box(.22, .20, .09, s * 1.10, .25, 3.362, GUNMETAL, LOOK.metal, .06)
    b.cyl(.17, .17, .08, s * .86, 1.00, 3.315, GASKET, LOOK.rubber, 18, { rx: QZ })
    b.ring(.145, .019, s * .86, 1.00, 3.354, CHROME, LOOK.metal, {}, 18)
    b.cyl(.112, .112, .028, s * .86, 1.00, 3.367, WARM, LOOK.lamp, 16, { rx: QZ })
  }

  // Side passenger ribbon, ivory mullions, sliding double-door seams, handles, track and steps.
  for (const s of SIDES) {
    b.box(.034, .76, 5.46, s * 1.245, 2.04, -.34, GASKET, LOOK.rubber, .02)
    b.box(.034, .64, 5.36, s * 1.252, 2.04, -.32, GLASS, LOOK.gloss, .012)
    b.box(.042, .035, 5.42, s * 1.255, 1.667, -.34, CHROME, LOOK.metal, .01)
    b.box(.032, .036, 5.72, s * 1.246, .56, -.27, TEAL_LIGHT, LOOK.gloss, .012)
    b.box(.032, .036, 5.72, s * 1.246, .80, -.27, TEAL_LIGHT, LOOK.gloss, .012)
    for (const z of SALOON_MULLIONS) b.box(.04, .78, .085, s * 1.256, 2.04, z, IVORY, LOOK.gloss, .012)
    for (const z of DOOR_SEAMS) b.box(.028, 2.15, .045, s * 1.262, 1.40, z, GASKET, LOOK.rubber, .008)
    for (const z of [1.71, 1.79] as const) b.box(.024, .17, .032, s * 1.266, 1.54, z, CHROME, LOOK.metal, .008)
    b.box(.035, .035, 1.26, s * 1.255, 2.47, 1.75, GUNMETAL, LOOK.metal, .01)
    b.box(.13, .055, 1.02, s * 1.21, .075, 1.75, DARK_STEEL, LOOK.metal, .025)
  }

  // Subtle roof HVAC, paired fans, side louvres, conduit and small end vents.
  b.box(1.34, .075, 2.24, 0, 2.8875, -.55, ROOF_BASE, LOOK.paint, .04)
  b.box(1.10, .16, 1.92, 0, 2.995, -.55, ROOF_UNIT, LOOK.gloss, .06)
  for (const s of SIDES) b.box(.025, .055, 1.05, s * .56, 3.01, -.55, GASKET, LOOK.rubber, .008)
  for (const z of [-1.05, -.05] as const) {
    b.cyl(.235, .235, .018, 0, 3.083, z, DARK_STEEL, LOOK.metal, 18)
    b.cyl(.065, .065, .022, 0, 3.088, z, BRASS, LOOK.metal, 10)
  }
  b.box(.12, .05, 1.50, 0, 2.882, 1.30, TEAL_DARK, LOOK.paint, .02)
  b.box(.26, .055, .32, 0, 2.885, 2.05, TEAL_DARK, LOOK.paint, .022)
  b.cyl(.14, .16, .06, 0, 2.89, -2.55, DARK_STEEL, LOOK.metal, 14)
  b.cyl(.18, .18, .02, 0, 2.925, -2.55, TEAL, LOOK.gloss, 14)

  // Rear end: split glass, tail lamps, bumper and a dark lower service panel.
  b.box(1.62, .54, .06, 0, 2.05, -3.335, GASKET, LOOK.rubber, .025)
  b.box(1.48, .40, .06, 0, 2.05, -3.348, GLASS, LOOK.gloss, .02)
  b.box(.06, .44, .075, 0, 2.05, -3.35, IVORY, LOOK.gloss, .018)
  for (const s of SIDES) {
    b.box(.075, .28, .014, s * .34, 2.08, -3.383, GLASS_LIGHT, LOOK.gloss, 0, { rz: .20 })
    b.cyl(.095, .095, .06, s * .86, 1.00, -3.335, GASKET, LOOK.rubber, 16, { rx: QZ })
    b.ring(.078, .012, s * .86, 1.00, -3.371, CHROME, LOOK.metal, {}, 16)
    b.cyl(.062, .062, .024, s * .86, 1.00, -3.375, RED, LOOK.lamp, 14, { rx: QZ })
  }
  b.box(2.28, .14, .08, 0, .25, -3.37, DARK_STEEL, LOOK.metal, .045)
  b.box(1.50, .03, .086, 0, .29, -3.372, TANGERINE, LOOK.gloss, .01)
  b.box(.72, .22, .045, 0, .70, -3.335, TEAL_DARK, LOOK.gloss, .035)

  // Underframe equipment, air reservoirs, bogie frames, springs, axles, wheels and brass hubs.
  b.box(2.08, .19, 6.05, 0, -.025, -.02, UNDER, LOOK.metal, .03)
  b.box(1.16, .25, 1.15, 0, -.20, -.38, 0x2b3a3e, LOOK.metal, .045)
  b.box(.42, .22, .38, 0, -.19, .48, 0x344549, LOOK.metal, .035)
  b.cyl(.12, .12, .96, -.46, -.215, .82, TEAL_DARK, LOOK.metal, 14, { rx: QZ })
  b.cyl(.10, .10, .80, .46, -.215, .82, DARK_STEEL, LOOK.metal, 14, { rx: QZ })
  for (const z of BOGIES) {
    for (const s of SIDES) {
      b.box(.12, .20, 1.38, s * .575, -.40, z, 0x263237, LOOK.metal, .04)
      b.cyl(.10, .10, .21, s * .575, -.19, z, 0x7f8c8b, LOOK.metal, 12)
    }
    b.box(1.16, .14, .38, 0, -.30, z, 0x2f3d41, LOOK.metal, .035)
  }
  for (const z of AXLES) {
    b.cyl(.055, .055, 1.56, 0, -.36, z, 0x1f282c, LOOK.metal, 10, { rz: QZ })
    for (const s of SIDES) {
      b.cyl(.32, .32, .14, s * .765, -.36, z, 0x2a3338, LOOK.metal, 18, { rz: QZ })
      b.cyl(.105, .105, .036, s * .842, -.36, z, BRASS, LOOK.metal, 12, { rz: QZ })
    }
  }
}
