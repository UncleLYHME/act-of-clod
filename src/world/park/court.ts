import * as THREE from 'three'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { COURT } from './balance.ts'
import { MILK, NAVY, SUN } from './teeter.ts'

const flat = { rx: -Math.PI / 2 }
const { PI, cos, sin } = Math

/** A half court. The pair of prints sits one forward jump from
 * the red seat, in line with the duck and the head of the key. */
export function court(s: Site): void {
  const { x, z } = COURT, b = s.scenery, clay = 0xc65d3d, teal = 0x328185
  s.yards.paving(x, z - .633, 10.574, 16.878)
  const arc = (r: number, thick: number, y: number, d: number, tint: number, a = 0, span = 2 * PI) =>
    b.put(new THREE.RingGeometry(r - thick / 2, r + thick / 2, 44, 1, a, span), tint, LOOK.matte, 0, y, d, flat)
  b.at(x, 0, z, 0, () => {
    b.box(10.574, .064, 16.878, 0, -.041, -.633, NAVY, LOOK.asphalt, 0)
    b.box(9.71, .049, 16.02, 0, -.026, -.633, teal, LOOK.asphalt, 0)
    b.box(3.244, .042, 6.073, 0, -.017, -5.628, clay, LOOK.asphalt, 0)
    b.put(new THREE.CircleGeometry(1.584, 27, PI, PI), clay, LOOK.asphalt, 0, .004, -2.592, flat)
    for (const e of [-1, 1]) {
      b.box(.081, .024, 16.044, e * 4.853, 0, -.633, MILK, LOOK.matte, 0)
      b.box(9.77, .022, .084, 0, .003, -.633 + e * 8.01, MILK, LOOK.matte, 0)
      b.box(.077, .022, 6.07, e * 1.622, 0, -5.628, MILK, LOOK.matte, 0)
      b.box(.076, .024, 4.421, e * 3.924, .001, -6.417, MILK, LOOK.matte, 0)
      for (let i = 0; i < 4; i++)
        b.box(.279, .02, .096, e * 1.789, .001, -3.619 - i * .927, MILK, LOOK.matte, 0)
    }
    b.box(3.325, .02, .079, 0, .002, -2.59, MILK, LOOK.matte, 0)
    arc(1.622, .077, .013, -2.59, MILK, PI, PI)
    arc(3.924, .074, .012, -4.208, MILK, PI, PI)
    arc(1.548, .081, .012, 7.335, MILK, 0, PI)
    for (let i = 0; i < 9; i++) {
      const a = (i + .5) * PI / 9
      b.box(.077, .018, .336, 1.622 * cos(a), .003, -2.59 - 1.622 * sin(a), MILK, LOOK.matte, 0, { ry: a })
    }
    // Painted soles, toes towards the seat. The chevrons also
    // give the approach a direction when the game is in snow.
    const { takeoff } = COURT
    b.cyl(.662, .665, .027, 0, -.012, takeoff, NAVY, LOOK.asphalt, 28)
    arc(.622, .072, .011, takeoff, SUN)
    for (const e of [-1, 1]) {
      b.cyl(.129, .128, .014, e * .176, .004, takeoff - .098, SUN, LOOK.matte, 15, { s: [.83, 1, 1.29], ry: -.133 * e })
      b.cyl(.086, .086, .014, e * .154, .004, takeoff + .148, SUN, LOOK.matte, 14)
      for (let i = 0; i < 2; i++)
        b.box(.711, .018, .133, e * .301, .002, 3.443 + i * .374, SUN, LOOK.matte, 0, { ry: -.464 * e })
    }
  })
}
