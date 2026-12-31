import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const CREAM = 0xfff1cf, TEAL = 0x176a70, MARIGOLD = 0xf2ad28
const WOOD = 0xb77a43, DECK = 0xc98f53, ROPE = 0xd9c49a
const WARM = 0xfff4d6, RED = 0xf04a38, GREEN = 0x37c97a
const HX = 1.34, HZ = 3.72
const PLAN = (z: number): number => 1.515 * Math.sqrt(Math.max(0, 1 - (z / 4.23) ** 2))

/** 8.7 m open-sided river passenger launch, +Z bow, waterline at y=0. */
export function waterTaxi(b: Batch, draft: boolean): void {
  const seg = draft ? 10 : 24, hull = { s: [HX, 1, HZ] as const }
  b.spin([[0, -.6], [.42, -.58], [.74, -.46], [.94, -.28], [1.04, -.06], [1.075, .06]], 0, 0, 0, TEAL, LOOK.gloss, seg, hull)
  b.spin([[1.075, .06], [1.1, .16], [1.125, .28], [1.14, .39]], 0, 0, 0, CREAM, LOOK.gloss, seg, hull)
  b.spin([[1.13, .34], [1.16, .355], [1.165, .39], [1.145, .425], [1.115, .425]], 0, 0, 0, MARIGOLD, LOOK.gloss, seg, hull)
  b.spin([[0, .35], [1, .35], [1, .39], [0, .39]], 0, 0, 0, DECK, LOOK.wood, draft ? 12 : 28, { s: [1.535, 1, 4.25] })

  const rail = (side: number, z0: number, z1: number): void => {
    const a = PLAN(z0), c = PLAN(z1)
    if (draft) {
      b.box(.06, .06, Math.hypot(c - a, z1 - z0), side * (a + c) / 2, .74, (z0 + z1) / 2, TEAL, LOOK.gloss, 0, { ry: Math.atan2(side * (c - a), z1 - z0) })
      return
    }
    b.pipe([z0, (z0 + z1) / 2, z1].map((z): [number, number, number] => [side * PLAN(z), .74, z]), .032, TEAL, LOOK.gloss, 10)
  }
  const stanchion = (side: number, z: number): void => {
    const x = side * PLAN(z)
    if (draft) b.box(.055, .35, .055, x, .565, z, TEAL, LOOK.gloss, 0)
    else b.cyl(.026, .032, .35, x, .565, z, TEAL, LOOK.gloss, 10)
  }
  for (const side of [-1, 1]) {
    rail(side, -.9, -3.35); rail(side, .9, 3.45)
    for (const z of draft ? [-3.35, -.9, .9, 3.45] : [-3.35, -2.15, -.9, .9, 2.15, 3.45]) stanchion(side, z)
  }
  for (const z of [3.45, -3.35]) {
    const w = 2 * PLAN(z)
    if (draft) b.box(w, .064, .064, 0, .74, z, TEAL, LOOK.gloss, 0)
    else b.cyl(.032, .032, w, 0, .74, z, TEAL, LOOK.gloss, 10, { rz: Math.PI / 2 })
  }

  const canopyPost = (side: number, z: number): void => {
    const x = side * 1.16
    if (draft) { b.box(.08, 1.89, .08, x, 1.335, z, TEAL, LOOK.gloss, 0); return }
    b.cyl(.05, .058, 1.89, x, 1.335, z, TEAL, LOOK.gloss, 12)
    b.cyl(.073, .073, .07, x, .435, z, MARIGOLD, LOOK.gloss, 12)
    b.cyl(.068, .068, .06, x, 2.25, z, MARIGOLD, LOOK.gloss, 12)
  }
  for (const side of [-1, 1]) for (const z of [-1.45, 2.15]) canopyPost(side, z)
  for (const side of [-1, 1]) b.box(.09, .10, 4.25, side * 1.16, 2.31, .35, TEAL, LOOK.gloss, draft ? 0 : .025)
  b.box(2.46, .10, 4.5, 0, 2.40, .4, CREAM, LOOK.gloss, draft ? 0 : .065)
  if (!draft) {
    b.box(1.78, .035, 3.82, 0, 2.46, .4, CREAM, LOOK.gloss, .015)
    for (const z of [-1.45, .4, 2.15]) b.box(2.32, .06, .08, 0, 2.33, z, TEAL, LOOK.gloss, .015)
    for (const side of [-1, 1]) {
      b.box(.045, .13, 4.36, side * 1.21, 2.35, .4, TEAL, LOOK.gloss, .02)
      b.box(.028, .06, 4.38, side * 1.24, 2.30, .4, MARIGOLD, LOOK.gloss, .01)
    }
  }
  if (draft) b.cyl(.04, .04, .08, 0, 2.49, .4, WARM, LOOK.lamp, 6)
  else {
    b.cyl(.022, .026, .06, 0, 2.475, .4, TEAL, LOOK.metal, 8)
    b.ball(.05, 0, 2.48, .4, WARM, LOOK.lamp)
  }

  const bench = (x: number, z: number, len: number, w: number): void => {
    b.box(w, .06, len, x, .80, z, WOOD, LOOK.wood, draft ? 0 : .025)
    if (!draft) b.box(w - .06, .065, len - .08, x, .862, z, MARIGOLD, LOOK.matte, .03)
    for (const e of [-1, 1]) b.box(.09, .40, .10, x, .59, z + e * len * .31, TEAL, LOOK.paint, draft ? 0 : .02)
  }
  for (const side of [-1, 1]) {
    bench(side * .86, 1.95, 1.62, .40)
    bench(side * .86, -1.95, 1.62, .40)
  }
  b.box(1.42, .06, .42, 0, .80, -3.05, WOOD, LOOK.wood, draft ? 0 : .025)
  if (!draft) b.box(1.34, .065, .35, 0, .862, -3.05, MARIGOLD, LOOK.matte, .03)
  for (const e of [-1, 1]) b.box(.10, .40, .34, e * .52, .59, -3.05, TEAL, LOOK.paint, draft ? 0 : .02)

  for (const side of [-1, 1]) for (const z of [-1.3, 1.3]) {
    b.cyl(.085, .072, .36, side * 1.64, .28, z, CREAM, LOOK.rubber, draft ? 6 : 12)
    if (!draft) {
      b.cyl(.087, .087, .05, side * 1.64, .435, z, TEAL, LOOK.rubber, 12)
      b.cyl(.076, .076, .05, side * 1.64, .125, z, TEAL, LOOK.rubber, 12)
      b.pipe([[side * PLAN(z), .75, z], [side * 1.64, .46, z]], .014, ROPE, LOOK.matte, 6)
    }
  }

  if (!draft) {
    for (const side of [-1, 1]) {
      const bx = side * 1.20, cx = side * 1.23
      b.box(.04, .64, .28, bx, 1.42, -1.45, TEAL, LOOK.gloss, .015)
      b.ring(.245, .04, cx, 1.42, -1.45, MARIGOLD, LOOK.gloss, { ry: Math.PI / 2 }, 18)
      for (const [y, z, sy, sz] of [[1.665, -1.45, .075, .10], [1.175, -1.45, .075, .10], [1.42, -1.205, .10, .075], [1.42, -1.695, .10, .075]] as const) {
        b.box(.09, sy, sz, cx, y, z, CREAM, LOOK.gloss, .01)
      }
      b.box(.07, .10, .13, side * 1.20, 1.72, 2.15, TEAL, LOOK.metal, .018)
      b.ball(.042, side * 1.245, 1.72, 2.18, side < 0 ? RED : GREEN, LOOK.lamp)
    }
    b.cyl(.022, .026, .10, 0, .79, -3.35, TEAL, LOOK.metal, 8)
    b.ball(.045, 0, .88, -3.35, WARM, LOOK.lamp)
  }
}
