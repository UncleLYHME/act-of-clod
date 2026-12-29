import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { carPart, distance } from './views.ts'
import type { End } from './wear.ts'

/** The two skins share the same stamping. Behind the rolled edge the
 * dark return is visible if the latch lifts off the radiator support. */
function lid(width: number, depth: number, under: boolean, rally: boolean): THREE.BufferGeometry {
  const p: number[] = [], indices: number[] = []
  const row = width + 1
  for (let j = 0; j <= depth; j++) {
    // Keep a row at the rolled front edge even at street distance.
    const v = depth === 3 ? [0, .5, .921, 1][j]! : j / depth
    for (let i = 0; i <= width; i++) {
      let u = i / width * 2 - 1
      if (rally && Math.abs(i - width / 2) === 1) u = Math.sign(u) * .056
      const edge = Math.abs(u)
      const x = u * (.662 - .062 * v ** 3)
      const z = .989 + .734 * v - .032 * v * edge ** 4
      const crown = .025 - .024 * edge + .009 * Math.exp(-150 * (edge - .77) ** 2)
      const y = .31 - .15 * (z - .93) + crown + .008 - .003 * edge ** 6 - .5 * Math.max(0, z - 1.665)
      p.push(x, y - (under ? .038 : 0), z)
      if (!i || !j) continue
      const d = j * row + i, a = d - row - 1
      if (under) indices.push(a, a + 1, d, a, d, d - 1)
      else indices.push(a, d - 1, d, a, d, a + 1)
    }
  }
  if (under) {
    const edge: number[] = []
    for (let i = 0; i < width; i++) edge.push(i)
    for (let j = 0; j < depth; j++) edge.push(j * row + width)
    for (let i = width; i > 0; i--) edge.push(depth * row + i)
    for (let j = depth; j > 0; j--) edge.push(j * row)
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i]! * 3, b = edge[(i + 1) % edge.length]! * 3
      const s = p.length / 3
      for (const h of [0, .038]) for (const k of [a, b]) p.push(p[k]!, p[k + 1]! + h, p[k + 2]!)
      indices.push(s, s + 2, s + 1, s + 1, s + 2, s + 3)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Copy the exact triangles of the stamping. A single long rectangle
 * would disappear through the first crease in the bonnet. */
function trim(b: Batch, skin: THREE.BufferGeometry, row: number, x: number, y: number, w: number, h: number, color: number, vent = false): void {
  const base = skin.getAttribute('position'), p: number[] = [], indices: number[] = []
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
    const n = (y + j) * row + x + i
    p.push(base.getX(n), base.getY(n) + (vent && !j ? .014 : .003), base.getZ(n))
    if (!j || !i) continue
    const d = j * (w + 1) + i, a = d - w - 2
    indices.push(a, d - 1, d, a, d, a + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  b.put(geo, color, vent ? LOOK.matte : LOOK.gloss)
}

export function bonnet(paint: number, taxi: boolean): THREE.Mesh {
  const rally = paint === 0x3a82af && !taxi, vents = paint === 0xd9583f && !taxi
  return carPart('bonnet:' + paint + taxi, b => {
    const far = distance(b), w = far && !rally ? 4 : 16, h = far ? 3 : 14
    const skin = lid(w, h, false, rally)
    b.put(skin, paint, LOOK.enamel)
    if (!far) b.put(lid(w, h, true, rally), 0x49434b, LOOK.paint)
    if (rally) {
      trim(b, skin, w + 1, 5, 0, 2, h, 0xfff4ce)
      trim(b, skin, w + 1, 9, 0, 2, h, 0xffac31)
    }
    if (vents && !far) for (const x of [2, 12]) for (const y of [3, 5, 7]) {
      trim(b, skin, w + 1, x, y, 2, 1, 0x262839, true)
    }
  })
}

/** Both faces use the same travel. Keep the rear hinge down while
 * the middle lifts into one broad fold and the catch twists loose. */
export function liftLid(out: THREE.Vector3, end: End, x: number, z: number): void {
  const t = clamp((z - .989) / .734)
  const hit = clamp(1 - .8 * Math.abs(end.bias * (x - end.bias)))
  const load = end.crease ** 1.47 * (.24 + .76 * hit)
  const centre = .44 - .175 * x * end.bias + .124 * Math.abs(x + .14) - .095 * x
  const h = clamp(t < centre ? t / centre : (1 - t) / (1 - centre))
  const lift = h * (2 - h) + .16 * h ** 4
  const corner = clamp(t * 1.55 - .55) * Math.abs(x - .36 * end.bias)
  out.y += load * ((.142 - .054 * x) * lift + .083 * t ** 3 + .042 * corner) + .093 * end.bias * x * load * t
  out.z -= .012 * t * load
}
