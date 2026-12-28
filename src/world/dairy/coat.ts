import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

export const IVORY = 0xfff4de, COAL = 0x322e3a, ROSE = 0xf1a195
type Section = readonly [depth: number, centre: number, halfWidth: number, halfHeight: number]

/** Cross sections from tail to nose. Add one point at the centre of
 * each end so even the tips of the ears have a closed silhouette. */
export function contours(sections: readonly Section[], sides = 18): THREE.BufferGeometry {
  const p: number[] = [], index: number[] = []
  for (const [z, y, w, h] of sections) {
    const start = p.length / 3
    for (let j = 0; j < sides; j++) {
      const a = j * Math.PI * 2 / sides
      p.push(w * Math.cos(a), y + h * Math.sin(a), z)
      if (!start) continue
      const i = start + j, next = start + (j + 1) % sides
      index.push(i - sides, next - sides, i, i, next - sides, next)
    }
  }
  for (const end of [false, true]) {
    const [z, y] = sections[end ? sections.length - 1 : 0]!
    const centre = p.length / 3, start = end ? (sections.length - 1) * sides : 0
    p.push(0, y, z)
    for (let i = 0; i < sides; i++) {
      const a = start + i, b = start + (i + 1) % sides
      index.push(centre, end ? a : b, end ? b : a)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

/** Split triangles on the border between two colours of hair. Both
 * halves share exactly the same positions and normals along the cut. */
export function coat(b: Batch, geo: THREE.BufferGeometry, spot: (x: number, y: number, z: number) => number): void {
  const v = geo.getAttribute('position'), n = geo.getAttribute('normal'), tris = geo.index!.array
  const p = Array.from(v.array), normal = Array.from(n.array)
  const value = Array.from({ length: v.count }, (_, i) => spot(v.getX(i), v.getY(i), v.getZ(i)))
  const seam = new Map<number, number>()
  function cut(a: number, c: number): number {
    const key = Math.min(a, c) * v.count + Math.max(a, c)
    const had = seam.get(key)
    if (had !== undefined) return had
    const t = value[a]! / (value[a]! - value[c]!), id = p.length / 3
    for (const dest of [p, normal]) for (let j = 0; j < 3; j++) {
      dest.push(dest[3 * a + j]! * (1 - t) + dest[3 * c + j]! * t)
    }
    seam.set(key, id)
    return id
  }
  for (const dark of [false, true]) {
    const indices: number[] = [], poly: number[] = []
    for (let k = 0; k < tris.length; k += 3) {
      poly.length = 0
      for (let j = 0; j < 3; j++) {
        const a = tris[k + j]!, c = tris[k + (j + 1) % 3]!
        if ((value[a]! > 0) === dark) poly.push(a)
        if ((value[a]! > 0) !== (value[c]! > 0)) poly.push(cut(a, c))
      }
      for (let j = 2; j < poly.length; j++) indices.push(poly[0]!, poly[j - 1]!, poly[j]!)
    }
    const patch = new THREE.BufferGeometry()
    patch.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    patch.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    patch.setIndex(indices)
    b.put(patch, dark ? COAL : IVORY, LOOK.matte)
  }
}

/** An arch over the hind leg, a deep barrel, and the high point of
 * the withers just in front of the shoulder blade. */
export function flank(b: Batch, pattern: number): void {
  const outline: Section[] = [
    [-.929,.16,.072,.096], [-.895,.155,.235,.256], [-.815,.136,.327,.365],
    [-.69,.133,.368,.414], [-.57,.133,.383,.425], [-.46,.116,.389,.408],
    [-.31,.075,.408,.436], [-.15,.052,.438,.46], [.02,.042,.453,.468],
    [.21,.047,.447,.46], [.35,.059,.41,.464], [.49,.088,.381,.458],
    [.61,.102,.365,.44], [.715,.107,.331,.398], [.8,.113,.247,.31],
    [.85,.133,.157,.182], [.87,.134,.036,.04],
  ]
  const skin: Section[] = []
  outline.forEach(([z, y, w, h], i) => {
    const prior = outline[i - 1]
    if (prior) skin.push([(prior[0] + z) / 2, (prior[1] + y) / 2, (prior[2] + w) / 2, (prior[3] + h) / 2])
    skin.push([z, y, w, h])
  })
  coat(b, contours(skin, 32), (x, y, z) => {
    const shift = x * .235 + pattern * .075
    const u = z + .046 * Math.sin(14 * y + 7 * x + pattern) + .018 * Math.sin(27 * y + z * 15)
    const v = y + .039 * Math.sin(17 * z + shift * 12) + .008 * Math.cos(31 * z + x * 22)
    const haunch = -.625 - u + .131 * Math.sin(5 * v + x * 4 + pattern) + shift * .46
    const saddle = .237 + .055 * Math.cos(pattern * 3) - Math.hypot(.97 * u + shift - .21 * v + .06, (v - .24 - x * .42) * .62)
    const spots = .091 - Math.hypot(u + .35 - x * .31 + .44 * v, .64 * (v - .023 + shift))
    const bib = u - .488 - .119 * Math.sin(v * 5 + shift * 8) - shift * .43
    return Math.max(haunch, saddle, spots, bib)
  })
}
