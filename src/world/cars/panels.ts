import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import type { Axles } from '../axles.ts'
import type { Wear } from './wear.ts'

const sideCentre = (bias: number, van: boolean): number => bias * (van ? 1.95 : 1.75)

/** The bumper folds first, then the wings concertina towards the
 * bulkhead. Leave the windscreen, door frames and final rear seat clear.
 * The same displacement is used for lamps fitted to the body. */
export function dent(out: THREE.Vector3, wear: Wear, van: boolean, x: number, y: number, z: number, damage = 1): number {
  const front = z > 0, end = front ? wear.front : wear.rear
  out.set(x, y, z)
  const flank = wear.sides[x < 0 ? 0 : 1]
  if (flank.crease && Math.abs(x) > .692 && y < .398) {
    const middle = z - sideCentre(flank.bias, van)
    const force = damage * flank.crease * clamp((Math.abs(x) - .692) * 5.2) * clamp(1 - (middle / .802) ** 2) *
      clamp(1 - ((y + .016) / .341) ** 2)
    const crease = Math.sin(23 * z + 11 * y)
    out.x -= Math.sign(x) * force * (.141 + .044 * crease)
    out.y += force * (.059 * crease + .018)
    if (force > 0) return force
  }
  if (!end.crease) return 0
  const a = Math.abs(z), edge = van ? front ? 1.985 : 1.92 : front ? 1.785 : 1.74
  const reach = front ? van ? .33 : .82 : van ? .45 : .34
  const t = clamp(1 - (edge - a) / reach) * clamp(((van ? .64 : .407) - y) * 9)
  if (!t) return 0
  const force = damage * end.crease * clamp(1 - Math.abs(end.bias) * Math.abs(x - end.bias) * .755, .052, 1)
  const fold = Math.sin(t * Math.PI)
  const rib = Math.sin(t * 15.7 + Math.sin(x * 9) * 1.22 + x * 2) * fold
  out.z -= Math.sign(z) * force * (reach * .458 * t ** 1.41 + rib * .024)
  out.y += force * (fold * (front && !van ? .189 : .069) + rib * .074 - t * .061) * clamp((y + .18) * 3.9)
  out.x += force * (Math.sign(x) * fold * .048 - end.bias * .081 * t)
  return force * t
}

/** Never edit the prototype. The first hit takes just this body
 * out of the render pool. Later hits use the same vertex buffer. */
export class Panels {
  private readonly original = new Map<THREE.Mesh, THREE.BufferGeometry>()
  private readonly v = new THREE.Vector3()
  private readonly strokes: ((progress: number) => void)[] = []

  reset(): void {
    for (const [mesh, saved] of this.original) {
      mesh.geometry.dispose()
      mesh.geometry = saved
    }
    this.original.clear()
    this.strokes.length = 0
  }

  private copy(mesh: THREE.Mesh): THREE.BufferGeometry {
    let src = this.original.get(mesh)
    if (!src) {
      src = mesh.geometry
      this.original.set(mesh, src)
      mesh.geometry = src.clone()
    }
    return src
  }

  fold(a: Axles): void {
    this.strokes.length = 0
    if (a.chassis instanceof THREE.Mesh) this.press(a, a.chassis)
    for (const crate of a.cargo) if (this.original.has(crate) || this.reached(a, crate)) this.press(a, crate, false, crate.position)
    if (a.stripes) this.press(a, a.stripes)
    if (a.wear.rear.crease) {
      this.press(a, a.stop, true)
      this.press(a, a.reverse, true)
      this.press(a, a.tail, true)
    }
    if (a.wear.rear.crease || a.wear.front.crease) this.press(a, a.hazards, true)
    for (const bar of a.bumpers) {
      if ((bar.front ? a.wear.front : a.wear.rear).bumper >= .69) this.press(a, bar.exposed)
    }
    for (const door of a.doors) if (a.wear.sides[door.side < 0 ? 0 : 1].crease) this.press(a, door.panel)
  }

  /** Secured trays are above the sill. The lowest outer edge is hit
   * first, at the rear lip or at the closest point to a side dent.
   * Recalculate a previously bent tray even if the next blow moves
   * that dent away from it. */
  private reached(a: Axles, crate: THREE.Mesh): boolean {
    const { x, y, z } = crate.position, { geometry } = crate
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    const side = a.wear.sides[x < 0 ? 0 : 1]
    const outer = x + (x < 0 ? min.x : max.x), bottom = y + min.y
    const near = clamp(sideCentre(side.bias, a.truck), z + min.z, z + max.z)
    return dent(this.v, a.wear, a.truck, outer, bottom, z + min.z) > 0 ||
      dent(this.v, a.wear, a.truck, outer, bottom, near) > 0
  }

  private press(a: Axles, mesh: THREE.Mesh, overlay = false, offset?: THREE.Vector3): void {
    const v = this.v
    const dx = offset?.x ?? 0, dy = offset?.y ?? 0, dz = offset?.z ?? 0
    const src = this.copy(mesh), p = src.getAttribute('position'), color = src.getAttribute('color')
    const normal = mesh.geometry.getAttribute('normal')
    const moved = mesh.geometry.getAttribute('position'), rubbed = mesh.geometry.getAttribute('color')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + dx, y = p.getY(i) + dy, z = p.getZ(i) + dz
      const k = dent(v, a.wear, a.truck, x, y, z)
      if (overlay && Math.abs(x) > .36) {
        // Collapse the whole broken lens together. The high central stop
        // lamp can still show the driver behind that we're braking.
        const lamp = a.lamps[x < 0 ? 0 : 1]!
        if (z > 0 ? lamp.broken : lamp.tailBroken) v.set(0, 0, 0)
      }
      moved.setXYZ(i, v.x - dx, v.y - dy, v.z - dz)
      const raw = Math.cos(61 * v.y + 24 * x + 13 * z)
      const dark = 1 - k * (.528 + .24 * raw)
      const scuff = raw > .74 ? k * .15 : 0
      rubbed.setXYZ(i, color.getX(i) * dark + scuff, color.getY(i) * dark + scuff, color.getZ(i) * dark + scuff)
    }
    // Calculate in floats before packing into the four-byte surface normal.
    mesh.geometry.deleteAttribute('normal')
    mesh.geometry.computeVertexNormals()
    const rough = mesh.geometry.getAttribute('normal')
    const base = src.getAttribute('normal')
    for (let i = 0; i < p.count; i++) {
      const n = p.getX(i) !== moved.getX(i) || p.getZ(i) !== moved.getZ(i) ? rough : base
      normal.setXYZ(i, n.getX(i), n.getY(i), n.getZ(i))
    }
    mesh.geometry.setAttribute('normal', normal)
    normal.needsUpdate = moved.needsUpdate = rubbed.needsUpdate = true
    mesh.geometry.computeBoundingSphere()
  }

  /** Each dent is linear in its strength. Save the folded positions,
   * paint and normals once, only on the lift. A fresh collision throws
   * the snapshots away and calculates a new shape from the prototype. */
  straighten(a: Axles, progress: number): void {
    if (!this.strokes.length) for (const [mesh, base] of this.original) {
      const bent = mesh.geometry
      const lights = mesh === a.hazards || mesh === a.stop || mesh === a.reverse || mesh === a.tail
      const p = bent.getAttribute('position'), src = base.getAttribute('position')
      // The collapsed triangles of a smashed lens stay hidden while
      // the other lamp travels with its wing.
      const target = lights ? src.array.slice() : src.array
      if (lights) for (let j = 0; j < target.length; j += 3) {
        if (!p.array[j] && !p.array[j + 1] && !p.array[j + 2]) target.fill(0, j, j + 3)
      }
      this.strokes.push(blend(p, target), blend(bent.getAttribute('normal'), base.getAttribute('normal').array),
        blend(bent.getAttribute('color'), base.getAttribute('color').array))
      // One conservative culling sphere contains the full stroke.
      if (!base.boundingSphere) base.computeBoundingSphere()
      bent.boundingSphere?.union(base.boundingSphere!)
    }
    for (const stroke of this.strokes) stroke(progress)
    if (!progress) this.strokes.length = 0
  }
}

type Channel = Pick<THREE.BufferAttribute, 'array' | 'normalized' | 'needsUpdate'>
function blend(attribute: Channel, to: THREE.TypedArray): (t: number) => void {
  const out = attribute.array, from = out.slice(), packed = attribute.normalized
  return t => {
    if (!t) out.set(from)
    else for (let i = 0; i < out.length; i++) {
      const value = from[i]! + (to[i]! - from[i]!) * t
      out[i] = packed ? Math.round(value) : value
    }
    attribute.needsUpdate = true
  }
}
