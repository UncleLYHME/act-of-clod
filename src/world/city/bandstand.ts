import { Vector3 } from 'three'
import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'

const { PI, sin, cos } = Math
const STEP = PI / 4, OCT = PI / 8, POST_R = 4.05, EAVE_R = 5.2, ROOF_Y = 3.68
const MINT = 0x62bda1, COPPER = 0xb56d45, CREAM = 0xf0dfb9, DEEP = 0x234f48
const BRASS = 0xd9a85a, STONE = 0xc8bca3, WARM = 0xffdf9f
const ROOF = [
  [5.14, 0], [5.08, .18], [4.68, .55], [4.06, 1.05], [3.18, 1.62],
  [2.25, 2.12], [1.32, 2.52], [.60, 2.82], [.26, 2.96], [.16, 3.08],
] as const
const BALUSTER = [
  [.055, 0], [.085, .12], [.042, .25], [.078, .39],
  [.043, .56], [.07, .72], [.052, .79], [.036, .845],
] as const

/** Corners of the octagon turned so that one flat faces each cardinal direction. */
function oct(r: number, y: number): Vector3[] {
  return Array.from({ length: 8 }, (_, k) => {
    const a = (k + .5) * STEP
    return new Vector3(r * sin(a), y, r * cos(a))
  })
}

/** Open, octagonal park bandstand: 10.4 m across the eaves, 7.9 m to the finial. */
export function bandstand(b: Batch): Shape[] {
  const shapes: Shape[] = []
  const B = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, l: Look = LOOK.paint, t?: Turn) =>
    b.box(w, h, d, x, y, z, c, l, 0, t)
  const postAngles = Array.from({ length: 8 }, (_, k) => (k + .5) * STEP)

  // Flush paving pad, top at 0.07.
  b.cyl(4.95, 4.95, .09, 0, .025, 0, STONE, LOOK.paving, 8, { ry: OCT })
  shapes.push({ kind: 'hull', points: [...oct(4.95, 0), ...oct(4.95, .07)] })

  // Cream uprights, turned bases, radial brackets and a glowing lantern each.
  for (const a of postAngles) {
    const x = POST_R * sin(a), z = POST_R * cos(a)
    b.at(x, 0, z, a, () => {
      B(.34, .32, .34, 0, .21, 0, DEEP, LOOK.metal)
      B(.21, 2.77, .21, 0, 1.75, 0, CREAM)
      B(.32, .12, .32, 0, 3.19, 0, CREAM)
      B(.115, .72, .115, 0, 2.94, .19, CREAM, LOOK.paint, { rx: .54 })
      B(.06, .06, .38, 0, 2.69, .26, BRASS, LOOK.metal)
      b.ball(.115, 0, 2.56, .37, WARM, LOOK.lamp)
    })
    shapes.push({ kind: 'post', r: .13, h: 3.18, at: [x, 1.66, z] })
  }

  // Turned balustrade on six sides; the two cardinal z sides stay open for entry.
  for (const k of [0, 1, 2, 4, 5, 6]) {
    const a = (k + 1) * STEP, r = POST_R * cos(OCT)
    const x = r * sin(a), z = r * cos(a)
    b.at(x, 0, z, a, () => {
      B(2.9, .1, .14, 0, 1.14, 0, CREAM)
      B(2.9, .07, .12, 0, .23, 0, DEEP, LOOK.metal)
      for (const t of [-.95, 0, .95]) b.spin(BALUSTER, t, .255, 0, DEEP, LOOK.metal, 6)
    })
    shapes.push({ kind: 'box', half: [1.45, .56, .065], at: [x, .63, z], ry: a })
  }

  // Cream entablature, copper eave soffit, and the bell-cast mint roof.
  b.cyl(4.42, 4.42, .24, 0, 3.36, 0, CREAM, LOOK.paint, 8, { ry: OCT })
  b.cyl(EAVE_R, EAVE_R, .22, 0, 3.57, 0, COPPER, LOOK.metal, 8, { ry: OCT })
  b.spin(ROOF, 0, ROOF_Y, 0, MINT, LOOK.metal, 8, { ry: OCT })

  // Copper ribs down each hip, then the collar, orb and joined needle.
  for (const a of postAngles) {
    const points = ROOF.slice(0, -1).map(([r, y]) => {
      const rr = r + .018
      return [rr * sin(a), ROOF_Y + y, rr * cos(a)] as const
    })
    b.pipe(points, .052, COPPER, LOOK.metal, 8)
  }
  b.cyl(.26, .26, .18, 0, 6.84, 0, COPPER, LOOK.metal, 8, { ry: OCT })
  b.ball(.21, 0, 7.12, 0, MINT, LOOK.metal)
  b.cyl(.012, .065, .67, 0, 7.605, 0, COPPER, LOOK.metal, 8)

  // The whole roof and eave share one solid, sloped grapple surface.
  shapes.push({
    kind: 'hull',
    points: [...oct(EAVE_R, 3.46), ...oct(EAVE_R, ROOF_Y), ...ROOF.flatMap(([r, y]) => oct(r, ROOF_Y + y))],
  })
  shapes.push({ kind: 'ball', r: .21, at: [0, 7.12, 0] })
  return shapes
}
