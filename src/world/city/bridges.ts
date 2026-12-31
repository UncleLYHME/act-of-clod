import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { STUDIO } from '../layout.ts'
import { AVENUE, BRIDGES, RIVER, crown } from './avenues.ts'
import { DEPTH } from './extent.ts'
import { span as steel, spanBars, transoms } from './spans.ts'
import { surfaceStreets } from './surfacing.ts'

const { x: centre, span, ramp, edge, high } = RIVER
const approach = Array.from({ length: 13 }, (_, i) => span + i * ramp / 12)
const stations = [...approach.map(x => -x).reverse(), ...approach]

/** One welded, double-sided deck. No end faces at the ramp joints for
 * a tyre to catch. A person can wade underneath without entering the road. */
export function deck(): THREE.BufferGeometry {
  const points: number[] = [], triangles: number[] = []
  for (const x of stations) {
    const n = points.length / 3, y = crown(x + centre)
    points.push(x, y, -edge, x, y, edge, x, y - .37, edge, x, y - .37, -edge)
    if (!n) continue
    for (let i = 0; i < 4; i++) {
      const a = n + i, b = n + (i + 1) % 4
      triangles.push(a - 4, b - 4, a, a, b - 4, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  return g.setIndex(triangles)
}

function girder(b: Batch, shapes: Shape[], a: number, c: number, index: number) {
  const lo = crown(centre + a), hi = crown(centre + c)
  const rz = Math.atan2(hi - lo, c - a), x = (a + c) / 2, y = (lo + hi) / 2
  const w = Math.hypot(c - a, hi - lo)
  const paint = [0x498581, 0x375c77, 0xb75841][index]!
  b.box(w + .012, .37, edge * 2, x, y - .185, 0, 0x605963, LOOK.matte, 0, { rz })
  b.box(w + .004, .031, AVENUE * 2, x, y + .006, 0, 0x747580, LOOK.asphalt, 0, { rz })
  if (a === -span) {
    for (let i = -6; i <= 6; i++) b.box(2.45, .01, .14, i * 4.8, y + .029, 0, 0xf4e8d3, LOOK.matte, 0)
  } else if (Math.round((Math.abs(x) - span) * 12 / ramp - .5) % 2 === 1)
    b.box(w, .01, .14, x, y + .029, 0, 0xf4e8d3, LOOK.matte, 0, { rz })
  for (const e of [-1, 1]) {
    const z = e * 6.3
    b.box(w + .008, .04, edge - AVENUE, x, y, e * (edge + AVENUE) / 2, 0xd7c6ac, LOOK.paving, 0, { rz })
      .box(w, .01, .115, x, y + .029, e * (AVENUE - .22), 0xe9b756, LOOK.matte, 0, { rz })
      .box(w + .04, .39, .36, x, y + .045, z, 0x9a9084, LOOK.matte, 0, { rz })
      .box(w + .04, .127, .17, x, y + 1.105, z, paint, LOOK.metal, 0, { rz })
      .box(w + .04, .08, .09, x, y + .611, z, 0x4c4651, LOOK.metal, 0, { rz })
    // Rotate the local slope into the long (x) axis.
    shapes.push({ kind: 'box', half: [.17, .59, w / 2 + .02], at: [x, y + .58, z], ry: Math.PI / 2, rx: -rz })
  }
}

function crossing(s: Site, bridge: number, index: number, surface: THREE.BufferGeometry) {
  const b = s.scenery, shapes: Shape[] = [{ kind: 'mesh', geometry: surface, smooth: true }]
  b.at(centre, 0, bridge, 0, () => {
    b.at(0, high, 0, 0, () => steel(b, index))
    for (const [x, y] of transoms(index))
      shapes.push({ kind: 'box', half: [.17, .17, 6.42], at: [x, high + y, 0] })
    for (const bar of spanBars(index)) for (const e of [-1, 1])
      shapes.push({ kind: 'box', half: [bar.w / 2, bar.h / 2, Math.min(.31, bar.w / 2)], at: [bar.x, high + bar.y, e * 6.3] })
    for (let i = 1; i < stations.length; i++) girder(b, shapes, stations[i - 1]!, stations[i]!, index)
    for (const e of [-1, 1]) {
      for (let x = -60; x <= 60; x += 2) {
        b.box(.108, .98, .147, x, crown(centre + x) + .59, e * 6.3, 0x434550, LOOK.metal, 0)
      }
      for (const side of [-1, 1]) {
        const x = e * 24, z = side * 5.62
        b.cyl(.83, 1, high - .23, x, (high - .23) / 2, z, 0x90847c, LOOK.plaster, 10)
          .box(3.3, .39, 2.18, x, high - .52, z, 0xb2a594, LOOK.paving, 0)
        shapes.push({ kind: 'post', r: .98, h: high - .23, at: [x, (high - .23) / 2, z] })
      }
    }
  })
  s.add({ name: ['Burnside Bridge', 'Morrison Bridge', 'Hawthorne Bridge'][index]!, nature: 'fixed', cover: 'street',
    at: [centre, 0, bridge], value: 650, friction: .75, bounce: 0, shapes })
}

export function eastBank(s: Site) {
  const b = s.scenery
  surfaceStreets(b)
  const surface = deck()
  BRIDGES.forEach((bridge, index) => crossing(s, bridge, index, surface))
  // Recess the towpaths below the deck. Repeated gaps in the stonework
  // give swimmers and cars a way back onto dry land on both banks.
  for (const e of [-1, 1]) {
    const x = centre + e * RIVER.half
    b.box(5.34, .052, DEPTH * 2, x + e * 2.67, -.016, STUDIO.z, 0xc8b7a3, LOOK.setts, 0)
    for (let z = -331; z <= 293; z += 48) {
      b.box(.88, .823, 43, x + e * .42, .406, z, 0x998072, LOOK.brick, 0)
        .box(.98, .106, 43, x + e * .42, .863, z, 0xd6c4ad, LOOK.matte, 0)
      s.add({ name: 'River wall', cover: 'street', value: 85, nature: 'fixed', at: [x + e * .42, .456, z],
        shapes: [{ kind: 'box', half: [.49, .46, 21.5] }] })
    }
  }
}
