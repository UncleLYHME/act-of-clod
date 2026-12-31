import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { FLAGS, SIDE_STREETS, QUAY_STREETS, FAIR_STREETS } from './streets/plan.ts'
import { pavements } from './streets/paving.ts'
import { CROSS, LOOP, SPURS, STUNT, WASH, YARD, ZEBRA } from './layout.ts'

const TAR = 0x747580, PAINT = 0xe9e3d4, STRAW = 0xe5ae52, CURB = 0xcabdac
const { x: X, bend: R, half: W, north: N, south: S } = LOOP
const L = X - R, TOP = N + R, END = S - R
const pi = Math.PI
type Gap = readonly [centre: number, width: number]

/** A run of road with holes for intersecting streets. Flat adjacent
 * strips meet at the same edge, with no overlapping painted surfaces. */
function between(a: number, b: number, holes: readonly Gap[], build: (start: number, end: number) => void): void {
  let from = a
  for (const [mid, width] of holes) {
    if (mid - width > from) build(from, mid - width)
    from = mid + width
  }
  if (from < b) build(from, b)
}

export function boulevard(b: Batch): void {
  const along = (x: number, a: number, c: number, width: number, y: number, color: number) =>
    b.box(width, .045, c - a, x, y - .0225, (a + c) / 2, color, color === TAR ? LOOK.asphalt : color === CURB ? LOOK.paving : LOOK.matte, 0)
  const across = (z: number, a: number, c: number, width: number, y: number, color: number) =>
    b.box(c - a, .045, width, (a + c) / 2, y - .0225, z, color, color === TAR ? LOOK.asphalt : color === CURB ? LOOK.paving : LOOK.matte, 0)
  const shoulder = W + FLAGS / 2
  const arc = (x: number, z: number, angle: number, radius: number, width: number, y: number, color: number): void => {
    b.put(new THREE.RingGeometry(radius - width / 2, radius + width / 2, 24, 1, angle, pi / 2),
      color, color === TAR ? LOOK.asphalt : color === CURB ? LOOK.paving : LOOK.matte, x, y, z, { rx: -pi / 2 })
  }
  // Keep the runway asphalt in world space with the other roads.
  // The close-up painted markings are culled separately.
  const start = CROSS - 4.2
  b.box(STUNT.lane * 2, .038, start - STUNT.end, STUNT.x, -.002, (start + STUNT.end) / 2, 0x6b6c79, LOOK.asphalt, 0)
  // Keep the far curb continuous. Open only the near edge at the exit.
  const turn = WASH.exit + WASH.bend, centre = WASH.x - WASH.bend
  across(WASH.exit, X + W, centre, WASH.half * 2, .023, TAR)
  arc(centre, turn, 0, WASH.bend, WASH.half * 2, .023, TAR)
  along(WASH.x, turn, CROSS - 4.2, WASH.half * 2, .023, TAR)
  across(WASH.exit, X + W + 1.33, X + W + 1.6, WASH.half * 2 - .38, .035, PAINT)
  for (let i = -4; i <= 4; i++) {
    b.box(1.91, .018, .344, LOOP.x + 13.57, .032, WASH.exit + i * .674, PAINT, LOOK.matte, 0)
  }
  for (const e of [-1, 1]) {
    const stripe = (WASH.half - .23) * e
    across(WASH.exit + stripe, X + W, centre, .115, .035, PAINT)
    arc(centre, turn, 0, WASH.bend - stripe, .115, .035, PAINT)
    along(WASH.x - stripe, turn, CROSS - 4.4, .115, .035, PAINT)
    const x = e * X, z = e < 0 ? N : S, spur = e < 0 ? SPURS.north : SPURS.south
    between(TOP, END, [[CROSS, 4.2]], (a, c) => along(x, a, c, 2 * W, .02, TAR))
    across(z, -L, L, W * 2, .02, TAR)
    for (const side of [-1, 1]) {
      const gaps: Gap[] = [[CROSS, 4.2]]
      if (e > 0 && side > 0) gaps.unshift([WASH.exit, WASH.half + .03])
      if (e > 0 && side > 0) gaps.push([14, 3.9])
      if (side < 0) gaps.push([YARD, 3])
      between(TOP, END, gaps, (a, c) => {
        along(x + side * e * (W - .27), a, c, .126, .033, STRAW)
        along(x + side * e * shoulder, a, c, FLAGS, .018, CURB)
      })
      between(-L, L, side < 0 ? [[-spur, 3.45], [spur, 3.45]] : [], (a, c) => {
        across(z + side * e * (W - .27), a, c, .126, .033, STRAW)
        across(z + side * e * shoulder, a, c, FLAGS, .018, CURB)
      })
      // Quadrant centred on the intersection of the two tangents.
      const angle = side < 0 ? (e > 0 ? 0 : pi / 2) : (e > 0 ? -pi / 2 : pi)
      const cx = e * L, cz = side < 0 ? TOP : END
      arc(cx, cz, angle, R, W * 2, .02, TAR)
      for (const band of [-1, 1]) {
        arc(cx, cz, angle, R + band * (W - .27), .126, .033, STRAW)
        arc(cx, cz, angle, R + band * shoulder, FLAGS, .018, CURB)
      }
      for (let i = 0; i < 5; ++i) {
        const a = angle + (i + .5) * pi / 10
        b.box(.14, .02, 2.36, cx + R * Math.cos(a), .024, cz - R * Math.sin(a), PAINT, LOOK.matte, 0, { ry: a })
      }
    }
    const marks = e < 0 ? QUAY_STREETS : FAIR_STREETS
    for (let i = TOP + 2; i < END; i += 5)
      if (Math.abs(i - CROSS) > ZEBRA + 1.6 && Math.abs(i - YARD) > 4.5 && SIDE_STREETS.every(z => Math.abs(z - i) > 3.7)) along(x, i - 1.04, i + 1.04, .145, .034, PAINT)
    for (let i = -L + 2; i < L; i += 5)
      if (Math.abs(Math.abs(i) - spur) > 5.5 && marks.every(x => Math.abs(x - i) > 3.7)) across(z, i - 1.04, i + 1.04, .145, .034, PAINT)
    for (const shift of [-1, 1]) {
      const middle = x - shift * 2.14
      across(CROSS + shift * (ZEBRA + .42), middle - 2.08, middle + 2.08, .22, .035, PAINT)
      // A zebra crossing on the approach to the tram line.
      for (let j = -5; j <= 5; j++) along(x + j * .808, CROSS + shift * (ZEBRA - 1.2) - 1.2, CROSS + shift * (ZEBRA - 1.2) + 1.2, .43, .037, PAINT)
    }
    // The garden lane continues all the way to the loop. Two north
    // and two south approaches lead back to the old alleys.
    along(e * SPURS.south, YARD + 3, S - W, 6.9, .02, TAR)
    along(e * SPURS.north, N + W, SPURS.top - 2.24, 6.9, .02, TAR)
    for (let j = 0; j < 6; j++) {
      along(e * SPURS.south, YARD + 5 + j * 5, YARD + 7 + j * 5, .13, .033, PAINT)
      if (N + 8 + j * 5 < SPURS.top - 2.24) along(e * SPURS.north, N + 6 + j * 5, N + 8 + j * 5, .13, .033, PAINT)
    }
  }
  across(YARD, -X + W, X - W, 6, .022, TAR)
  across(SPURS.top, -SPURS.north - 3.45, SPURS.north + 3.45, 4.48, .033, TAR)
  for (let i = -72; i < 73; i += 5)
    if (Math.abs(Math.abs(i) - SPURS.south) > 4.4 && Math.abs(i) > 15) across(YARD, i - 1, i + 1, .104, .037, PAINT)
  pavements(b)
}
