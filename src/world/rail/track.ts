import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { YARD } from '../layout.ts'
import { EAST, LAP, RAIL, railAt, WEST } from './line.ts'

const { x, north, south, radius, gauge } = RAIL
const flat = { rx: -Math.PI / 2 }
const half = gauge / 2
const STEEL = 0x939396, STONE = 0x8b7f73, SLEEPER = 0x664032, TIMBER = 0xb68654

/** Form a continuous ribbon on each side of the gauge. The inner and
 * outer edges have different lengths, including the web below the cap. */
export function track(s: Site): void {
  const b = new Batch(), r = makeRng(3426)
  function strip(offset: number, w: number, top: number, h: number, color: number, look: Look): void {
    const a = radius + offset - w / 2, c = a + w
    for (const dir of [-1, 1]) {
      const z = dir < 0 ? north : south, angle = dir < 0 ? 0 : Math.PI
      b.box(w, h, south - north, x + dir * (radius + offset), top - h / 2, (north + south) / 2, color, look, 0)
      b.put(new THREE.RingGeometry(a, c, 72, 1, angle, Math.PI), color, look, x, top, z, flat)
      for (const edge of [a, c]) {
        const arc = new THREE.CylinderGeometry(edge, edge, h, 72, 1, true, angle + Math.PI / 2, Math.PI)
        if (edge === a) {
          arc.index!.array.reverse()
          arc.computeVertexNormals()
        }
        b.put(arc, color, look, x, top - h / 2, z)
      }
    }
  }
  strip(0, 1.843, -.002, .057, STONE, LOOK.asphalt)
  const count = Math.round(LAP / .562)
  for (let i = 0; i < count; ++i) {
    const { x: cx, z, yaw } = railAt(LAP * i / count)
    if (Math.abs(z - YARD) < 3.073) continue
    b.at(cx, 0, z, yaw, () => {
      b.box(1.295, .062, .187, 0, .012, 0, i % 4 ? SLEEPER : 0x725343, LOOK.wood, 0)
      for (const dir of [-1, 1]) {
        b.box(.188, .023, .135, dir * half, .048, 0, 0x504645, LOOK.metal, 0)
        b.box(.052, .029, .041, dir * (half + .07), .061, 0, STEEL, LOOK.metal, 0)
        b.box(r.range(.079, .165), .038, .144, dir * r.range(.755, 1.039), -.007, .023, i % 3 ? 0x968374 : 0x71666a, LOOK.matte, 0, { ry: r.range(-1, 1) })
      }
    })
  }
  for (const e of [-1, 1]) strip(e * half, .057, RAIL.rail, .083, STEEL, LOOK.metal)
  // Decking between the tracks leaves two narrow flangeways.
  for (const at of [WEST, EAST]) {
    for (let i = -10; i <= 10; i++) {
      const z = YARD + i * .288, color = i % 3 ? TIMBER : 0xb18a60
      b.box(.649, .059, .282, at, .048, z, color, LOOK.wood, 0)
      for (const e of [-1, 1]) b.box(.549, .059, .282, at + e * .736, .048, z, color, LOOK.wood, 0)
    }
    for (const e of [-1, 1]) b.box(.166, .021, 2.84, at + e * 3.36, .039, YARD + e * 1.505, 0xfff5cb, LOOK.paint, 0)
  }
  s.scene.add(b.mesh(false))
}
