import * as THREE from 'three'
import { Batch, fine, prototype, type Turn } from '../../gfx/batch.ts'
import { silhouettes } from '../../gfx/pool.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

/** Keep the dimensions of individual pressings and window pillars.
 * Welding the whole car on a grid can eat a roof or an entire door. */
class Drawing extends Batch {
  readonly far: boolean
  constructor(far: boolean) {
    super()
    this.far = far
  }
  override box(w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, bevel = .04, t?: Turn): this {
    if (look !== LOOK.glow && look !== LOOK.lamp) {
      const long = Math.max(w, h, d), wide = Math.max(Math.min(w, h), Math.min(d, Math.max(w, h)))
      if (long < (this.far ? .134 : .062) || wide < (this.far ? .034 : .018)) return this
    }
    return super.box(w, h, d, x, y, z, color, look, !this.far && bevel >= .06 ? bevel : 0, t)
  }
  override cyl(top: number, bottom: number, h: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, seg = 14, t?: Turn): this {
    if (Math.max(top, bottom) < (this.far ? .038 : .015)) return this
    return super.cyl(top, bottom, h, x, y, z, color, look, Math.min(this.far ? 8 : 12, seg), t)
  }
  override ball(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, t?: Turn): this {
    return r < (this.far ? .06 : .037) ? this : this.gem(r, 0, x, y, z, color, look, t)
  }
  override ring(r: number, tube: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, t?: Turn): this {
    if (this.far || r < .054) return this
    return this.put(new THREE.RingGeometry(r - tube, r + tube, 14), color, look, x, y, z, t)
  }
}

/** 0 up close, 1 across the street, 2 down the road. */
export const distance = (b: Batch) => b instanceof Drawing ? b.far ? 2 : 1 : 0

/** Near models still carry all their original vertices for dents and repair.
 * Build the two lighter drawings once per shared prototype. */
export function carPart(key: string, make: (b: Batch) => void, outline = make): THREE.Mesh {
  const mesh = prototype(key, make)
  if (!silhouettes.has(mesh.geometry)) {
    const draw = (far: boolean) => {
      const b = new Drawing(far)
      fine(() => outline(b))
      return b.bake()
    }
    const street = draw(false), town = draw(true)
    silhouettes.set(mesh.geometry, [street, town, town])
  }
  return mesh
}
