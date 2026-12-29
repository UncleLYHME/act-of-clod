import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'

export const MILL = { x: -53, z: -129, spindle: 14.86, hub: 5.153, tilt: -.157 }
const OAK = 0x86452d, INK = 0x26363b, CREAM = 0xffedbe, RUSSET = 0xb6452c, GOLD = 0xe6a443
const STEP = Math.PI / 4, C = Math.cos(STEP / 2), T = Math.tan(STEP / 2)
const base = 4.212, deck = 4.52, crown = 14.375, narrow = 2.355
const rise = crown - deck, rake = (base - narrow) / rise

function light(b: Batch, y: number): void {
  const z = base - (y - deck) * rake
  b.box(1.07, 1.44, .432, 0, y, z, INK, LOOK.wood, .034)
    .box(.892, 1.302, .12, 0, y, z + .228, CREAM, LOOK.paint, .018)
    .box(.764, 1.186, .035, 0, y, z + .291, 0xffc36b, LOOK.lamp, 0)
    .box(.055, 1.268, .035, 0, y, z + .33, CREAM, LOOK.paint, 0)
    .box(1.195, .13, .59, 0, y - .761, z + .113, CREAM, LOOK.paint, .015)
    .box(1.158, .116, .66, 0, y + .727, z + .091, RUSSET, LOOK.paint, .016, { rx: .163 })
  for (const dy of [-.22, .22]) b.box(.83, .049, .05, 0, y + dy, z + .324, CREAM, LOOK.paint, 0)
}

function frame(b: Batch, shapes: Shape[], i: number): void {
  const a = i * STEP, x = Math.sin(a), z = Math.cos(a), half = base * T
  if (i % 2) {
    // The four diagonals are solid. A small barred window lights each bay.
    b.box(2 * half + .135, 4.36, .295, 0, 2.18, base, 0xeed5a8, LOOK.plaster, 0)
      .box(2 * half + .142, .594, .344, 0, .3, base, 0xa4543d, LOOK.brick, 0)
    shapes.push({ kind: 'box', half: [half + .06, 2.16, .157], at: [x * base, 2.16, z * base], ry: a })
    for (const e of [-1, 1]) {
      b.box(1.514, 1.34, .052, 0, 2.11, base + e * .159, INK, LOOK.paint, 0)
        .box(1.342, 1.17, .044, 0, 2.11, base + e * .179, 0xffcd85, LOOK.lamp, 0)
        .box(1.58, .13, .154, 0, 1.413, base + e * .213, OAK, LOOK.wood, 0)
        .box(1.412, .064, .057, 0, 2.111, base + e * .21, INK, LOOK.paint, 0)
      for (const k of [-1, 1]) b.box(.064, 1.244, .057, k * .242, 2.11, base + e * .21, INK, LOOK.paint, 0)
    }
  } else {
    for (const e of [-1, 1]) {
      const u = 1.548 * e
      b.box(.351, 3.96, .417, u, 1.98, base, OAK, LOOK.wood, .014)
        .box(.462, .536, .494, u, .268, base, INK, LOOK.metal, .024)
        .box(.474, .097, .5, u, .534, base, GOLD, LOOK.metal, .011)
        .box(1.154, .183, .28, u - e * .397, 3.287, base, OAK, LOOK.wood, .012, { rz: -e * .81 })
      shapes.push({ kind: 'box', half: [.202, 1.88, .228], at: [x * base + z * u, 1.88, z * base - x * u], ry: a })
    }
    b.box(3.54, .713, .322, 0, 3.943, base, INK, LOOK.wood, .022)
    shapes.push({ kind: 'box', half: [half, .415, .186], at: [x * base, 3.976, z * base], ry: a })
  }
  // Gallery with a projecting floor, braced from the masonry.
  const reach = 5.325
  if (i % 2) for (const end of [-1, 1]) b.box(.161, .172, 1.72, end * 1.48, 3.71, 4.857, OAK, LOOK.wood, 0, { rx: -.74 })
  for (let n = -3; n <= 3; n++)
    b.box(.087, 1.145, .092, n * reach * T / 3.5, 5.097, reach, INK, LOOK.wood, 0)
  for (const h of [4.7, 5.61]) {
    b.box(reach * T * 2 + .069, .112, .129, 0, h, reach, h > 5 ? GOLD : INK, LOOK.wood, 0)
    shapes.push({ kind: 'box', half: [reach * T, .058, .066], at: [x * reach, h, z * reach], ry: a })
  }
  b.at(0, 0, 0, STEP / 2, () => b.box(.188, rise + .21, .188, 0, deck + rise / 2, (base + narrow) / (2 * C),
    0x4c4344, LOOK.wood, 0, { rx: -Math.atan(rake / C) }))
}

/** Limewashed brick base and an octagonal timber smock. The street
 * runs through the grinding floor in both directions. */
export function smock(s: Site): void {
  const { x, z } = MILL, root = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
  for (let i = 0; i < 8; i++) {
    const a = i * STEP
    b.at(0, 0, 0, a, () => {
      frame(b, shapes, i)
      light(b, i % 2 ? 9.618 : 6.572)
      if (i % 2 === 0 && i !== 0) light(b, 12.537)
    })
    if (i % 2 === 0) {
      const front = sign(['THE DAILY GRIND'], 3.32, .594, { bg: '#173d41', ink: '#ffedbb', border: '#d69845', backlit: true })
      front.position.set((base + .18) * Math.sin(a), 3.946, (base + .18) * Math.cos(a))
      front.rotation.y = a
      root.add(front)
    }
  }
  const skirt = { ry: STEP / 2 }
  b.cyl(5.52 / C, 5.52 / C, .252, 0, deck - .126, 0, INK, LOOK.wood, 8, skirt)
    .cyl(5.54 / C, 5.54 / C, .073, 0, deck - .088, 0, RUSSET, LOOK.paint, 8, skirt)
    .cyl(narrow / C, base / C, rise, 0, (deck + crown) / 2, 0, 0x39454c, LOOK.wood, 8, skirt)
  for (let i = 1; i < 24; i++) {
    const y = i * rise / 24, r = (base - y * rake) / C
    b.cyl(r + .029, r + .057, .062, 0, y + deck, 0, i % 3 ? 0x29353c : 0x505558, LOOK.wood, 8, skirt)
  }
  b.cyl(2.87, 2.902, .266, 0, crown, 0, CREAM, LOOK.wood, 24)
    .spin([[2.92, 0], [2.94, .33], [2.71, .56], [2.459, 1.53], [2.223, 1.838], [1.49, 2.282],
      [.732, 2.638], [.177, 3.148], [0, 3.417]], 0, crown, 0, 0x216060, LOOK.metal, 28)
    .cyl(.45, .54, .181, 0, crown + 2.969, 0, GOLD, LOOK.gloss, 18)
    .cyl(.055, .082, 1.519, 0, 17.94, 0, INK, LOOK.metal, 10)
    .ball(.177, 0, 18.699, 0, GOLD, LOOK.gloss)
  const upper: THREE.Vector3[] = []
  for (const [h, r] of [[deck, base], [crown, narrow]] as const) {
    for (let i = 0; i < 8; i++) {
      const a = STEP * (i + .5)
      upper.push(new THREE.Vector3(r * Math.sin(a) / C, h, r * Math.cos(a) / C))
    }
  }
  const floor = upper.slice(0, 8).map(p => p.clone().multiplyScalar(5.52 / base).setY(deck))
  shapes.push({ kind: 'hull', points: [...floor, ...floor.map(p => p.clone().setY(deck - .252))] },
    { kind: 'hull', points: upper }, { kind: 'post', r: 2.57, h: 1.6, at: [0, 15.175, 0] },
    { kind: 'ball', r: 1.47, at: [0, 15.627, 0] })
  // Rafters and light beneath the gallery.
  for (const u of [-3, -1.5, 1.5, 3]) b.box(.153, .211, 7.995, u, 4.16, 0, OAK, LOOK.wood, 0)
  for (const e of [-1, 1]) for (const side of [-1, 1]) {
    b.cyl(.041, .069, .689, 2 * e, 3.925, 2 * side, INK, LOOK.metal, 8)
      .cyl(.108, .385, .217, 2 * e, 3.534, 2 * side, RUSSET, LOOK.gloss, 12)
      .ball(.161, 2 * e, 3.414, 2 * side, 0xffd673, LOOK.lamp)
  }
  root.add(b.mesh())
  s.add({ name: 'The Daily Grind', at: [x, 0, z], ry: Math.PI, cover: 'building', nature: 'fixed', value: 880, shapes, object: root })
}
