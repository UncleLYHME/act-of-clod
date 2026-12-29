import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { fish, STOCK } from './fish.ts'
import type { Reflection } from './reflection.ts'

const IRON = 0x18464b, EDGE = 0x6caa9c, BRASS = 0xe6a03c, IVORY = 0xffe8bc, GLAZE = 0x579796
const Z = -214.7, FRONT = -209.84, DEPTH = 10.3, EAVES = 4.22
export const COUNTER = -211.52, BAYS = [5.26, 9.74, 14.22]
const xTurn = Math.PI / 2

// The mesh pool chooses detail by distance to the object's origin.
// Keep the arcade's metre-wide fittings sharp from across the quay.
function local(b: Batch): THREE.Mesh {
  const mesh = b.mesh()
  mesh.geometry.translate(0, 0, -Z)
  mesh.position.z = Z
  return mesh
}

function chandelier(b: Batch, x: number, y: number, z: number, h: number): void {
  b.cyl(.021, .021, h, x, y + h / 2, z, IRON, LOOK.metal, 6)
  b.cyl(.064, .082, .129, x, y, z, BRASS, LOOK.metal, 9)
  b.cyl(.101, .328, .184, x, y - .134, z, 0xba4933, LOOK.paint, 12)
  b.cyl(.317, .323, .031, x, y - .232, z, IVORY, LOOK.glow, 12)
  b.gem(.123, 1, x, y - .25, z, 0xffdb86, LOOK.lamp)
}

/** Cast iron, a glazed transom and a striped canvas valance at
 * the front of each bay. Sheltered sides flank an open central aisle. */
function wing(s: Site, side: number, reflection: Reflection): void {
  const b = new Batch(), posts = new Batch(), shapes: Shape[] = []
  const centre = side * BAYS[1]!, w = 13.74, h = DEPTH / 2, rise = 1.94, slope = Math.atan2(rise, h)
  for (const e of [-1, 1]) {
    const length = Math.hypot(h, rise), y = EAVES + rise / 2, z = Z + e * h / 2, rx = e * slope
    b.box(w, .134, length, centre, y, z, 0x335965, LOOK.paint, 0, { rx })
    for (let i = -9; i <= 9; i++) b.box(.055, .094, length, centre + i * .736, y + .065, z, 0x528188, LOOK.paint, 0, { rx })
    shapes.push({ kind: 'box', half: [w / 2, .067, length / 2], at: [centre, y, z], rx })
    const end = Z + e * 4.86
    b.box(w, .84, .083, centre, 3.87, end, GLAZE, [.16, .35, .078, 0], 0)
    for (let i = -12; i <= 12; i++) b.box(.043, .77, .13, centre + i * .56, 3.846, end, IRON, LOOK.paint, 0)
    for (const y of [3.42, 4.19]) b.box(w, .151, .258, centre, y, end, IRON, LOOK.paint, 0)
    b.box(w, .051, .276, centre, 4.18, end, BRASS, LOOK.paint, 0)
    shapes.push({ kind: 'box', half: [w / 2, .478, .128], at: [centre, 3.827, end] })
    for (let i = 0; i <= 3; i++) {
      const x = (3.02 + i * 4.48) * side
      posts.cyl(.099, .12, 3.59, x, 1.795, end, IRON, LOOK.paint, 9)
      shapes.push({ kind: 'post', h: 3.56, r: .136, at: [x, 1.78, end] })
      posts.cyl(.153, .216, .64, x, .32, end, IRON, LOOK.paint, 9)
      posts.cyl(.267, .129, .29, x, 3.243, end, EDGE, LOOK.paint, 9)
      for (const y of [.13, .61, 2.91, 3.08]) posts.cyl(.175, .182, .058, x, y, end, BRASS, LOOK.metal, 9)
      for (const u of [-1, 1]) if (i + u >= 0 && i + u <= 3) {
        posts.box(1.27, .069, .091, x + .499 * u * side, 2.99, end, IRON, LOOK.paint, 0, { rz: .68 * u * side })
      }
      // The inner truss follows the slope of the standing seam roof.
      b.box(.151, .173, length, x, EAVES + .76, z, IRON, LOOK.paint, 0, { rx })
      b.box(.14, .16, h, x, 4.1, z, IRON, LOOK.paint, 0)
      b.box(.132, 1.84, .124, x, 5, Z + e * .064, EDGE, LOOK.paint, 0)
    }
  }
  b.cyl(.16, .16, w, centre, EAVES + rise, Z, EDGE, LOOK.paint, 10, { rz: xTurn })
  for (const [i, bay] of BAYS.entries()) {
    const x = bay * side, color = STOCK[i]!.bar, z = FRONT + .78
    const a = new Batch()
    for (let j = -6; j <= 6; j++) {
      const c = j % 2 ? IVORY : color
      a.box(.34, .051, 1.73, j * .34, 3.152, 0, c, LOOK.matte, 0, { rx: .341 })
      a.box(.34, .224, .054, j * .34, 2.758, .805, c, LOOK.matte, 0)
      a.cyl(.169, .169, .053, j * .34, 2.667, .805, c, LOOK.matte, 12, { rx: xTurn, s: [1, 1, .69] })
    }
    const awning = a.mesh()
    awning.position.set(x, 0, z)
    s.scene.add(awning)
    reflection.add(awning)
    shapes.push({ kind: 'box', half: [2.207, .04, .865], at: [x, 3.152, z], rx: .341 },
      { kind: 'box', half: [2.207, .153, .029], at: [x, 2.704, z + .805] })
    for (const u of [-1, 1]) {
      b.box(.032, .048, 1.79, x + u * 2.174, 3.152, z, BRASS, LOOK.metal, 0, { rx: .341 })
      chandelier(posts, x + u * 1.21, 2.77, COUNTER - .085, 1.32)
    }
    b.box(4.44, .076, .089, x, 4.076, COUNTER - .085, IRON, LOOK.metal, 0)
    b.box(4.44, .076, .089, x, 4.076, Z - 1.62, IRON, LOOK.metal, 0)
    chandelier(posts, x, 3.151, Z - 1.62, .91)
  }
  const object = new THREE.Group()
  object.add(local(b), local(posts))
  s.add({ name: 'Fish hall', nature: 'fixed', at: [0, 0, 0], object, cover: 'building', value: 480, shapes })
  reflection.add(object)
}

/** Same hour as the clock tower. Carry the second hand on its own pivot. */
function clock(b: Batch): THREE.Mesh {
  const y = 6.113, z = FRONT + 1.14
  b.cyl(1.16, 1.16, .342, 0, y, z, IRON, LOOK.paint, 36, { rx: xTurn })
  b.cyl(1.012, 1.012, .115, 0, y, z + .173, IVORY, LOOK.glow, 36, { rx: xTurn })
  b.ring(1.063, .048, 0, y, z + .211, BRASS, LOOK.metal, {}, 36)
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12
    b.box(.076, i % 3 ? .147 : .259, .026, .84 * Math.sin(a), y + .84 * Math.cos(a), z + .238, IRON, LOOK.paint, 0, { rz: -a })
  }
  b.box(.087, .581, .032, .181, y + .19, z + .256, IRON, LOOK.paint, 0, { rz: -.76 })
  b.box(.063, .744, .036, -.272, y + .22, z + .29, IRON, LOOK.paint, 0, { rz: .896 })
  b.cyl(.08, .08, .116, 0, y, z + .328, BRASS, LOOK.metal, 12, { rx: xTurn })
  const hand = prototype('market-seconds', b => b.box(.029, 1.076, .031, 0, .319, 0, 0xce2e24, LOOK.paint, 0)
    .ball(.052, 0, -.197, 0, 0xce2e24, LOOK.paint))
  hand.position.set(0, y, z + .339)
  return hand
}

function gallery(s: Site, reflection: Reflection): THREE.Mesh {
  const b = new Batch(), badge = new Batch(), shapes: Shape[] = []
  const run = 3.32, rise = 2.42, length = Math.hypot(run, rise), slope = Math.atan2(rise, run)
  const d = DEPTH + .86, roof = Z + .284
  for (const e of [-1, 1]) {
    const rz = -e * slope
    const x = run * e / 2, y = 6.47
    b.box(length, .141, d, x, y, roof, IRON, LOOK.paint, 0, { rz })
    shapes.push({ kind: 'box', half: [d / 2, .07, length / 2], at: [x, y, roof], ry: xTurn, rx: -rz })
    for (const u of [-1, 1]) {
      const end = roof + u * d / 2
      b.box(length, .188, .177, x, y, end, EDGE, LOOK.paint, 0, { rz })
      b.box(length, .058, .197, x, y, end, IVORY, LOOK.glow, 0, { rz })
      b.box(.256, 5.57, .263, e * 3.02, 2.785, end, IRON, LOOK.paint, 0)
      shapes.push({ kind: 'box', half: [.139, 2.785, .139], at: [e * 3.02, 2.785, end] })
      for (const y of [.12, .75, 2.97, 3.44, 4.49, 5.16]) b.box(.359, .12, .366, e * 3.02, y, end, BRASS, LOOK.metal, 0)
      b.box(1.78, .158, .21, e * 2.364, 3.493, end, IRON, LOOK.paint, 0, { rz: -.631 * e })
      b.ring(.227, .05, e * 2.573, 3.633, end, BRASS, LOOK.metal, {}, 15)
      for (let j = 1; j < 6; j++) {
        const height = 2.37 - j * .376
        b.box(.065, height, .126, e * j * .518, 5.2 + height / 2, end, EDGE, LOOK.paint, 0)
      }
    }
    b.box(.134, .165, d, e * 3.02, 5.32, roof, IRON, LOOK.paint, 0)
    for (let j = -3; j <= 3; j++) b.box(.064, 1.28, .065, e * 3.02, 4.77, Z + 1.6 * j, EDGE, LOOK.metal, 0)
    badge.at(e * 2.106, 5.259, FRONT + 1.16, e < 0 ? 0 : Math.PI, () => fish(badge, STOCK[0], true, true), 1.84)
  }
  b.cyl(.122, .122, d, 0, 7.634, roof, EDGE, LOOK.paint, 10, { rx: xTurn })
  for (const u of [-1, 1]) {
    const end = roof + u * d / 2
    b.box(6.48, 1.18, .438, 0, 4.422, end, IRON, LOOK.paint, 0)
    b.box(6.41, .088, .5, 0, 5.035, end, BRASS, LOOK.paint, 0)
    for (let i = -12; i <= 12; i++) b.gem(.046, 0, i * .254, 3.898, end + .22 * u, 0xffdf7b, LOOK.lamp)
    shapes.push({ kind: 'box', half: [3.24, .616, .225], at: [0, 4.422, end] })
    const board = sign([u === 1 ? 'FISH MARKET' : 'FERRY TO TOWN'], 5.785, .883, { bg: '#123a41', ink: '#fff0c5', border: '#fab451', backlit: true })
    board.rotation.y = u < 0 ? Math.PI : 0
    board.position.set(0, 4.465, end + u * .232)
    s.scene.add(board)
  }
  const hand = clock(b)
  shapes.push({ kind: 'post', r: 1.155, h: .49, at: [0, 6.113, FRONT + 1.14], axis: 'z' })
  const object = new THREE.Group()
  object.add(local(b), local(badge))
  s.add({ name: 'Fish market clock', at: [0, 0, 0], nature: 'fixed', value: 880, cover: 'building', object, shapes })
  s.scene.add(hand)
  reflection.add(object)
  return hand
}

export function arcade(s: Site, reflection: Reflection): (time: number) => void {
  const b = new Batch()
  s.yards.paving(0, -214.481, 51.47, 16.562)
  b.box(51.47, .04, 16.562, 0, -.012, -214.481, 0x968579, LOOK.setts, 0)
  b.box(5.68, .04, 16.49, 0, .001, -214.467, 0xbd9c7b, LOOK.paving, 0)
  for (const e of [-1, 1]) {
    b.box(.225, .041, 16.492, e * 2.874, .008, -214.467, IVORY, LOOK.paint, 0)
    b.box(.065, .041, 16.492, e * 2.632, .008, -214.467, IRON, LOOK.paint, 0)
    wing(s, e, reflection)
  }
  s.scene.add(local(b))
  const seconds = gallery(s, reflection)
  return t => { seconds.rotation.z = -t * TAU / 60 }
}
