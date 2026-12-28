import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape } from '../physics/thing.ts'
import { spindleX, spindleY } from './handles.ts'
import type { Shop } from './specs.ts'

const PAINT = [0x79442b, 0x326965, 0xcaad82, 0x9a3530] as const
const BRASS = 0xe4af56, INK = 0x252539
const FACING = { rx: Math.PI / 2 }
const disc = new THREE.CircleGeometry(1, 10)
export const doorStyles = PAINT.length
export const doorPaint = (style: number): number => PAINT[style] ?? PAINT[0]

/** Offsets shared by the cut-out and the glass which moves with the door. */
export const light = { w: 0.68, h: 0.44, y: 0.17 }

/** Recessed panels, a cross rail at elbow height and two working faces. */
export function doorLeaf(b: Batch, w: number, h: number, style: number, glazed: boolean, distant = false): void {
  const c = doorPaint(style)
  const frame = new THREE.Color(c).multiplyScalar(0.48)
  const panel = new THREE.Color(c).multiplyScalar(1.33)
  if (glazed) {
    const width = w * light.w, height = h * light.h, y = h * light.y
    const stile = (w - width) * 0.5, top = (h - height) * 0.5 - y, bottom = top + y * 2
    for (const side of [-1, 1]) {
      b.box(stile, h, 0.095, side * (width + stile) / 2, 0, 0, c, LOOK.wood, 0)
      b.box(0.055, height + 0.1, 0.112, side * (width + 0.04) / 2, y, 0, frame, LOOK.paint, 0)
      b.box(width + 0.068, 0.05, 0.112, 0, y + side * (height + 0.04) / 2, 0, frame, LOOK.paint, 0)
      b.box(width * 0.47, bottom * 0.52, 0.118, side * width * 0.27, -h * 0.32, 0, frame, LOOK.paint, 0)
      b.box(width * 0.41, bottom * 0.46, 0.136, side * width * 0.27, -h * 0.32, 0, panel, LOOK.wood, 0)
    }
    b.box(width, top, 0.095, 0, (h - top) / 2, 0, c, LOOK.wood, 0)
    b.box(width, bottom, 0.095, 0, (bottom - h) / 2, 0, c, LOOK.wood, 0)
    b.box(width, 0.05, 0.07, 0, y + height * 0.24, 0, c, LOOK.paint, 0)
    b.box(0.05, height * 0.26, 0.07, 0, y + height * 0.37, 0, c, LOOK.paint, 0)
    b.box(0.52, 0.14, 0.115, 0, -0.35, 0, BRASS, LOOK.metal, 0)
    b.box(0.43, 0.056, 0.126, 0, -0.35, 0, INK, LOOK.rubber, 0)
    b.box(w - 0.055, 0.11, 0.12, 0, -h * 0.5 + 0.085, 0, 0x977244, LOOK.metal, 0)
  } else {
    b.box(w, h, 0.09, 0, 0, 0, c, LOOK.wood, 0.02)
    for (const y of [h * 0.22, -h * 0.22]) {
      b.box(w * 0.74, h * 0.34, 0.11, 0, y, 0, frame, LOOK.paint, 0)
      b.box(w * 0.66, h * 0.30, 0.125, 0, y, 0, panel, LOOK.wood, 0)
    }
    // Keep the panels through a distant window. Hundreds of brass fittings
    // and their shadows would be too small to see.
    if (distant) return
    // Two faces of the same brass spyhole. Use flat discs for the tiny lens.
    for (const e of [-1, 1]) {
      const ry = e > 0 ? 0 : Math.PI
      b.put(disc, BRASS, LOOK.metal, 0, 0.34, e * 0.066, { ry, s: 0.044 })
      b.put(disc, INK, LOOK.gloss, 0, 0.34, e * 0.071, { ry, s: 0.024 })
    }
  }
  for (const y of [-0.9, 0.9]) b.cyl(0.028, 0.028, 0.2, -w * 0.5, y, 0, BRASS, LOOK.metal, 8)
  const x = spindleX(w / 2), y = spindleY(h > 2.6)
  b.box(.143, .327, .137, x, y - .057, 0, 0x794729, LOOK.metal, .014)
  b.box(.123, .311, .145, x, y - .057, 0, BRASS, LOOK.metal, .01)
  b.cyl(.047, .047, .163, x, y, 0, 0x8d5a28, LOOK.metal, 12, FACING)
  b.cyl(.039, .039, .177, x, y, 0, BRASS, LOOK.metal, 12, FACING)
  b.cyl(.02, .02, .153, x, y - .116, 0, INK, LOOK.matte, 8, FACING)
  b.box(.017, .041, .154, x, y - .14, 0, INK, LOOK.matte, 0)
  for (const a of [.072, -.184]) b.cyl(.008, .008, .156, x, y + a, 0, 0x80512c, LOOK.metal, 6, FACING)
  b.box(.014, .185, .064, w / 2, y, 0, BRASS, LOOK.metal, .005)
}

/** A stripe ends in a hanging scallop, with a folded hem and a rail underneath. */
export function awning(b: Batch, w: number, shop: Shop): Shape[] {
  const n = Math.round(w / 0.62), aw = w / n, edge = aw / 2
  const valance = new THREE.Shape()
  valance.moveTo(-edge, 0)
  valance.lineTo(edge, 0)
  valance.lineTo(edge, -0.165)
  valance.bezierCurveTo(edge * 0.8, -0.4, -edge * 0.8, -0.4, -edge, -0.165)
  valance.closePath()
  const cloth = new THREE.ExtrudeGeometry(valance, { depth: 0.024, bevelEnabled: false, curveSegments: 7 })
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + aw * (i + 0.5), c = shop.awning[i % 2 ? 1 : 0]
    b.box(aw, 0.058, 2.1, x, 0.13, 0.05, c, LOOK.matte, 0, { rx: 0.36 })
    b.put(cloth, c, LOOK.matte, x, -0.215, 1.022)
    b.box(aw, 0.028, 0.034, x, -0.244, 1.036, new THREE.Color(c).multiplyScalar(0.68), LOOK.matte, 0)
  }
  b.box(w, 0.07, 0.06, 0, -0.27, 0.986, INK, LOOK.metal, 0)
  for (const e of [-1, 1]) b.box(0.049, 0.049, 2.16, e * (w / 2 - 0.18), -0.65, 0, INK, LOOK.metal, 0, { rx: -0.36 })
  return [
    { kind: 'box', half: [w / 2, 0.05, 1.05], at: [0, 0.13, 0.05], rx: 0.36 },
    { kind: 'box', half: [w / 2, 0.15, 0.04], at: [0, -0.365, 1.02], massless: true },
  ]
}
