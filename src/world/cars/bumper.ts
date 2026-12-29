import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp } from '../../core/math.ts'
import type { Batch } from '../../gfx/batch.ts'
import type { Look } from '../../gfx/surface.ts'
import { distance } from './views.ts'

const beams = new Map<string, THREE.BufferGeometry>()

/** Give the moulding enough cross sections to bow around a post. The
 * number plate lies on the flat centre section between the two ribs. */
export function moulding(b: Batch, w: number, h: number, d: number, y: number, z: number, paint: number, look: Look, bevel: number): void {
  if (distance(b)) {
    b.box(w, h, d, 0, y, z, paint, look, bevel)
    return
  }
  const key = [w, h, d, bevel].join(',')
  let beam = beams.get(key)
  if (!beam) {
    const u = d / 2, v = h / 2, r = Math.min(bevel, v * .84, u * .86)
    const shape = new THREE.Shape()
    shape.moveTo(-u + r, -v)
    shape.lineTo(u - r, -v)
    shape.quadraticCurveTo(u, -v, u, -v + r)
    shape.lineTo(u, v - r)
    shape.quadraticCurveTo(u, v, u - r, v)
    shape.lineTo(-u + r, v)
    shape.quadraticCurveTo(-u, v, -u, v - r)
    shape.lineTo(-u, -v + r)
    shape.quadraticCurveTo(-u, -v, -u + r, -v)
    const bar = new THREE.ExtrudeGeometry(shape, { depth: w, steps: 20, bevelEnabled: false, curveSegments: 3 })
    bar.rotateY(Math.PI / 2).translate(-w / 2, 0, 0)
    // Round the returns at the ends, where the bar meets the wings.
    const p = bar.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), t = Math.abs(x) / (w / 2)
      p.setXYZ(i, x, p.getY(i) * (1 - .18 * t ** 18), p.getZ(i) * (1 - .32 * t ** 18))
    }
    bar.deleteAttribute('uv')
    beam = mergeVertices(bar)
    beam.computeVertexNormals()
    beams.set(key, beam)
  }
  b.put(beam, paint, look, 0, y, z)
}

/** With one clip left, gravity pulls the loose end down. Once the bar is
 * free, keep only the permanent crease so it lands flat against the road. */
export function bend(base: THREE.BufferGeometry, bent: THREE.BufferGeometry, front: boolean, bias: number, strength: number, free: boolean): void {
  const src = base.getAttribute('position'), p = bent.getAttribute('position')
  const norm = base.getAttribute('normal'), normal = bent.getAttribute('normal')
  const tint = base.getAttribute('color'), color = bent.getAttribute('color')
  const dir = front ? 1 : -1, side = bias < -.06 ? -1 : 1
  const k = strength ** 1.42, sag = free ? 0 : clamp((strength - .36) / .64) ** 1.3
  const centre = bias * .53
  const curve = (x: number) => {
    // Keep the plate and its lettering together. Plastic wraps around
    // the struck rail, with a smaller return on the opposite end.
    const rail = Math.max(0, Math.abs(x - centre) - .11)
    return k * (Math.min(rail, .82) * .237 - .09 + .137 * Math.max(0, Math.abs(x) - .66))
  }
  const left = curve(-.32), right = curve(.32)
  const shift = (x: number) => front && Math.abs(x) < .32 ? left + (right - left) * (x + .32) / .64 : curve(x)
  const drop = (x: number) => sag * clamp((x * side + .57) / 1.45)
  for (let i = 0; i < p.count; i++) {
    const x = src.getX(i), y = src.getY(i), z = src.getZ(i)
    const loose = drop(x), fold = shift(x)
    const roll = dir * (front ? drop(x - clamp(x, -.32, .32)) : loose) * .57
    const c = Math.cos(roll), s = Math.sin(roll)
    p.setXYZ(i, x, c * y - s * z - .32 * loose, s * y + c * z + dir * (fold + .185 * loose))
    const dy = (drop(x + .01) - drop(x - .01)) * 50
    const dz = dir * ((shift(x + .01) - shift(x - .01)) * 50 + .185 * dy)
    const ny = norm.getY(i) * c - norm.getZ(i) * s, nz = norm.getY(i) * s + norm.getZ(i) * c
    const nx = norm.getX(i) + .32 * dy * ny - dz * nz
    const len = Math.hypot(nx, ny, nz) || 1
    normal.setXYZ(i, nx / len, ny / len, nz / len)
    const scuff = front && Math.abs(x) < .32 ? 0 : k * clamp(1 - Math.abs(x - centre) * 2.6) * clamp(dir * z * 11)
    color.setXYZ(i, clamp(tint.getX(i) + scuff * .088), clamp(tint.getY(i) + scuff * .074), clamp(tint.getZ(i) + scuff * .062))
  }
  p.needsUpdate = normal.needsUpdate = color.needsUpdate = true
  bent.computeBoundingSphere()
}
