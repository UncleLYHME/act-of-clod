import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { PATTERN } from '../../gfx/surface.ts'
import type { Axles } from '../axles.ts'
import type { Wear } from './wear.ts'
import { liftLid } from './bonnet.ts'

const sideCentre = (bias: number, van: boolean): number => bias * (van ? 1.95 : 1.75)
const ridge = (offset: number, half: number) => clamp(1 - Math.abs(offset) / half)
const rounded = (v: number) => v * v * (3 - 2 * v)

/** A crushed front rail pulls the wing away from the hinge. Put the
 * crease in the outer skin below the belt line, clear of the handle. */
function hinge(out: THREE.Vector3, wear: Wear, van: boolean, x: number, y: number, z: number, damage: number): number {
  const seam = z - (van ? 1.637 : .657), span = van ? .49 : .57
  if (wear.front.crease < .32 || Math.abs(seam) >= span || Math.abs(x) < .73) return 0
  const above = y - (van ? .342 : .047)
  const edge = clamp((Math.abs(x) - (van ? .82 : .73)) / .145)
  const corner = clamp(1 - Math.abs(wear.front.bias) * Math.abs(x - wear.front.bias) * .87)
  const force = damage * (wear.front.crease - .32) / .68 * edge * corner *
    clamp(1 - (above / .275) ** 2) * clamp(1 - (seam / span) ** 2)
  const crease = rounded(ridge(seam + above * .87 + .068, .192))
  // Fold towards the backing. The rally car carries a stiff number
  // plaque just outside the factory skin.
  out.x -= Math.sign(x) * force * (.003 + .074 * crease)
  out.z += force * (.035 * crease - .013)
  out.y += force * (.048 * crease - .019)
  return force * (.22 + .54 * crease)
}

/** The bumper folds first, then the wings concertina towards the
 * bulkhead. Leave the windscreen, door frames and final rear seat clear.
 * The same displacement is used for lamps fitted to the body. */
export function dent(out: THREE.Vector3, wear: Wear, van: boolean, x: number, y: number, z: number, damage = 1): number {
  const front = z > 0, end = front ? wear.front : wear.rear
  out.set(x, y, z)
  const joint = front ? hinge(out, wear, van, x, y, z, damage) : 0
  const flank = wear.sides[x < 0 ? 0 : 1]
  if (flank.crease && Math.abs(x) > .692 && y < .398) {
    const middle = z - sideCentre(flank.bias, van)
    // The skin can crumple as far as the inner card. Keep the lock
    // and handle mounts on the reinforced top of the door.
    const high = van ? .382 : .153
    const force = damage * flank.crease * clamp((Math.abs(x) - .692) * 5.2) * clamp(1 - (middle / .802) ** 2) *
      clamp(1 - ((y + .016) / .398) ** 2) * clamp((high - y) * 9)
    const crease = ridge(middle + y * .72, .28) - .61 * ridge(middle - y * .28 - .23, .19)
    // The trim spans small puckers in the thinner cargo panel.
    const stiff = van ? 1 - .17 * clamp((Math.abs(x) - .97) / .016) : 1
    out.x -= Math.sign(x) * force * stiff * (.072 + .042 * crease)
    // The load deck braces a delivery body's sill from above.
    out.y += force * (.056 * crease + .008) * (van ? .23 : 1)
    if (force > 0) {
      if (joint) out.x = Math.sign(x) * Math.max(Math.abs(out.x), Math.abs(x) - .112)
      return Math.max(joint, force)
    }
  }
  if (!end.crease) return 0
  const a = Math.abs(z), edge = van ? front ? 1.985 : 1.92 : front ? 1.785 : 1.74
  const reach = front ? van ? .33 : .82 : van ? .45 : .34
  const t = clamp(1 - (edge - a) / reach) * clamp(((van ? .64 : .407) - y) * 9)
  if (!t) return joint
  // The rear plate bridges two mounts. Interpolate between them to
  // keep the lettering on the plate even on a slightly off-centre hit.
  const offset = !front && Math.abs(x) < .32 && Math.abs(end.bias) < .32
    ? .32 - x * end.bias / .32 : Math.abs(x - end.bias)
  const force = damage * end.crease * clamp(1 - Math.abs(end.bias) * offset * .755, .052, 1)
  // Curl the wing in a broad arc. The bonnet has its own hinge and
  // can lift clear of the crossmember between the headlamps.
  const centre = x - end.bias * .395
  const seam = .48 + .065 * Math.abs(centre + .154) - .084 * x
  const fold = rounded(ridge(t - seam, t < seam ? seam : 1 - seam))
  const buckle = ridge(centre + .048, .316) - .48 * ridge(centre - .354, .164)
  const twist = front ? end.crease * t * t * buckle : 0
  // When the tyre is still there it supports the lip of the wing.
  const wheel = (x > 0 ? 2 : 0) + (front ? 1 : 0)
  const lip = wear.wheels[wheel] === 1 ? 0 : clamp((Math.abs(x) - .68) * 6.8) * clamp((.13 - y) * 3.58)
  out.z -= Math.sign(z) * force * reach * ((.408 - .27 * lip) * t ** 1.21 + .047 * twist)
  out.y += force * (fold * (front && !van ? .144 : .097) - .052 * twist - t * .033) *
    clamp((y + (van ? .263 : .21)) * 3.43)
  out.x += force * (clamp(x * 2, -1, 1) * fold * .086 - end.bias * .081 * t)
  return Math.max(joint, force * t)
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
    if (a.wear.front.crease) for (const c of a.covers) if (c.kind === 'hood') this.press(a, c.leaf)
    for (const crate of a.cargo) if (this.original.has(crate) || this.reached(a, crate)) this.press(a, crate, false, crate.position)
    if (a.stripes) this.press(a, a.stripes)
    if (a.wear.rear.crease) {
      for (const panel of a.covers) if (panel.kind !== 'hood') this.press(a, panel.leaf)
      if (a.spoiler?.visible) this.press(a, a.spoiler)
      this.press(a, a.stop, true)
      this.press(a, a.reverse, true)
      this.press(a, a.tail, true)
    }
    if (a.wear.rear.crease || a.wear.front.crease) for (const side of a.signals.bulbs) this.press(a, side, true)
    for (const bar of a.bumpers) {
      if ((bar.front ? a.wear.front : a.wear.rear).bumper >= .69) this.press(a, bar.exposed)
    }
    for (const door of a.doors) {
      if (a.wear.sides[door.side < 0 ? 0 : 1].crease || a.wear.front.crease > .32) this.press(a, door.panel)
    }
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
    const normal = mesh.geometry.getAttribute('normal'), look = mesh.geometry.getAttribute('aLook')
    const moved = mesh.geometry.getAttribute('position'), rubbed = mesh.geometry.getAttribute('color')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + dx, y = p.getY(i) + dy, z = p.getZ(i) + dz
      const k = dent(v, a.wear, a.truck, x, mesh === a.lid ? .19 : mesh === a.spoiler ? .27 : y, z)
      if (mesh === a.spoiler) v.y += y - .27
      if (mesh === a.lid) {
        v.y += y - .19
        liftLid(v, a.wear.front, x, z)
      }
      if (overlay && Math.abs(x) > .36) {
        // Collapse the whole broken lens together. The high central stop
        // lamp can still show the driver behind that we're braking.
        const lamp = a.lamps[x < 0 ? 0 : 1]!
        if (z > 0 ? lamp.broken : lamp.tailBroken) v.set(0, 0, 0)
      }
      moved.setXYZ(i, v.x - dx, v.y - dy, v.z - dz)
      // Polished enamel dulls on the most stretched part of the panel.
      // A subsequent strike can move the dent, so write the zeroes too.
      if (look.getW(i) === PATTERN.enamel) look.setX(i, 200 + Math.round(340 * k))
      const dark = 1 - k * .374
      rubbed.setXYZ(i, color.getX(i) * dark, color.getY(i) * dark, color.getZ(i) * dark)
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
    normal.needsUpdate = moved.needsUpdate = rubbed.needsUpdate = look.needsUpdate = true
    mesh.geometry.computeBoundingSphere()
  }

  /** Each dent is linear in its strength. Save the folded positions,
   * paint and normals once, only on the lift. A fresh collision throws
   * the snapshots away and calculates a new shape from the prototype. */
  straighten(a: Axles, progress: number): void {
    if (!this.strokes.length) for (const [mesh, base] of this.original) {
      const bent = mesh.geometry
      const lights = a.signals.bulbs.includes(mesh) || mesh === a.stop || mesh === a.reverse || mesh === a.tail
      const p = bent.getAttribute('position'), src = base.getAttribute('position')
      // The collapsed triangles of a smashed lens stay hidden while
      // the other lamp travels with its wing.
      const target = lights ? src.array.slice() : src.array
      if (lights) for (let j = 0; j < target.length; j += 3) {
        if (!p.array[j] && !p.array[j + 1] && !p.array[j + 2]) target.fill(0, j, j + 3)
      }
      this.strokes.push(blend(p, target), blend(bent.getAttribute('normal'), base.getAttribute('normal').array),
        blend(bent.getAttribute('aLook'), base.getAttribute('aLook').array),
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
  const out = attribute.array, from = out.slice(), packed = attribute.normalized || out instanceof Uint16Array
  return t => {
    if (!t) out.set(from)
    else for (let i = 0; i < out.length; i++) {
      const value = from[i]! + (to[i]! - from[i]!) * t
      out[i] = packed ? Math.round(value) : value
    }
    attribute.needsUpdate = true
  }
}
