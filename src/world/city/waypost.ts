import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const Q = Math.PI / 2

const TIMBER = 0x7d5738
const CEDAR = 0xb9703f
const STEEL = 0x4d585d
const STEEL_D = 0x363f43
const BRASS = 0xc9a04f
const GREEN = 0x1b4937
const CREAM = 0xf2e4c6

const box = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, color: number, look: Look): void => {
  b.box(w, h, d, x, y, z, color, look, 0)
}

const BOARD_Y = [2.61, 2.16] as const

// Turned timber post between the steel shoe and the cedar neck.
const POST: readonly (readonly [number, number])[] = [
  [.112, .30], [.108, .40], [.078, .64], [.082, 2.82], [.086, 2.94],
]

// Cast steel shoe seated on its square base plate.
const SHOE: readonly (readonly [number, number])[] = [
  [.185, .055], [.185, .095], [.145, .135], [.124, .315],
]

// Cedar collars close onto both neighbouring profiles.
const FOOT_COLLAR: readonly (readonly [number, number])[] = [
  [.124, .315], [.146, .336], [.146, .383], [.108, .405],
]

const NECK_COLLAR: readonly (readonly [number, number])[] = [
  [.084, 2.855], [.160, 2.885], [.160, 2.920], [.125, 2.950],
]

// Closed cream cap: flat underside, chamfered eave and bell-cast peak.
const CAP: readonly (readonly [number, number])[] = [
  [0, 2.945], [.315, 2.945], [.345, 2.975], [.300, 3.035],
  [.205, 3.095], [.10, 3.15], [0, 3.19],
]

/**
 * Vintage parks wayfinding post, foot y=0, top y=3.19.
 * The cap projects .345 m, the boards .151 m, the rivets .162 m.
 * Two 2.49 x .43 m boards, centres y=2.61 and 2.16. Each has a cedar
 * frame 8 mm proud of its green field (field faces z +/-0.143, frame
 * faces z +/-0.151). Clear text/arrow rectangles at z +/-0.151 are
 * x +/-1.12 and y centre +/-0.1775, inside the 2.39 x .366 m openings.
 */
export function waypost(b: Batch): void {
  // Steel foot: square sole plate and faceted cast socket.
  box(b, .38, .055, .38, 0, .0275, 0, STEEL_D, LOOK.metal)
  b.spin(SHOE, 0, 0, 0, STEEL, LOOK.metal, 8)

  // Single timber post, with a cedar collar over the shoe.
  b.spin(POST, 0, 0, 0, TIMBER, LOOK.wood, 10)
  b.spin(FOOT_COLLAR, 0, 0, 0, CEDAR, LOOK.wood, 8)

  // Two framed green boards: recessed field and four slim cedar rails.
  for (const y of BOARD_Y) {
    box(b, 2.39, .366, .286, 0, y, 0, GREEN, LOOK.gloss)
    for (const e of [-1, 1]) {
      box(b, .05, .43, .302, e * 1.22, y, 0, CEDAR, LOOK.wood)
      box(b, 2.39, .032, .302, 0, y + e * .199, 0, CEDAR, LOOK.wood)
    }
    for (const z of [-1, 1]) {
      for (const x of [-1, 1]) {
        b.cyl(.017, .017, .012, x * 1.22, y, z * .156, BRASS, LOOK.metal, 5, { rx: z * Q })
      }
    }
  }

  // Cedar neck, then the closed cream peaked cap.
  b.spin(NECK_COLLAR, 0, 0, 0, CEDAR, LOOK.wood, 8)
  b.spin(CAP, 0, 0, 0, CREAM, LOOK.paint, 10)
}
