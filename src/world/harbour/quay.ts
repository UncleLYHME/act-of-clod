import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { makeRng } from '../../core/math.ts'
import type { Shape } from '../../physics/thing.ts'
import { place, type Site } from '../context.ts'
import { DECK, EAST, LIGHT, NORTH, SOUTH, QUAY, WHARF } from './chart.ts'
import type { Water } from './water.ts'

const BEAM = 0x614334, BAND = 0x414953, WHITE = 0xf9ecd5, PAINT = 0x12696a
const OAK = [0xbf8559, 0xb7784e, 0xcc9467, 0xc78955]
const WIDTH = QUAY.width

/** Raised quays with a walk all the way round and slipways in the corners.
 * Low tide means someone who falls in can walk straight back out. */
export function quay(s: Site, water: Water): void {
  const b = new Batch(), shapes: Shape[] = [], rng = makeRng(701)
  function bank(x: number, z: number, ry: number, w: number, slip: boolean): void {
    const at = place(x, z, ry)
    b.at(x, 0, z, ry, () => {
      b.box(w, DECK, WIDTH, 0, DECK / 2, WIDTH / 2, 0x9d8e84, LOOK.paving, 0)
      b.box(w, .83, .07, 0, .42, -.012, 0x705b54, LOOK.brick, 0)
      shapes.push({ kind: 'box', half: [w / 2, DECK / 2, WIDTH / 2], at: at(0, DECK / 2, WIDTH / 2), ry })
      const slabs = Math.ceil(w / 2.11)
      for (let i = 0; i < slabs; i++) {
        const dx = w * ((i + .5) / slabs - .5)
        b.box(w / slabs - .022, .186, .48, dx, DECK - .076, .168, i % 3 ? 0xd9c3a0 : 0xe8cda5, LOOK.matte, 0)
      }
      const ramp = (u: number, rise: number, width: number, run: number, start: number, side: number) => {
        const rx = Math.atan2(rise, run) * side, d = Math.hypot(run, rise)
        const cy = DECK - rise / 2 - .09 / Math.cos(rx), cz = start + side * run / 2
        b.box(width, .18, d, u, cy, cz, side < 0 ? 0xbb9f79 : 0xab9480, LOOK.paving, 0, { rx })
        shapes.push({ kind: 'box', half: [width / 2, .09, d / 2], at: at(u, cy, cz), rx, ry })
      }
      ramp(0, DECK + .056, slip ? w : w + 2 * WIDTH, QUAY.ramp, WIDTH, 1)
      if (slip) for (const e of [-1, 1]) {
        const u = e * 34
        ramp(u, DECK + .04, 5.8, 4.3, 0, -1)
        for (const edge of [-1, 1]) {
          b.box(.13, .025, 3.17, u + edge * 2.66, DECK + .023, 1.69, 0xf3b63f, LOOK.paint, 0)
          b.cyl(.116, .13, .9, u + edge * 3.32, DECK + .45, .2, PAINT, LOOK.paint, 10)
          b.cyl(.126, .126, .15, u + edge * 3.32, DECK + .78, .2, WHITE, LOOK.paint, 10)
          shapes.push({ kind: 'post', r: .128, h: .9, at: at(u + edge * 3.32, DECK + .45, .2) })
        }
      }
      // Mooring bitts, broad at the head to take a line.
      for (let i = -3; i <= 3; i++) {
        const u = i * 7.4
        if (Math.abs(u) + 1 > w / 2 || (slip && !i)) continue
        b.cyl(.125, .195, .324, u, DECK + .16, .313, BAND, LOOK.metal, 8)
        b.cyl(.214, .211, .068, u, DECK + .317, .313, 0xe7a23d, LOOK.paint, 10)
        shapes.push({ kind: 'post', r: .155, h: .33, at: at(u, DECK + .165, .313) })
      }
    })
  }
  bank(0, SOUTH, 0, (EAST + WIDTH) * 2, true)
  bank(0, NORTH, Math.PI, (EAST + WIDTH) * 2, true)
  for (const e of [-1, 1]) {
    bank(e * EAST, (SOUTH + NORTH) / 2, e * Math.PI / 2, SOUTH - NORTH, false)
    // Mitre each corner. The two grades meet along a diagonal ridge,
    // with one continuous solid underneath the feet and tyres.
    for (const k of [-1, 1]) {
      const x = (EAST + WIDTH) * e, z = (k > 0 ? SOUTH : NORTH) + k * WIDTH
      const a = new THREE.Vector3(x, DECK, z)
      const u = new THREE.Vector3(x + QUAY.ramp * e, -.056, z)
      const v = new THREE.Vector3(x, -.056, z + QUAY.ramp * k)
      const c = new THREE.Vector3(u.x, -.056, v.z)
      shapes.push({ kind: 'hull', points: [a, u, c, v, new THREE.Vector3(x, -.056, z)] })
      const corner = new THREE.BufferGeometry().setFromPoints(e === k ? [a, v, c, a, c, u] : [a, u, c, a, c, v])
      corner.computeVertexNormals()
      b.put(corner, 0xab9480, LOOK.paving)
    }
  }
  // Stone pier below the lantern.
  b.cyl(LIGHT.base, LIGHT.base, DECK, LIGHT.x, DECK / 2, LIGHT.z, 0x9e8876, LOOK.setts, 48)
  b.cyl(LIGHT.base + .05, LIGHT.base, .17, LIGHT.x, DECK - .098, LIGHT.z, 0xe1c9a7, LOOK.matte, 48)
  shapes.push({ kind: 'post', r: LIGHT.base, h: DECK, at: [LIGHT.x, DECK / 2, LIGHT.z] })

  const bridge = (x: number, z: number, w: number, length: number, ry = 0) => {
    const at = place(x, z, ry)
    shapes.push({ kind: 'box', half: [w / 2, DECK / 2, length / 2], at: [x, DECK / 2, z], ry })
    const boards = Math.ceil(length / .246)
    b.at(x, 0, z, ry, () => {
      b.box(w - .2, .83, length, 0, .481, 0, BEAM, LOOK.wood, 0)
      for (let i = 0; i < boards; i++) {
        const p = length * ((i + .5) / boards - .5)
        b.box(w, .129, length / boards - .014, 0, DECK - .0645, p, OAK[Math.floor(rng() * OAK.length)]!, LOOK.wood, 0)
      }
      for (const e of [-1, 1]) {
        b.box(.175, .205, length, e * (w / 2 - .119), .82, 0, 0x805337, LOOK.wood, 0)
        b.box(.063, .018, length, e * (w / 2 - .116), DECK + .009, 0, 0xffd353, LOOK.paint, 0)
        const count = Math.ceil(length / 4.4)
        for (let i = 0; i < count; i++) {
          const p = length * ((i + .5) / count - .5)
          const u = e * (w / 2 - .017), [px, , pz] = at(u, 0, p)
          if (!ry && (Math.abs(pz + 169) < 1.48 || Math.abs(pz + 179) < 1.48)) continue
          if (Math.hypot(px - LIGHT.x, pz - LIGHT.z) < LIGHT.base) continue
          const h = ry ? 1.414 : 1.83
          b.cyl(.135, .164, h, u, h / 2, p, BEAM, LOOK.wood, 9)
          b.cyl(.136, .143, .197, u, h - .147, p, PAINT, LOOK.paint, 9)
          b.cyl(.155, .151, .094, u, h - .04, p, WHITE, LOOK.paint, 9)
          shapes.push({ kind: 'post', r: .147, h, at: at(u, h / 2, p) })
          if (ry) {
            b.ring(.252, .072, u + .15 * e, .948, p, 0x282638, LOOK.rubber, { ry: Math.PI / 2 }, 14)
            b.box(.05, .38, .038, u + .093 * e, 1.218, p, 0xd8c096, LOOK.wood, 0)
          }
        }
      }
    })
  }
  for (const x of [LIGHT.x, WHARF]) {
    const length = x < 0 ? 25.2 : 30
    bridge(x, SOUTH - length / 2, 3.64, length)
    for (const side of [-1, 1]) for (const z of [-169, -179]) {
      bridge(x + side * 6.01, z, 1.64, 8.38, Math.PI / 2)
    }
  }
  const object = b.mesh()
  s.add({ name: 'The quay', nature: 'fixed', value: 450, cover: 'street', shapes, at: [0, 0, 0], object })
  water.reflection.add(object)
}
