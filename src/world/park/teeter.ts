import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Balance, COURT } from './balance.ts'

export const RED = 0xe23d2b, SEA = 0x087b88, NAVY = 0x1a3850, SUN = 0xffb724, MILK = 0xfff3d3
const TRIM = 0xaeb7bb, BLACK = 0x2d2531
const { x, z, axle, seat, end } = COURT
const flat = { rx: Math.PI / 2 }, sideways = { rz: Math.PI / 2 }

function support(s: Site) {
  const b = new Batch()
  b.cyl(.103, .103, 1.159, 0, axle, 0, TRIM, LOOK.metal, 14, sideways)
  for (const side of [-1, 1]) {
    const u = side * .407
    b.box(.308, .089, .927, u, .025, 0, NAVY, LOOK.metal, .028)
    for (const e of [-1, 1]) {
      b.cyl(.094, .113, .62, u, .332, .147 * e, SEA, LOOK.gloss, 12, { rx: -.454 * e })
      b.cyl(.053, .054, .047, u, .09, .365 * e, TRIM, LOOK.metal, 6)
    }
    b.cyl(.147, .147, .219, u, axle, 0, NAVY, LOOK.metal, 14, sideways)
    b.cyl(.084, .084, .06, .564 * side, axle, 0, SUN, LOOK.gloss, 9, sideways)
    // Heavy rubber bumpers under both ends.
    b.cyl(.221, .26, .063, 0, .029, side * 2.693, NAVY, LOOK.metal, 16)
    b.cyl(.185, .204, .079, 0, .089, side * 2.693, BLACK, LOOK.rubber, 16)
  }
  s.add({ name: 'Fulcrum', cover: 'street', value: 90, nature: 'fixed', at: [x, 0, z], object: b.mesh(),
    shapes: [{ kind: 'box', half: [.523, .349, .295], at: [0, .347, 0] },
      ...[-1, 1].map(e => ({ kind: 'post', r: .21, h: .124, at: [0, .062, e * 2.693] } as const))] })
}

export function teeter(s: Site, motion: Balance): Thing {
  support(s)
  const b = new Batch()
  b.box(.418, .163, end * 2 - .046, 0, .003, 0, SUN, LOOK.gloss, .05)
  b.box(.448, .064, 3.249, 0, .081, 0, NAVY, LOOK.gloss, .03)
  const shapes: Shape[] = [{ kind: 'box', half: [.222, .094, 1.624], at: [0, .017, 0] }]
  for (const e of [-1, 1]) {
    const z0 = e * seat, paint = e > 0 ? RED : SEA
    b.box(1.206, .159, 1.306, 0, .008, z0, paint, LOOK.gloss, .068)
    b.box(1.134, .058, 1.23, 0, .081, z0, paint, LOOK.rubber, .027)
    b.ring(.484, .029, 0, .104, z0, MILK, LOOK.paint, flat, 32)
    for (const side of [-1, 1]) {
      b.cyl(.041, .041, .016, side * .521, .111, z0 + e * .515, TRIM, LOOK.metal, 6)
      b.cyl(.069, .081, .121, side * .242, .112, e * 1.549, NAVY, LOOK.gloss, 10)
    }
    b.pipe([[-.242, .071, e * 1.549], [-.242, .718, e * 1.549], [-.208, .795, e * 1.549],
      [-.147, .826, e * 1.549], [.147, .826, e * 1.549], [.208, .795, e * 1.549],
      [.242, .718, e * 1.549], [.242, .071, e * 1.549]], .043, paint, LOOK.gloss, 22)
    b.cyl(.055, .055, .333, 0, .824, e * 1.549, BLACK, LOOK.rubber, 10, sideways)
    shapes.push({ kind: 'box', half: [.597, .092, .654], at: [0, .018, z0] },
      { kind: 'box', half: [.267, .396, .056], at: [0, .482, e * 1.549] })
  }
  // Bullseye on the near end, sprung rubber cup on the other.
  b.cyl(.294, .29, .012, 0, .11, seat, 0xffc338, LOOK.paint, 26)
  b.cyl(.148, .148, .012, 0, .117, seat, RED, LOOK.paint, 19)
  b.cyl(.244, .16, .063, 0, .139, -seat, NAVY, LOOK.gloss, 18)
  b.ring(.222, .046, 0, .191, -seat, SUN, LOOK.gloss, flat, 22)
  const thump = (d: number, speed: number) => {
    motion.land(d, speed)
    if (speed > 2) s.sound.play('hinge', { at: { x, y: axle, z: z + d }, k: .61 })
  }
  return s.add({ name: 'Duck seesaw', cover: 'street', value: 240, nature: 'moved',
    at: [x, axle, z], shapes, object: b.mesh(), grip: Infinity, pivot: true, mass: 85,
    onLand: (at, speed) => thump(at.z - z, speed),
    onSmack: (_, hit) => thump(hit.at.z - z, 2.65),
    onStrike: (_, hit) => {
      // Rock the beam under a dive or a car. A rolling duck cannot
      // launch itself, nor does passing traffic earn the jumping prize.
      if (!hit.by || hit.by.mass > 5) thump(hit.at.z - z, Math.min(2.81, hit.speed))
      return 0
    },
  })
}

export function duck(): THREE.Mesh {
  const b = new Batch(), yellow = 0xffc428
  b.ball(.212, 0, -.064, 0, yellow, LOOK.gloss, { s: [1.032, .762, 1.053] })
  b.ball(.16, 0, .093, .043, 0xffcf33, LOOK.gloss)
  b.ball(.08, 0, -.051, -.18, yellow, LOOK.gloss, { s: [.89, .88, 1.32], rx: .477 })
  b.ball(.105, 0, .062, .183, 0xff6e21, LOOK.gloss, { s: [1, .431, .765] })
  b.ball(.081, 0, .031, .184, 0xdb481b, LOOK.gloss, { s: [1, .319, .758] })
  for (const e of [-1, 1]) {
    b.ball(.027, e * .083, .134, .167, NAVY, LOOK.gloss)
    b.gem(.008, 1, e * .087, .143, .19, MILK, LOOK.glow)
    b.ball(.106, e * .183, -.059, -.018, SUN, LOOK.gloss, { s: [.428, .747, 1.165], rx: .193 })
  }
  return b.mesh()
}
