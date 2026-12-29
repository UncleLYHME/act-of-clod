import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import type { Carts } from '../franks.ts'
import { bench, bin, cafeSet, tree } from '../props.ts'
import { festoon } from './festoon.ts'
import { marquee } from './marquee.ts'

const WALK = 0xd2ac7f, BORDER = 0xb3684c, TRIM = 0xf2c790

/** A crosswalk of ochre setts with a tile compass. All the junctions
 * meet edge to edge so no two paving stones fight over the same pixel. */
function avenue(s: Site): void {
  const b = new Batch()
  const tile = (x: number, z: number, w: number, d: number, color: number) =>
    b.box(w, .049, d, x, -.023, z - 130, color, color === BORDER ? LOOK.setts : LOOK.paving, 0)
  const path = (x: number, z: number, w: number, d: number, cross = false) => {
    s.yards.paving(x, z, w, d)
    const side = cross ? d : w
    if (cross) tile(x, z, w, d - 1, WALK)
    else tile(x, z, w - 1, d, WALK)
    for (const e of [-1, 1]) {
      const strip = (t: number, width: number, color: number) => {
        const offset = (side / 2 - t) * e
        if (cross) tile(x, z + offset, w, width, color)
        else tile(x + offset, z, width, d, color)
      }
      strip(.1875, .375, BORDER)
      strip(.4375, .125, TRIM)
    }
  }
  const crossing = (x: number, w: number) => {
    tile(x, 130, w, 5.24, WALK)
    s.yards.paving(x, 130, w, 5.24)
  }
  path(0, 120.75, 8, 13.26)
  path(0, 140.76, 8, 16.28)
  crossing(0, 8)
  for (const e of [-1, 1]) {
    path(e * 13, 130, 18, 5.24, true)
    crossing(e * 24.3, 4.6)
    path(e * 24.3, 138.86, 4.6, 12.48)
    path(e * 24.3, 124.48, 4.6, 5.8)
    path(e * 30.3, 130, 7.4, 5.24, true)
    path(e * 8.273, 115.726, 8.546, 3.212, true)
    path(e * 11.224, 143.815, 14.448, 3.67, true)
    path(e * 11.47, 147.285, 14.94, 3.27, true)
  }
  const flat = { rx: -Math.PI / 2 }
  b.cyl(2.413, 2.413, .021, 0, -.002, 0, 0x965448, LOOK.setts, 48)
  const circle = (r: number, w: number, color: number) =>
    b.put(new THREE.RingGeometry(r - w, r, 48), color, LOOK.paint, 0, .014, 0, flat)
  circle(2.282, .065, TRIM)
  circle(2.153, .451, 0x356075)
  circle(1.622, .061, TRIM)
  for (let j = 0; j < 16; j++) {
    const a = j * Math.PI / 8
    const len = j % 2 ? .906 : 1.48
    const shape = new THREE.Shape()
    shape.moveTo(0, len)
    shape.lineTo(-.112, .646)
    shape.lineTo(0, .382)
    shape.lineTo(.112, .646)
    shape.closePath()
    b.put(new THREE.ShapeGeometry(shape), j % 2 ? 0xe79848 : 0xf7d8a3, LOOK.paint, 0, .016, 0,
      { rx: -Math.PI / 2, rz: a })
    b.cyl(.082, .082, .012, Math.sin(a) * 1.931, .014, Math.cos(a) * 1.931, 0xffd69b, LOOK.paint, 7)
  }
  b.cyl(.382, .382, .016, 0, .008, 0, TRIM, LOOK.paint, 20)
  const mesh = b.mesh(false)
  mesh.position.z = 130
  s.scene.add(mesh)
}

export function grounds(s: Site, carts: Carts) {
  avenue(s)
  marquee(s)
  const bunting = festoon(s)
  // Keep a gap to the road, the wheel fence and the flats at the
  // edge of the set. The wider specimens go along the back row.
  for (const e of [-1, 1]) {
    bench(s, [e * 4.454, 122.3, -e * Math.PI / 2])
    bench(s, [e * 4.454, 136.735, -e * Math.PI / 2])
    bench(s, [e * 27.14, 134.87, -e * Math.PI / 2])
    bin(s, [e * 4.674, 124.15])
    bin(s, [e * 20.982, 133.226])
    bin(s, [e * 4.682, 139.343])
    cafeSet(s, [e * 9.104, 142.089, .7 * e], [e > 0 ? 0xe64436 : 0x187580, 0xffedc9])
    cafeSet(s, [e * 12.75, 142.751, -.37 * e], [0xe8b23c, 0xf5ead2])
    carts.add(s, [e * 10.48, 147.355, Math.PI])
    for (const [x, z, size] of [
      [4.56, 166.6, 2.1], [11.48, 170.4, 2.4], [17.82, 164.8, 2.1], [25.55, 161.5, 2.4],
      [29.37, 154.7, 1.6], [36.47, 157.15, 2.1], [39.446, 149.531, 2.4],
      [39.37, 136.41, 1.6], [38.642, 120.98, 2.1], [33.45, 116.764, 1.4],
      [19.643, 152.071, 1.4], [16.171, 122.47, 1.4], [16.718, 138.333, 1.6],
    ] as const) tree(s, [x * e, z + e * .784], size)
  }
  return bunting
}
