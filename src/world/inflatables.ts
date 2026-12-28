import * as THREE from 'three'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'
import type { Spot } from './props.ts'

export const CASTLE = { x: 22, z: -85.5, ry: -.35 } as const
const RED = 0xe45167, SEA = 0x40b8ab, GOLD = 0xffc32e, BLUE = 0x24557f, VANILLA = 0xffedb9
const ACROSS = { rz: Math.PI / 2 }, ALONG = { rx: Math.PI / 2 }
const corners = [-3.8, 3.8].flatMap(u => [-3.8, 3.8].map(v => [u, v] as const))

function battlements(b: Batch): void {
  for (let i = 0; i < 4; i++) {
    b.put(new THREE.CapsuleGeometry(.5, 7, 5, 12), i % 2 ? SEA : RED, LOOK.gloss, 0, 1.26 + i * .66, -3.7, ACROSS)
    if (i < 3) for (const e of [-1, 1]) b.put(new THREE.CapsuleGeometry(.45, 7, 5, 12), i % 2 ? RED : SEA, LOOK.gloss, e * 3.7, 1.14 + i * .635, 0, ALONG)
  }
  for (let i = -2; i <= 2; i++) b.box(.75, .65, .78, i * 1.27, 3.86, -3.7, GOLD, LOOK.gloss, .2)
  for (const [x, z] of corners) {
    b.put(new THREE.CapsuleGeometry(.75, 3.48, 6, 20), SEA, LOOK.gloss, x, 2.2, z)
    b.cyl(.78, .81, .48, x, .48, z, BLUE, LOOK.gloss, 20)
    for (const y of [.24, .73, 3.84, 4.28]) b.ring(.749, .06, x, y, z, GOLD, LOOK.gloss, ALONG, 20)
    b.cyl(.786, .786, .38, x, 4.06, z, GOLD, LOOK.gloss, 20)
    for (let i = 0; i < 3; i++) b.cyl(.95 - (i + 1) * .303, .95 - i * .303, .56, x, 4.64 + i * .55, z, i === 1 ? RED : BLUE, LOOK.gloss, 20)
    b.ball(.2, x, 6.05, z, GOLD, LOOK.gloss)
    // A stitched arch and two gold mullions on each corner.
    b.at(x, 2.76, z, z < 0 ? Math.PI : 0, () => {
      for (const [size, at, c] of [[.35, .747, GOLD], [.282, .786, BLUE]] as const)
        b.box(size * 2, .62 + size * 1.4, .082, 0, 0, at, c, LOOK.gloss, .04)
          .cyl(size, size, .082, 0, .31 + size * .7, at, c, LOOK.gloss, 18, ALONG)
      b.box(.048, 1.2, .036, 0, .12, .841, GOLD, LOOK.gloss, .011)
      b.box(.61, .06, .036, 0, .05, .841, GOLD, LOOK.gloss, .011)
    })
  }
  // Two low, rounded steps where a walker can climb aboard.
  for (const [y, z, color] of [[.33, 5.19, SEA], [.665, 4.5, RED]] as const) {
    b.box(3.46, y, .97, 0, y / 2, z, color, LOOK.gloss, .16)
    for (const x of [-1.37, 1.37]) b.box(.12, .048, .68, x, y, z, VANILLA, LOOK.gloss, .022)
    for (const e of [-1, 1]) b.box(.47, .041, .112, e * .15, y, z, VANILLA, LOOK.gloss, .018, { ry: -e * .62 })
  }
}

export function bouncyCastle(s: Site): void {
  const { x, z, ry } = CASTLE
  const turrets: Shape[] = []
  for (const [u, v] of corners) {
    const points = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(u + Math.cos(i * Math.PI / 6) * .95, 4.4, v + Math.sin(i * Math.PI / 6) * .95))
    points.push(new THREE.Vector3(u, 6.1, v))
    turrets.push({ kind: 'post', r: .75, h: 4.4, at: [u, 2.2, v] }, { kind: 'hull', points }, { kind: 'ball', r: .2, at: [u, 6.05, v] })
  }
  const floor = new Batch(), object = new THREE.Group()
  const tube = new THREE.CapsuleGeometry(.555, 7.16, 4, 24, 22)
  const p = tube.getAttribute('position')
  // Tubes pushed together have broad shoulders. Keep the seam below
  // the soles shallow enough that a shoe can stand across it.
  for (let i = 0; i < p.count; i++) for (const axis of [0, 2]) {
    const n = p.getComponent(i, axis) / .555
    p.setComponent(i, axis, .555 * Math.sign(n) * Math.abs(n) ** .48)
  }
  tube.computeVertexNormals()
  for (let i = 0; i < 8; i++) floor.put(tube, i % 2 ? RED : GOLD, LOOK.gloss, -3.5 + i, .47, 0, ALONG)
  const mat = floor.mesh()
  object.add(prototype('battlements', battlements), mat)
  const bed = s.mats.castle = s.mats.fit(mat, 2.35)
  s.add({
    name: 'Bouncy castle', cover: 'street', value: 650, nature: 'fixed', at: [x, KERB, z], ry, bounce: .7, spring: .95, friction: .3,
    debris: { bit: 'puff', color: [0xf0a8b8, 0x8fd0c0], n: 8 }, object, ...bed.hooks(s),
    // The steps and turrets belong to the same body as the bed.
    onLand: (p, speed) => {
      const u = p.x - x, v = p.z - z
      if (speed > 2.5 && Math.abs(p.y - KERB - 1.88) < .22 &&
        Math.abs(u * Math.cos(ry) - v * Math.sin(ry)) < 3.5 && Math.abs(u * Math.sin(ry) + v * Math.cos(ry)) < 4) {
        s.events.mark('castle')
      }
    },
    shapes: [...turrets, { kind: 'box', half: [4, .5, 4], at: [0, .5, 0] }, { kind: 'box', half: [4, 1.6, .5], at: [0, 2, -3.6] },
      { kind: 'box', half: [.5, 1.2, 4], at: [-3.6, 1.6, 0] }, { kind: 'box', half: [.5, 1.2, 4], at: [3.6, 1.6, 0] },
      // A continuous rake follows the rounded nosings, just like the stairwells.
      { kind: 'hull', points: [-1.7, 1.7].flatMap(u => [new THREE.Vector3(u, .015, 5.94), new THREE.Vector3(u, .005, 3.85), new THREE.Vector3(u, 1, 4.04)]) }],
  })
}

export function trampoline(s: Site, [x, z]: Spot): void {
  const bed = new Batch(), object = new THREE.Group()
  // Concentric rows allow the canvas to bow while the padded rim stays put.
  bed.put(new THREE.RingGeometry(.19, 1.72, 40, 13), 0x272b39, LOOK.rubber, 0, .072, 0, { rx: -Math.PI / 2 })
  bed.put(new THREE.CircleGeometry(.195, 40), 0xffbe32, LOOK.rubber, 0, .074, 0, { rx: -Math.PI / 2 })
  const mat = bed.mesh()
  object.add(prototype('trampoline-frame', b => {
    b.ring(1.805, .145, 0, .043, 0, 0x297cc0, LOOK.gloss, ALONG, 40)
    b.ring(1.805, .055, 0, -.112, 0, 0xaab3c2, LOOK.metal, ALONG, 36)
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * i / 3
      b.at(Math.sin(a) * 1.68, 0, Math.cos(a) * 1.68, a, () => {
        b.pipe([[-.46, -.13, .04], [-.43, -.74, .06], [.43, -.74, .06], [.46, -.13, .04]], .041, 0xb9c4c6, LOOK.metal, 6)
        b.box(.122, .03, .254, 0, .18, .12, GOLD, LOOK.gloss, .012)
      })
    }
  }), mat)
  s.add({
    name: 'Trampoline', cover: 'street', value: 480, nature: 'fixed', at: [x, .8, z], bounce: .7, spring: 1.1, friction: .4, object,
    onLand: (_, speed) => { if (speed > 2.5) s.events.mark('trampoline') },
    shapes: [{ kind: 'post', r: 1.9, h: .2 }], debris: { bit: 'star', color: [GOLD, 0x5fc0d0], n: 14 }, ...s.mats.fit(mat, 1.68).hooks(s),
  })
}
