import * as THREE from 'three'
import { TAU } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../gfx/surface.ts'
import type { Shape } from '../physics/thing.ts'
import { directions, exitPlate, numberPlate, turnPlate } from './plates.ts'
import { bend, flight } from './stairs.ts'

export const TOWER_X = 0, TOWER_Z = -92, WIDE = 6.4, DECK = 18
export const RUN = 1.48, WELL = 1.02
const STONE = 0xe3c79c, BRICK = 0xb96848, TRIM = 0xf5e6c8, COPPER = 0x428b80, OAK = 0x815138, IRON = 0x344057
const STEP: Look = [0.7, 0, 0.17, PATTERN.wood], WALL: Look = [0.89, 0, 0.23, PATTERN.brick]
const E = WIDE / 2, ROOM = E - 0.32, SPAN = ROOM - WELL
const FACETS = [0, Math.PI / 2, Math.PI, -Math.PI / 2]

/** Pilasters and a stepped cornice frame the openings on each face. */
function dress(b: Batch, k: number, front: boolean): void {
  for (const side of [-1, 1]) {
    const x = side * (E - 0.25)
    b.box(0.46, 5.72, 0.21, x, -0.11, 0.024, STONE, LOOK.plaster, 0.03)
    b.box(0.58, 0.26, 0.32, x, 2.38, 0.054, TRIM, LOOK.plaster, 0.04)
    b.box(0.54, 0.38, 0.3, x, -2.78, 0.042, TRIM, LOOK.plaster, 0.03)
  }
  b.box(WIDE + 0.39, 0.31, 0.55, 0, 2.67, 0.07, TRIM, LOOK.plaster, 0.04)
  b.box(WIDE + 0.48, 0.13, 0.64, 0, 2.9, 0.07, COPPER, LOOK.tiles, 0.025)
  b.box(WIDE - 0.63, 0.09, 0.17, 0, -2.71, 0.02, TRIM, LOOK.plaster, 0)
  if (k === 2) return
  const door = !k && front
  const radius = door ? 0.96 : 0.62, y = door ? -0.08 : 0.91, low = door ? -2.86 : -1.84
  const thickness = 0.185
  if (!k) {
    const w = door ? E - radius : E
    for (const s of [-1, 1]) b.box(w, 0.85, 0.36, s * (E - w / 2), -2.53, 0.02, 0x87746a, LOOK.brick, 0.028)
  }
  if (!door) {
    // Deep, louvred openings protect the clockwork.
    b.box(radius * 2, y - low, 0.07, 0, (low + y) / 2, 0.04, 0x303548, LOOK.paint, 0)
    b.box(radius * 2 + 0.49, 0.16, 0.36, 0, low - 0.07, 0.085, TRIM, LOOK.plaster, 0.02)
    for (let i = 0; i < 8; i++) b.box(radius * 2 - 0.1, 0.18, 0.12, 0, low + 0.23 + i * 0.306, 0.092, COPPER, LOOK.metal, 0, { rx: -0.53 })
    for (const e of [-1, 1]) b.box(0.036, 2.46, 0.024, e * 0.413, low + 1.365, 0.082, 0xf1954c, LOOK.lamp, 0)
  }
  for (const e of [-1, 1]) {
    b.box(thickness, y - low, 0.34, e * (radius + thickness / 2), (y + low) / 2, 0.06, STONE, LOOK.plaster, 0.024)
    b.box(0.33, 0.15, 0.41, e * (radius + thickness / 2), y, 0.082, TRIM, LOOK.plaster, 0.018)
    if (door) {
      const px = e * 1.57
      b.box(0.09, 0.5, 0.21, px, -0.96, 0.073, IRON, LOOK.metal, 0)
      b.box(0.215, 0.35, 0.22, px, -0.93, 0.26, 0xffcb6b, LOOK.lamp, 0.025)
      for (const v of [-1, 1]) b.box(0.306, 0.065, 0.29, px, -0.93 + v * 0.195, 0.26, IRON, LOOK.metal, 0.016)
    }
  }
  // The upper semicircle is recessed into the brick, below a keystone.
  b.put(new THREE.CylinderGeometry(radius, radius, 0.065, 20, 1, false, -Math.PI / 2, Math.PI), 0x394054, LOOK.paint, 0, y, 0.035, { rx: -Math.PI / 2 })
  const mid = radius + thickness / 2
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * Math.PI / 11
    b.box(mid * 0.29, i === 5 ? 0.36 : thickness + 0.03, 0.36, mid * Math.sin(a), y + mid * Math.cos(a), 0.077, i === 5 ? TRIM : STONE, LOOK.plaster, 0.014, { rz: -a })
    if (i % 2 === 1) b.box(0.048, radius - 0.03, 0.035, radius * 0.5 * Math.sin(a), y + radius * 0.5 * Math.cos(a), 0.092, 0xcfa362, LOOK.metal, 0, { rz: -a })
  }
}

/** The centre is open to the gears. The ramp under each set of treads belongs
 * to the very same body as its walls, so even a falling storey has an inside. */
export function storey(b: Batch, k: number): Shape[] {
  const shapes: Shape[] = []
  function block(x: number, y: number, z: number, w: number, h: number, d: number): void {
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [x, y, z] })
  }
  const outside = (x: number, y: number, z: number, w: number, h: number, d: number): void => {
    block(x, y, z, w, h - 0.04, d)
    b.box(w, h, d, x, y, z, BRICK, LOOK.brick, 0)
  }
  for (const side of [-1, 1]) outside(side * (E - 0.16), 0, 0, 0.32, 6, WIDE)
  outside(0, 0, -E + 0.16, ROOM * 2, 6, 0.32)
  if (k) outside(0, 0, E - 0.16, ROOM * 2, 6, 0.32)
  else {
    for (const e of [-1, 1]) outside(e * (ROOM + 0.96) / 2, 0, E - 0.16, ROOM - 0.96, 6, 0.32)
    outside(0, 1.46, E - 0.16, 1.92, 3.08, 0.32)
    // Close the low space beneath the return flight at street level.
    block(WELL + SPAN / 2, -1.35, RUN, SPAN, 3.26, 0.12)
    b.box(SPAN, 3.26, 0.12, WELL + SPAN / 2, -1.35, RUN, OAK, STEP, 0)
    b.at(0, -0.8, ROOM - 0.038, Math.PI, () => exitPlate(b, 1.07))
    // From the doorway the gears are above the sightline. The arrow on
    // the guard and the stripe below it both lead to the left-hand stair.
    b.box(1.95, 0.76, 0.065, 0, -1.45, RUN - 0.04, IRON, LOOK.metal, 0.021)
    for (const side of [-1, 1]) b.box(1.94, 0.044, 0.072, 0, -1.45 + side * 0.34, RUN - 0.022, 0xd9ac5d, LOOK.metal, 0)
    b.at(0, -1.45, RUN, 0, () => directions(b, 1, -1, true))
  }
  FACETS.forEach((turn, i) => b.at(Math.sin(turn) * E, 0, Math.cos(turn) * E, turn, () => dress(b, k, i === 0)))
  for (const e of [-1, 1]) {
    const edge = ROOM - 0.018
    b.box(0.036, 6, ROOM * 2, e * edge, 0, 0, 0xbe825e, WALL, 0)
    if (k || e < 0) b.box(ROOM * 2, 6, 0.036, 0, 0, e * edge, 0xbe825e, WALL, 0)
    // One rest faces the plaza, the other faces the yard.
    const floor = e > 0 ? -2.85 : 0.15
    const rest = (ROOM + RUN) / 2
    block(0, floor - 0.095, e * rest, ROOM * 2, 0.19, ROOM - RUN)
    b.box(ROOM * 2, 0.19, ROOM - RUN, 0, floor - 0.095, e * rest, OAK, STEP, 0)
    b.at(0, floor, e * RUN, e > 0 ? Math.PI : 0, () => bend(b, WELL + SPAN / 2, !k && e > 0))
    for (const q of [-1, 1]) b.box(ROOM * 2, 0.013, 0.067, 0, floor + 0.007, e * rest + q * 0.49, 0xd9ac5d, LOOK.metal, 0)
    const n = k * 2 + (e < 0 ? 1 : 0)
    b.at(0, floor, e * (ROOM - 0.053), e < 0 ? 0 : Math.PI, () => {
      if (n) numberPlate(b, n, 0, 1.54, true)
      for (const side of [-1, 1]) {
        const x = side * 1.82
        b.box(0.52, 0.28, 0.09, x, 2.16, 0.06, IRON, LOOK.metal, 0.02)
        b.box(0.42, 0.18, 0.074, x, 2.16, 0.135, 0xffcd74, LOOK.lamp, 0.018)
        b.at(x, 1.48, 0, 0, () => turnPlate(b, side, n))
      }
    })
    flight(b, shapes, e * WELL, e < 0 ? -2.85 : 0.15, RUN, 3, e, -RUN, SPAN)
  }
  block(0, 0, 0, WELL * 2, 5.94, 2 * RUN)
  for (const e of [-1, 1]) {
    for (const f of [-1, 1]) {
      b.box(0.134, 6, 0.134, e * (WELL - 0.086), 0, f * (RUN - 0.086), IRON, LOOK.metal, 0.02)
      b.box(0.04, 6, 0.04, e * 0.77, 0, f * 0.73, 0xb68540, LOOK.metal, 0)
    }
    for (const y of [-2.76, -1.94, 0.15, 1.03, 2.85]) b.box(2 * WELL, 0.09, 0.13, 0, y, e * (RUN - 0.085), IRON, LOOK.metal, 0)
  }
  if (k === 2) {
    // The observation deck wraps around the stair opening on three sides.
    const edge = (E + RUN) / 2
    for (const [x, offset, w, depth] of [[0, edge, WIDE, E - RUN], [0, -edge, WIDE, E - RUN], [(WELL - E) / 2, 0, E + WELL, RUN * 2]] as const) {
      block(x, 3.035, offset, w, 0.23, depth)
      b.box(w, 0.23, depth, x, 3.035, offset, 0xa76c40, STEP, 0)
    }
    b.box(0.13, 0.095, 2 * RUN, WELL, 4.04, 0, OAK, STEP, 0)
    for (const e of [-1, 1]) {
      b.box(0.08, 1, 0.08, WELL, 3.61, e * (RUN - 0.04), IRON, LOOK.metal, 0)
      b.box(0.085, 0.072, WIDE - 0.88, e * (E - 0.083), 4.01, 0, OAK, STEP, 0)
      // Leave a hinged section in the middle of the rail facing the plaza.
      const edge = E - 0.44, start = e > 0 ? 0.96 : 0
      for (const side of [-1, 1]) {
        const x = side * (edge + start) / 2
        b.box(edge - start, 0.072, 0.085, x, 4.01, e * (E - 0.083), OAK, STEP, 0)
        block(x, 3.56, e * (E - 0.083), edge - start, 0.84, 0.09)
      }
      for (let j = -6; j <= 6; j++) {
        b.box(0.048, 0.85, 0.048, e * (E - 0.083), 3.575, j * 0.39, IRON, LOOK.metal, 0)
        if (Math.abs(j * 0.39) > start || !start) b.box(0.048, 0.85, 0.048, j * 0.39, 3.575, e * (E - 0.083), IRON, LOOK.metal, 0)
      }
      block(e * (E - 0.083), 3.56, 0, 0.09, 0.84, WIDE - 0.87)
    }
    block(WELL, 3.57, 0, 0.09, 0.88, RUN * 2)
  }
  return shapes
}

/** Gears on one pitch line, with opposite angular speeds. */
export function cog(r: number, teeth: number): THREE.Mesh {
  const b = new Batch(), brass = 0xe1a748
  b.ring(r - 0.049, 0.058, 0, 0, 0, brass, LOOK.metal, {}, 26)
  for (let i = 0; i < teeth; i++) {
    const a = TAU * i / teeth
    b.box(0.069, 0.11, 0.087, r * Math.sin(a), r * Math.cos(a), 0, brass, LOOK.metal, 0, { rz: -a })
  }
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6
    b.box(0.067, r - 0.04, 0.072, r / 2 * Math.sin(a), r / 2 * Math.cos(a), 0, brass, LOOK.metal, 0, { rz: -a })
  }
  b.cyl(0.117, 0.117, 0.155, 0, 0, 0, 0xbc7836, LOOK.metal, 12, { rx: Math.PI / 2 })
  b.cyl(0.058, 0.058, 0.37, 0, 0, 0, IRON, LOOK.metal, 10, { rx: Math.PI / 2 })
  return b.mesh()
}
