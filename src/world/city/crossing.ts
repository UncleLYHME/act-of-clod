import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const Q = Math.PI / 2

const DARK = 0x222a2e, DARK_HI = 0x354147, DARKER = 0x141a1d
const YELLOW = 0xf2b52e, BUTTON = 0xffc83a, RELIEF = 0xffe7a0
const BOLT = 0x8f9ba0, OUTLINE = 0x36454b
const WHITE = 0xf1fff5, RED = 0xff392c, AMBER = 0xffb42b

const HEAD_Y = 2.10, LENS_Y = 2.085, ICON_Z = .2285, ICON_D = .016
const WAIT_Y = 2.371, WAIT_Z = .2195
const BUTTON_Y = 1.12

// Tapered cast shoe and capped shaft, both bolted to the base plate.
const FOOT: readonly (readonly [number, number])[] = [
  [.188, .045], [.19, .062], [.162, .10], [.122, .16], [.098, .24], [.09, .30],
]
const SHAFT: readonly (readonly [number, number])[] = [
  [.092, .22], [.091, .38], [.084, .58], [.074, 1.02], [.073, 1.72],
  [.071, 2.06], [.073, 2.36], [.065, 2.50], [.05, 2.555], [.028, 2.575], [0, 2.58],
]

/** The face looks along +Z, with the push button on the back at a height of 1.12 m. */
export function crosswalk(b: Batch, draft: boolean): void {
  if (draft) {
    // 0.42 m square base plate and four 36 mm anchor heads.
    b.box(.42, .045, .42, 0, .0225, 0, DARK, LOOK.metal, 0)
    for (const x of [-.15, .15]) for (const z of [-.15, .15])
      b.cyl(.018, .018, .016, x, .06, z, BOLT, LOOK.metal, 4)
    b.cyl(.158, .19, .08, 0, .085, 0, DARK, LOOK.metal, 6)
    b.cyl(.07, .094, 2.30, 0, 1.37, 0, DARK, LOOK.metal, 6)
    b.cyl(0, .07, .06, 0, 2.55, 0, DARK, LOOK.metal, 6)

    // Bracket, yellow head, dark gasket/display and rain visor.
    b.box(.20, .34, .09, 0, HEAD_Y, .04, DARK_HI, LOOK.metal, 0)
    b.box(.43, .61, .055, 0, HEAD_Y, .0825, DARK, LOOK.metal, 0)
    b.box(.46, .64, .105, 0, HEAD_Y, .1425, YELLOW, LOOK.gloss, 0)
    b.box(.355, .485, .028, 0, LENS_Y, .192, DARKER, LOOK.rubber, 0)
    b.box(.32, .45, .020, 0, LENS_Y, .210, 0x080d0f, LOOK.gloss, 0)
    b.box(.48, .032, .15, 0, 2.424, .225, DARK_HI, LOOK.metal, 0, { rx: .12 })
    b.cyl(.039, .039, .016, 0, WAIT_Y, .198, DARK, LOOK.metal, 6, { rx: Q })
    b.cyl(.028, .028, .008, 0, WAIT_Y, .210, 0x2b1a08, LOOK.gloss, 6, { rx: Q })

    // Rear button shell, yellow dial, cap, arrow and tactile cone.
    b.cyl(.089, .089, .06, 0, BUTTON_Y, 0, DARK_HI, LOOK.metal, 6)
    b.box(.19, .30, .105, 0, BUTTON_Y, -.125, DARK, LOOK.metal, 0)
    b.box(.165, .265, .022, 0, BUTTON_Y, -.187, DARK_HI, LOOK.metal, 0)
    b.cyl(.09, .084, .026, 0, BUTTON_Y, -.207, YELLOW, LOOK.gloss, 8, { rx: Q })
    b.cyl(.054, .046, .022, 0, BUTTON_Y, -.237, BUTTON, LOOK.gloss, 8, { rx: Q })
    b.box(.03, .009, .008, -.012, BUTTON_Y, -.251, RELIEF, LOOK.gloss, 0)
    b.box(.02, .02, .008, .015, BUTTON_Y, -.251, RELIEF, LOOK.gloss, 0, { rz: Math.PI / 4 })
    b.box(.065, .05, .055, 0, .965, -.155, DARK_HI, LOOK.metal, 0)
    b.cyl(.034, .016, .07, 0, .955, -.205, BUTTON, LOOK.gloss, 8, { rx: Q })
    return
  }

  // Cast base plate: washers and six-sided anchor heads at the corners.
  b.box(.42, .045, .42, 0, .0225, 0, DARK, LOOK.metal, .014)
  for (const x of [-.15, .15]) for (const z of [-.15, .15]) {
    b.cyl(.032, .032, .008, x, .049, z, BOLT, LOOK.metal, 10)
    b.cyl(.016, .019, .018, x, .06, z, BOLT, LOOK.metal, 6)
  }

  // Tapered foot, ringed collars and capped main shaft.
  b.spin(FOOT, 0, 0, 0, DARK, LOOK.metal, 12)
  b.spin(SHAFT, 0, 0, 0, DARK, LOOK.metal, 12)
  b.cyl(.101, .108, .045, 0, .315, 0, DARK_HI, LOOK.metal, 12)
  b.cyl(.083, .083, .03, 0, 1.36, 0, DARK_HI, LOOK.metal, 12)
  for (const y of [1.89, 2.31]) b.cyl(.085, .085, .055, 0, y, 0, DARK_HI, LOOK.metal, 12)

  // Rear bracket, dark mounting pan and high-visibility yellow shell.
  b.box(.20, .34, .09, 0, HEAD_Y, .04, DARK_HI, LOOK.metal, .014)
  b.box(.43, .61, .055, 0, HEAD_Y, .0825, DARK, LOOK.metal, .016)
  b.box(.46, .64, .105, 0, HEAD_Y, .1425, YELLOW, LOOK.gloss, .03)

  // Rubber gasket and recessed, almost black signal glass.
  b.box(.355, .485, .028, 0, LENS_Y, .192, DARKER, LOOK.rubber, .012)
  b.box(.32, .45, .020, 0, LENS_Y, .210, 0x080d0f, LOOK.gloss, .008)

  // Unlit raised outline framing the display, clear of the active icon area.
  for (const e of [-1, 1]) {
    b.box(.316, .007, .006, 0, LENS_Y + e * .219, .222, OUTLINE, LOOK.matte, 0)
    b.box(.007, .43, .006, e * .153, LENS_Y, .222, OUTLINE, LOOK.matte, 0)
  }

  // Four bezel bolts, a small ambient-light eye and the waiting-lamp socket.
  for (const x of [-.188, .188]) for (const e of [-1, 1])
    b.cyl(.011, .014, .014, x, HEAD_Y + e * .276, .198, BOLT, LOOK.metal, 6, { rx: Q })
  b.cyl(.013, .015, .012, 0, 1.811, .198, DARKER, LOOK.gloss, 10, { rx: Q })
  b.cyl(.039, .039, .016, 0, WAIT_Y, .198, DARK, LOOK.metal, 12, { rx: Q })
  b.cyl(.028, .028, .008, 0, WAIT_Y, .210, 0x2b1a08, LOOK.gloss, 12, { rx: Q })

  // Sloping rain visor over the complete face.
  b.box(.48, .032, .15, 0, 2.424, .225, DARK_HI, LOOK.metal, .012, { rx: .12 })

  // Rear request-button assembly: pole clamp, mounting boss and cast body.
  b.cyl(.089, .089, .06, 0, BUTTON_Y, 0, DARK_HI, LOOK.metal, 12)
  b.box(.15, .20, .045, 0, BUTTON_Y, -.062, DARK, LOOK.metal, .01)
  b.box(.19, .30, .105, 0, BUTTON_Y, -.125, DARK, LOOK.metal, .026)
  b.box(.165, .265, .022, 0, BUTTON_Y, -.187, DARK_HI, LOOK.metal, .018)

  // Yellow dial, rubber seat, dished yellow push cap and raised tactile ring.
  b.cyl(.09, .084, .026, 0, BUTTON_Y, -.207, YELLOW, LOOK.gloss, 18, { rx: Q })
  b.cyl(.063, .063, .010, 0, BUTTON_Y, -.223, DARKER, LOOK.rubber, 16, { rx: Q })
  b.cyl(.054, .046, .022, 0, BUTTON_Y, -.237, BUTTON, LOOK.gloss, 18, { rx: Q })
  b.ring(.072, .0045, 0, BUTTON_Y, -.222, RELIEF, LOOK.gloss, {}, 18)

  // Raised right-pointing tactile arrow on the cap, plus a two-by-three Braille cell.
  b.box(.03, .009, .008, -.012, BUTTON_Y, -.251, RELIEF, LOOK.gloss, .002)
  b.box(.02, .02, .008, .015, BUTTON_Y, -.251, RELIEF, LOOK.gloss, .002, { rz: Math.PI / 4 })
  for (const x of [-.011, .011]) for (const y of [1.214, 1.226, 1.238])
    b.ball(.0055, x, y, -.201, RELIEF, LOOK.gloss)
  for (const x of [-.067, .067]) for (const y of [1.008, 1.232])
    b.cyl(.007, .007, .007, x, y, -.2, BOLT, LOOK.metal, 6, { rx: Q })

  // Tactile cone under the button body, with a raised collar.
  b.box(.065, .05, .055, 0, .965, -.155, DARK_HI, LOOK.metal, .012)
  b.cyl(.036, .017, .075, 0, .955, -.205, BUTTON, LOOK.gloss, 12, { rx: Q })
  b.ring(.031, .004, 0, .955, -.196, RELIEF, LOOK.gloss, {}, 12)
}

/** Show a white walking figure or a red raised palm through the glass. */
export function walkLight(b: Batch, walk: boolean): void {
  if (walk) {
    const c = WHITE, y = LENS_Y, z = ICON_Z, d = ICON_D
    const limb = (w: number, h: number, x: number, oy: number, rz: number) =>
      b.box(w, h, d, x, y + oy, z, c, LOOK.lamp, .004, { rz })

    // Flat disc head, leaning torso, pelvis and swinging arms.
    b.cyl(.032, .034, d, .034, y + .108, z, c, LOOK.lamp, 12, { rx: Q })
    limb(.054, .128, -.008, .027, -.22)
    limb(.064, .032, -.022, -.044, -.10)
    limb(.032, .062, -.036, .053, -.90)
    limb(.029, .052, -.0765, .0165, -.76)
    b.cyl(.016, .017, d, -.098, y - .005, z, c, LOOK.lamp, 8, { rx: Q })
    limb(.032, .054, .015, .055, .90)
    limb(.028, .048, .050, .056, -.70)
    b.cyl(.015, .016, d, .070, y + .079, z, c, LOOK.lamp, 8, { rx: Q })

    // Forward leading leg and trailing leg with heel lifted.
    limb(.040, .056, .017, -.061, .75)
    limb(.034, .062, .049, -.107, .36)
    limb(.058, .022, .080, -.142, -.08)
    limb(.040, .050, -.045, -.0615, -.524)
    limb(.034, .050, -.074, -.102, -.727)
    limb(.052, .022, -.101, -.127, .55)
    return
  }

  // Red raised palm: wrist, rounded palm, four fanned fingers and a thumb.
  const c = RED, y = LENS_Y, z = ICON_Z, d = ICON_D, dx = .020
  const part = (w: number, h: number, x: number, oy: number, rz = 0, bev = .006) =>
    b.box(w, h, d, x + dx, y + oy, z, c, LOOK.lamp, bev, { rz })
  part(.068, .068, 0, -.094, 0, .009)
  part(.112, .112, 0, -.010, 0, .014)
  part(.030, .080, -.073, .016, .66, .008)
  part(.025, .104, -.043, .082, .09)
  part(.026, .118, -.013, .089, .025)
  part(.025, .110, .017, .085, -.02)
  part(.023, .088, .046, .074, -.10)
}

/** Small amber waiting indicator, in front of the unlit socket above the display. */
export function waitingLight(b: Batch): void {
  b.cyl(.028, .028, .010, 0, WAIT_Y, WAIT_Z, AMBER, LOOK.lamp, 12, { rx: Q })
}
