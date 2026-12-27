import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../../gfx/surface.ts'
import type { Bay, Hole } from '../facade.ts'
import type { Tenants } from '../specs.ts'
import { INDOORS, type Decor } from './decor.ts'

const OAK = 0x663c29, LINEN = 0xffe9bf, BRASS = 0xce924b, INK = 0x293345
const WOOD: Look = [0.66, 0, 0.14, PATTERN.wood]
const CLOTH: Look = [0.94, 0, 0.19, 0]
const SIDES = [-1, 1] as const

/** A pair of gathered curtains. Folds narrow at the tie, then open out
 * again at the hem. Both faces are visible through the breakable pane. */
function pleats(side: number): BufferGeometry {
  const positions: number[] = [], indices: number[] = []
  const rows = [[0, 0.8], [0.3, 0.42], [0.54, 0.61], [1, 1]] as const
  const cols = 12
  for (const face of SIDES) {
    for (const [row, [t, spread]] of rows.entries()) {
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, wave = Math.sin(u * 6 * Math.PI)
        const x = side * (0.36 - u * spread), y = t + (row === 0 ? 0.008 * wave : 0)
        const z = wave * (0.019 + 0.027 * spread) + 0.021 * Math.sin(t * Math.PI)
        positions.push(x, y, z)
        if (!row || !i) continue
        const a = positions.length / 3 - 1, b = a - cols - 1
        if (face * side > 0) indices.push(a, b, b - 1, a, b - 1, a - 1)
        else indices.push(a, a - 1, b - 1, a, b - 1, b)
      }
    }
  }
  const cloth = new BufferGeometry()
  cloth.setAttribute('position', new Float32BufferAttribute(positions, 3))
  cloth.setIndex(indices)
  cloth.computeVertexNormals()
  return cloth
}
const PAIR = SIDES.map(pleats)

export interface Drapes { color: number; width: number }

/** The inside face of the wall, looking into the room. */
export function casement(b: Batch, bay: Bay, k: Hole, d: Decor, tenants: Tenants, drapes?: Drapes): void {
  if (k.lo <= 0.15 || k.w < 0.82) return
  const { w, h } = k, n = d.room ?? 0, home = tenants === 'flats' || tenants === 'hotel'
  const wood = home && n % 3 !== 1, trim = wood ? OAK : home ? LINEN : INK
  const gathered = home && w > 1.25 && (tenants === 'hotel' || !!drapes || n % 7 === 0)
  b.inside(n, () => b.at(bay.x, bay.y0 + k.lo, -0.33, Math.PI, () => {
    // The reveal runs back to the glass. Only the casing and the sill
    // stand proud of the wallpaper. Nothing spans the flight path.
    for (const e of SIDES) {
      b.box(0.087, h + 0.082, 0.24, e * (w / 2 + 0.019), h / 2, -0.074, trim, WOOD, 0)
      b.box(0.038, h + 0.102, 0.04, e * (w / 2 + 0.077), h / 2, 0.018, trim, INDOORS, 0)
    }
    b.box(w + 0.21, 0.102, 0.244, 0, h + 0.031, -0.068, trim, WOOD, 0)
    const sill = gathered ? 0.067 : 0.14
    b.box(w + 0.264, 0.086, 0.19 + sill, 0, -0.033, (sill - 0.19) / 2, wood ? 0x995539 : LINEN, WOOD, 0)
    b.box(w + 0.16, 0.097, 0.072, 0, -0.112, 0.024, trim, WOOD, 0)
    if (gathered) {
      const dye = drapes?.color ?? (n % 2 ? d.second : 0xa83e3a)
      const width = Math.min(0.57, (drapes?.width ?? w * 0.16) + 0.12)
      const drop = h + 0.42, top = h + 0.092
      b.cyl(0.026, 0.026, w + 0.46, 0, top, 0.159, BRASS, LOOK.metal, 8, { rz: Math.PI / 2 })
      SIDES.forEach((e, i) => {
        const edge = e * w / 2
        b.put(PAIR[i]!, dye, CLOTH, edge, top - drop, 0.136, { s: [width, drop, 1] })
        b.box(width * 0.455, 0.057, 0.09, edge + e * 0.15 * width, top - drop * 0.7, 0.153, BRASS, INDOORS, 0, { rz: -e * 0.12 })
        b.box(0.053, 0.079, 0.165, edge + e * 0.189, top, 0.081, trim, WOOD, 0)
      })
    } else if (!home || n % 3 !== 0) {
      const color = new Color(LINEN).lerp(new Color(d.second), home ? 0.48 : 0.19)
      const down = Math.min(h * 0.24, 0.18 + (n % 4) * 0.078)
      b.box(w + 0.078, 0.083, 0.11, 0, h + 0.034, 0.074, trim, WOOD, 0)
      b.box(w, down, 0.021, 0, h - down / 2, 0.07, color, CLOTH, 0)
      b.box(w + 0.017, 0.026, 0.031, 0, h - down, 0.071, trim, WOOD, 0)
      const x = (n % 2 ? 1 : -1) * (w / 2 - 0.041)
      b.box(0.012, h * 0.54, 0.012, x, h * 0.73, 0.105, LINEN, INDOORS, 0)
      b.box(0.036, 0.081, 0.032, x, h * 0.46, 0.105, BRASS, LOOK.metal, 0)
    }
  }))
}
