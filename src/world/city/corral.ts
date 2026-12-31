import { RingGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const { PI } = Math
const YELLOW = 0xf4c430, TIRE = 0x23262b, METAL = 0xaeb8bd, DARK = 0x4a5056
const SADDLE = 0x6d412a, BASKET = 0x9a5e34
const BIKES = [
  { x: -1.12, color: 0xe94b43, kind: 0 },
  { x: 0, color: 0x18b5ac, kind: 1 },
  { x: 1.12, color: 0x7d5be6, kind: 2 },
] as const

function rod(b: Batch, x: number, y0: number, z0: number, y1: number, z1: number, w: number, color: number, look: Look = LOOK.paint) {
  const dy = y1 - y0, dz = z1 - z0
  b.box(w, Math.hypot(dy, dz), w, x, (y0 + y1) / 2, (z0 + z1) / 2, color, look, 0, { rx: Math.atan2(dz, dy) })
}

const tyre = new RingGeometry(.25, .33, 9)

function wheel(b: Batch, x: number, z: number, draft: boolean) {
  if (draft) {
    for (const e of [-1, 1]) b.put(tyre, TIRE, LOOK.rubber, x, .33, z, { ry: e * PI / 2 })
    return
  }
  b.ring(.294, .036, x, .33, z, TIRE, LOOK.rubber, { ry: PI / 2 }, 14)
  b.ring(.252, .013, x, .33, z, METAL, LOOK.metal, { ry: PI / 2 }, 10)
  for (let i = 0; i < 4; i++) b.box(.008, .50, .008, x, .33, z, 0xb9c2c7, LOOK.metal, 0, { rx: i * PI / 4 })
  b.cyl(.034, .034, .12, x, .33, z, METAL, LOOK.metal, 8, { rz: PI / 2 })
}

function basket(b: Batch, cx: number) {
  const y = .895, z = -.66
  b.box(.34, .018, .25, cx, .795, z, BASKET, LOOK.matte, 0)
  for (const s of [-1, 1]) {
    b.box(.34, .20, .018, cx, y, z + s * .116, BASKET, LOOK.matte, 0)
    b.box(.018, .20, .25, cx + s * .161, y, z, BASKET, LOOK.matte, 0)
    rod(b, cx + s * .075, .79, -.67, .64, -.42, .016, DARK, LOOK.metal)
  }
}

function rack(b: Batch, cx: number) {
  b.box(.24, .022, .56, cx, .735, .56, DARK, LOOK.metal, 0)
  for (const s of [-1, 1]) {
    rod(b, cx + s * .07, .735, .80, .34, .53, .018, DARK, LOOK.metal)
    rod(b, cx + s * .07, .725, .32, .58, .33, .018, DARK, LOOK.metal)
  }
}

function stand(b: Batch, draft: boolean, x: number) {
  if (draft) {
    for (const z of [-.34, .34]) b.box(.06, .80, .06, x, .40, z, YELLOW, LOOK.paint, 0)
    b.box(.06, .06, .74, x, .80, 0, YELLOW, LOOK.paint, 0)
    return
  }
  b.pipe([[x, .032, -.34], [x, .76, -.34], [x, .84, -.22], [x, .90, 0],
    [x, .84, .22], [x, .76, .34], [x, .032, .34]] as const, .028, YELLOW, LOOK.paint, 6)
  for (const z of [-.34, .34]) b.box(.09, .016, .09, x, .008, z, YELLOW, LOOK.paint, 0)
}

function bike(b: Batch, draft: boolean, cx: number, color: number, kind: number) {
  wheel(b, cx, -.52, draft)
  wheel(b, cx, .52, draft)
  rod(b, cx, .30, -.06, .84, .16, .045, color)
  rod(b, cx, .68, -.395, .30, -.06, .05, color)
  rod(b, cx, .86, -.454, .76, .127, .045, color)
  if (draft) {
    rod(b, cx, .33, -.52, 1.03, -.43, .05, color)
    rod(b, cx, .30, -.06, .33, .52, .05, color)
    b.box(.17, .05, .26, cx, .93, .165, SADDLE, LOOK.matte, 0)
    b.box(.50, .036, .036, cx, 1.03, -.43, METAL, LOOK.metal, 0)
    if (kind === 0) b.box(.34, .20, .25, cx, .90, -.66, BASKET, LOOK.matte, 0)
    if (kind === 2) b.box(.24, .022, .56, cx, .735, .56, DARK, LOOK.metal, 0)
    return
  }
  rod(b, cx, .66, -.40, .92, -.47, .05, color)
  b.box(.15, .045, .055, cx, .65, -.415, color, LOOK.paint, 0)
  b.box(.14, .04, .045, cx, .80, .15, color, LOOK.paint, 0)
  for (const s of [-1, 1]) {
    rod(b, cx + s * .055, .64, -.41, .33, -.52, .032, color)
    rod(b, cx + s * .055, .30, -.06, .33, .52, .03, color)
    rod(b, cx + s * .05, .80, .15, .33, .52, .028, color)
    b.cyl(.027, .027, .11, cx + s * .215, 1.03, -.43, 0x2c3035, LOOK.rubber, 8, { rz: PI / 2 })
    rod(b, cx + s * .095, .30, -.06, .30 - s * .122, -.06 - s * .087, .024, METAL, LOOK.metal)
    b.box(.11, .026, .07, cx + s * .15, .30 - s * .122, -.06 - s * .087, 0x2c3035, LOOK.rubber, 0)
  }
  rod(b, cx, .84, .16, .915, .18, .03, METAL, LOOK.metal)
  b.box(.17, .05, .17, cx, .935, .185, SADDLE, LOOK.matte, 0)
  b.box(.075, .045, .13, cx, .935, .10, SADDLE, LOOK.matte, 0)
  rod(b, cx, .92, -.47, 1.03, -.43, .032, METAL, LOOK.metal)
  b.cyl(.017, .017, .50, cx, 1.03, -.43, METAL, LOOK.metal, 10, { rz: PI / 2 })
  b.cyl(.04, .04, .18, cx, .30, -.06, DARK, LOOK.metal, 8, { rz: PI / 2 })
  b.cyl(.09, .09, .014, cx + .095, .30, -.06, 0xbfc7cb, LOOK.metal, 10, { rz: PI / 2 })
  rod(b, cx + .095, .30, -.06, .33, .52, .016, 0x5a6065, LOOK.metal)
  if (kind === 0) basket(b, cx)
  if (kind === 1) b.gem(.032, 0, cx + .13, 1.06, -.43, YELLOW, LOOK.gloss)
  if (kind === 2) rack(b, cx)
}

export function corral(b: Batch, draft: boolean): void {
  for (const { x, color, kind } of BIKES) {
    bike(b, draft, x, color, kind)
    stand(b, draft, x + .17)
  }
}
