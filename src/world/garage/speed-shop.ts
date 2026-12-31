import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { CUSTOMS, LOOP, REPAIRS, SPURS } from '../layout.ts'
import { FLAGS } from '../streets/plan.ts'
import type { Yards } from '../streets/yards.ts'
import { roadWheel } from '../cars/wheel.ts'

const INK = 0x223041, TAR = 0x4a4d59, TEAL = 0x117973, GOLD = 0xffb326, RED = 0xda421d
const PAPER = 0xffedc8, STEEL = 0xb8c6c4
const half = Math.PI / 2

/** A drive-through behind the repair yard. Keep both ends open for
 * long vehicles and leave the loading lane clear for the flatbed. */
export function speedShop(s: Site, yards: Yards) {
  const { x, z } = CUSTOMS
  const west = -SPURS.south + 5.11, east = x + 5.6
  const back = REPAIRS.z + 13.07, front = LOOP.south - LOOP.half - FLAGS
  yards.flags((west + east) / 2, (back + front) / 2, east - west, front - back, 0x908c89, LOOK.paving, .021)
  const group = new THREE.Group(), counter = new THREE.Group(), pylon = new THREE.Group(), shapes: Shape[] = []
  let b = new Batch(), side = counter
  const label = (title: string, width: number, height: number, u: number, y: number, v: number, angle: number) => {
    const plate = sign([title], width, height, { ink: '#fff0bf', bg: '#0b5756', border: '#ffb52b', backlit: true, res: 108 })
    plate.position.set(u, y, v)
    plate.rotation.y = angle
    side.add(plate)
  }
  // Flush turntable, segmented gold lip and chequered approach markings.
  b.cyl(3.14, 3.14, .015, 0, .03, 0, INK, LOOK.matte, 64)
  b.cyl(2.96, 2.96, .012, 0, .043, 0, TAR, LOOK.matte, 64)
  for (let i = 0; i < 48; i++) {
    const a = Math.PI * i / 24
    b.box(.324, .009, .104, 3.05 * Math.sin(a), .043, 3.05 * Math.cos(a), i % 6 === 0 ? PAPER : GOLD, LOOK.paint, 0, { ry: a })
  }
  for (const e of [-1, 1]) {
    b.box(.075, .007, 4.57, e * 1.37, .054, 0, PAPER, LOOK.matte, 0)
    for (let j = -1; j <= 1; j++) {
      b.box(.279, .007, .065, e * 1.2, .054, j * 2.25, GOLD, LOOK.matte, 0)
      b.box(.83, .007, .043, e * .874, .054, j * 1.15, INK, LOOK.matte, 0)
    }
    for (let i = -7; i <= 7; i++) for (let row = 0; row < 2; row++) {
      b.box(.291, .009, .291, .29 * i, .027, e * (3.474 + .29 * row), (i + row) % 2 ? INK : PAPER, LOOK.matte, 0)
    }
    for (const t of [-1, 1]) b.box(.69, .009, .113, t * .271, .03, e * 4.132, GOLD, LOOK.paint, 0, { ry: -t * e * .51 })
  }
  group.add(b.mesh(), counter, pylon)
  b = new Batch()
  // Open-front parts counter on the east side, with a rolling tool chest,
  // paint samples, mounted wheels and warm lights under the eaves.
  const wall = 5.24
  b.box(.312, 3.39, 7.56, wall, 1.71, 0, TEAL, LOOK.gloss, .05)
  b.box(2.036, .227, 7.84, 4.32, 3.432, 0, INK, LOOK.metal, .044)
  b.box(2.093, .086, 7.923, 4.32, 3.592, 0, GOLD, LOOK.gloss, .023)
  b.box(.105, .914, 5.536, 3.39, 3.812, 0, INK, LOOK.metal, .024)
  label('CLOD CUSTOMS', 5.41, .834, 3.329, 3.811, 0, -half)
  for (const e of [-1, 1]) {
    b.box(1.826, 3.361, .143, 4.41, 1.709, 3.666 * e, TEAL, LOOK.metal, .038)
    b.box(.146, 3.3, .228, 3.571, 1.698, 3.663 * e, GOLD, LOOK.metal, .022)
    b.box(.251, .081, 2.85, 3.74, 3.297, e * 1.753, 0xffedc1, LOOK.lamp, .017)
    b.box(1.59, .054, .027, 4.434, 2.425, e * 3.754, PAPER, LOOK.gloss, .012)
    for (let i = 0; i < 7; i++) b.box(1.54 - i * .117, .081, .021, 4.434, 2.218 - i * .153, e * 3.754, i % 2 ? PAPER : GOLD, LOOK.paint, 0)
  }
  b.box(.829, .974, 6.924, 4.617, .535, 0, INK, LOOK.metal, .045)
  b.box(.997, .121, 7.02, 4.579, 1.076, 0, STEEL, LOOK.metal, .022)
  b.box(.072, 1.71, 6.681, 5.054, 2.101, 0, 0x14454b, LOOK.matte, .019)
  for (let i = -2; i <= 2; i++) {
    const u = i * 1.29
    for (let j = 0; j < 4; j++) {
      b.box(.103, .189, 1.247, 4.2, .209 + .218 * j, u, RED, LOOK.gloss, .017)
      b.box(.043, .034, .749, 4.136, .245 + .218 * j, u, STEEL, LOOK.metal, .005)
    }
    const wheel = roadWheel(.394, ['steel', 'spokes', undefined, 'turbine', 'steel'][i + 2])
    wheel.position.set(4.86, 2.294, u)
    counter.add(wheel)
    const colour = [0xffbc32, 0x15b9a7, 0x9449b2, 0xe62847, 0x213350][i + 2]!
    for (const t of [-1, 0, 1]) {
      b.cyl(.129, .129, .32, 4.578, 1.298, u + t * .328, colour, LOOK.gloss, 14)
      b.cyl(.137, .137, .033, 4.578, 1.467, u + t * .328, STEEL, LOOK.metal, 14)
    }
  }
  // Leave the recess under the awning clear up to the drawer handles.
  shapes.push({ kind: 'box', at: [4.74, .57, 0], half: [.66, .57, 3.51] },
    { kind: 'box', at: [wall, 2.23, 0], half: [.24, 1.1, 3.78] },
    { kind: 'box', at: [4.32, 3.466, 0], half: [1.05, .17, 3.961] },
    { kind: 'box', at: [3.39, 3.919, 0], half: [.061, .347, 2.77] })
  for (const e of [-1, 1]) shapes.push({ kind: 'box', at: [4.41, 1.68, 3.666 * e], half: [.918, 1.68, .11] })
  counter.add(b.mesh())
  side = pylon
  b = new Batch()
  // A double-sided pylon can be read from the lift and the ring road.
  const u = -4.265, v = 2.33
  b.box(1.18, .423, .803, u, .23, v, INK, LOOK.metal, .042)
  for (const e of [-1, 1]) {
    b.cyl(.103, .124, 4.54, u + .379 * e, 2.27, v, TEAL, LOOK.metal, 12)
    b.box(.054, 2.176, .054, u + .379 * e, 1.63, v + .097, PAPER, LOOK.lamp, .012)
    label('CLOD', 3.082, 1.145, u, 4.46, v + e * .182, e > 0 ? 0 : Math.PI)
    label('CUSTOMS', 3.082, .783, u, 3.471, v + e * .182, e > 0 ? 0 : Math.PI)
  }
  b.box(3.237, 2.114, .35, u, 4.05, v, INK, LOOK.metal, .079)
  b.box(3.263, .104, .4, u, 5.116, v, GOLD, LOOK.lamp, .029)
  shapes.push({ kind: 'box', at: [u, 1.52, v], half: [.56, 1.52, .238] },
    { kind: 'box', at: [u, 4.05, v], half: [1.62, 1.053, .18] })
  pylon.add(b.mesh())
  group.userData.stir = 0
  s.add({ name: 'Clod Customs', at: [x, 0, z], cover: 'building', nature: 'fixed', value: 0, object: group, shapes })
  // Let the workshop camera pass behind either wall of the display.
  // Both stay solid and visible throughout ordinary play.
  return (eye?: THREE.Vector3): void => {
    counter.visible = !eye || eye.x < x + 3.25
    pylon.visible = !eye || eye.x > x - 2.48
    group.userData.stir++
  }
}
