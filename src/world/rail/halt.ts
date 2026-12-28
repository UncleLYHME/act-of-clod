import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { RAIL, WEST } from './line.ts'

const FIR = 0x096457, TRIM = 0xeee2bd, RED = 0xb83028, WALNUT = 0x8b5134
const COPPER = 0xcf8932, TIN = 0x2b4452, DARK = 0x233143
const { deck, stop } = RAIL
const REAR = -4.03, SILL = -.941, SPAN = SILL - REAR, MID = (REAR + SILL) / 2

/** Two little platform shelters flank the level entrance to the
 * guard's van. Leave the middle open for the camera as well as the ramp. */
export function halt(s: Site): void {
  const b = new Batch(), o = new THREE.Group(), shapes: Shape[] = []
  const title = (lines: string[], w: number, h: number, x: number, y: number, z: number, reverse = false) => {
    const text = sign(lines, w, h, { bg: '#0c4c3f', ink: '#fff8dc', border: '#fbd585', res: 138 })
    text.position.set(x, y, z)
    if (reverse) text.rotation.y = Math.PI
    o.add(text)
  }
  const run = 1.912, slope = -Math.atan2(deck, run), d = Math.hypot(deck, run), cy = deck / 2 - .075 / Math.cos(slope)
  b.box(2.28, .15, d, 0, cy, REAR - run / 2, 0xa59685, LOOK.paving, 0, { rx: slope })
  shapes.push({ kind: 'box', half: [1.14, .075, d / 2], at: [0, cy, REAR - run / 2], rx: slope })
  b.box(11.767, deck, SPAN, .365, deck / 2, MID, 0xb9a18c, LOOK.brick, .012)
  shapes.push({ kind: 'box', half: [11.767 / 2, deck / 2, SPAN / 2], at: [.365, deck / 2, MID] })
  for (let i = 0; i < 24; ++i) b.box(.486, .046, SPAN, .365 + (i - 11.5) * .49, deck - .016, MID, 0xbca38a, LOOK.paving, .004)
  b.box(11.76, .056, .218, .365, deck - .013, SILL - .168, 0xffdc73, LOOK.paint, .009)
  for (let j = -5; j < 6; j++) b.box(.826, .044, .123, .333 + j * 1.053, deck - .009, REAR + .176, TRIM, LOOK.matte, .006)
  for (const e of [-1, 1]) {
    b.box(.093, .034, d, 1.044 * e, cy + .082, REAR - run / 2 - .022, TRIM, LOOK.paint, .004, { rx: slope })
    const x = 3.475 * e, roof = deck + 2.927, peak = REAR + .805
    const px = x + .188 * e
    for (const edge of [-1, 1]) {
      const u = px + edge * 1.39
      for (const v of [REAR + .241, REAR + 1.554]) {
        b.cyl(.064, .084, 2.68, u, deck + 1.34, v, FIR, LOOK.gloss, 10)
        b.cyl(.114, .161, .341, u, deck + .17, v, TIN, LOOK.metal, 8)
        for (const y of [.38, 2.21, 2.41]) b.cyl(.116, .115, .058, u, deck + y, v, COPPER, LOOK.metal, 10)
        b.cyl(.173, .078, .155, u, deck + 2.537, v, TRIM, LOOK.gloss, 8)
        shapes.push({ kind: 'post', r: .098, h: 2.65, at: [u, deck + 1.325, v] })
        b.box(.099, .867, .079, u - .267 * edge, deck + 2.346, v, FIR, LOOK.gloss, .009, { rz: edge * .769 })
      }
      const a = edge * .302
      b.box(3.622, .108, 1.128, px, roof - .167, peak + edge * .537, TIN, LOOK.metal, .019, { rx: a })
      b.box(3.65, .178, .078, px, roof - .356, peak + edge * 1.074, TRIM, LOOK.matte, .015)
      for (let k = -7; k <= 7; ++k) {
        b.box(.036, .072, 1.136, px + k * .247, roof - .095, peak + edge * .537, 0x496566, LOOK.metal, .013, { rx: a })
        b.box(.201, .153, .056, px + k * .237, roof - .477, peak + edge * 1.09, TRIM, LOOK.matte, .023)
      }
      shapes.push({ kind: 'box', half: [1.811, .085, .559], at: [px, roof - .179, peak + edge * .537], rx: a })
    }
    b.cyl(.075, .075, 3.895, px, roof + .048, peak, 0x6f8f88, LOOK.metal, 9, { rz: Math.PI / 2 })
    b.box(3.21, .477, .139, px, deck + 2.204, REAR + .183, FIR, LOOK.gloss, .022)
    shapes.push({ kind: 'box', half: [1.606, .239, .07], at: [px, deck + 2.204, REAR + .183] })
    title(['GARDEN HALT'], 3.106, .407, px, deck + 2.204, REAR + .109, true)
    title(['GARDEN HALT'], 3.106, .407, px, deck + 2.204, REAR + .257)
    // A bench faces the train. A framed enamel sign over the back
    // says which carriage to get into.
    for (const dir of [-1, 1]) b.box(.112, .453, .508, px + dir * .774, deck + .226, REAR + .711, FIR, LOOK.gloss, .015)
    for (let k = 0; k < 5; ++k) {
      b.box(2.146, .064, .104, px, deck + .472, REAR + .483 + k * .121, WALNUT, LOOK.wood, .009)
      b.box(2.146, .094, .058, px, deck + .628 + k * .107, REAR + .463 - k * .016, WALNUT, LOOK.wood, .009)
    }
    b.box(2.518, .564, .055, px, deck + 1.632, REAR + .246, RED, LOOK.paint, .012)
    title([e > 0 ? '‹  WALK ABOARD' : 'WALK ABOARD  ›', 'THE SHORT LINE'], 2.428, .485, px, deck + 1.632, REAR + .213, true)
    title([e > 0 ? 'GUARD’S VAN  ›' : '‹  GUARD’S VAN', 'RETURN TRIP'], 2.428, .485, px, deck + 1.632, REAR + .277)
    shapes.push({ kind: 'box', half: [1.074, .248, .301], at: [px, deck + .248, REAR + .718] },
      { kind: 'box', half: [1.239, .741, .081], at: [px, deck + 1.159, REAR + .337] })
    b.cyl(.059, .059, .539, px, roof - .266, peak, DARK, LOOK.metal)
    b.cyl(.172, .119, .175, px, roof - .582, peak, 0xffda84, LOOK.lamp, 12)
    b.cyl(.11, .232, .137, px, roof - .457, peak, FIR, LOOK.gloss, 12)
  }
  o.add(b.mesh())
  s.add({ name: 'Garden Halt', cover: 'street', value: 3200, nature: 'fixed', shapes, object: o,
    at: [WEST, 0, stop], ry: Math.PI / 2 })
}
