import { PlaneGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import { STUDIO } from '../layout.ts'
import { DEPTH, LENGTH } from './extent.ts'
import { AVENUE, kerb, RIVER, STREETS, WALK, type Street } from './avenues.ts'

const road = 0x747580, flags = 0xcabdac, line = 0xf4e8d3, gold = 0xe9b756
const sheet = new PlaneGeometry().rotateX(-Math.PI / 2)

/** Keep the new streets flush with the old loop. Paint has no wheel
 * collision, including at the diagonal intersections and dropped kerbs. */
function pave(b: Batch, s: Street, start: number, end: number) {
  const { x, z, dx, dz, half } = s
  const width = half + WALK, length = end - start, major = half === AVENUE
  const circle = s.name === 'Rose Circle'
  b.at(x + start * dx, 0, z + start * dz, Math.atan2(-dz, dx), () => {
    const strip = (u: number, v: number, w: number, d: number, y: number, color: number, look: Look) =>
      b.put(sheet, color, look, u, y, v, { s: [w, 1, d] })
    // At a T the cross street's tarmac covers the pavement on this one.
    const h = circle ? .57 : 0
    strip(length / 2, 0, length + 2 * (circle ? .76 : width), 2 * width, .012, flags, LOOK.paving)
    for (const side of [-1, 1]) {
      strip(length / 2, side * (half + .13), length + 2 * h, .26, .016, 0xe5d8bb, LOOK.matte)
      strip(length / 2, side * (half + .29), length, .065, .016, 0xa08072, LOOK.matte)
    }
    const margin = circle ? h : half
    strip(length / 2, 0, length + 2 * margin, 2 * half, .024, road, LOOK.asphalt)
    if (circle) return
    const count = Math.round(length / (major ? 4.8 : 5.5))
    for (let i = 0; i < count; ++i) {
      const t = (i + .5) * length / count, u = x + (start + t) * dx, v = z + (start + t) * dz
      if (kerb(u, v, s) < (major ? 3.95 : 1.7) || u < 89) continue
      strip(t, 0, major ? 2.45 : 1.85, .14, .034, line, LOOK.matte)
      if (major) for (const side of [-1, 1]) {
        const d = side * (half - .22)
        if (kerb(u - d * dz, v + d * dx, s) > 1.79)
          strip(t, d, length / count, .115, .033, gold, LOOK.matte)
      }
    }
  })
}

export function zebra(b: Batch, x: number, z: number, alongX: boolean, half = AVENUE) {
  b.at(x, 0, z, alongX ? 0 : Math.PI / 2, () => {
    const n = Math.floor(half / .8)
    for (let i = -n; i <= n; ++i) b.put(sheet, line, LOOK.matte, 0, .042, i * .8, { s: [2.09, 1, .446] })
    for (const e of [-1, 1]) {
      b.put(sheet, line, LOOK.matte, e * 1.74, .042, -e * half / 2, { s: [.18, 1, half - .25] })
      b.put(sheet, 0xe18e52, LOOK.paving, 0, .03, e * (half + .64), { s: [2.24, 1, .8] })
    }
  })
}

export function surfaceStreets(b: Batch) {
  // Retain the high resolution mower texture under the original meadow.
  const length = LENGTH + STUDIO.rx + 3
  b.put(sheet, 0x7f985f, LOOK.grass, length / 2, -.026, STUDIO.z, { s: [length, 1, DEPTH * 2 + 6] })
  for (const s of STREETS) {
    if (s.x < RIVER.x) {
      // A separate continuous surface rises to the deck and back down.
      const from = RIVER.x - RIVER.ramp - RIVER.span, to = RIVER.x + RIVER.ramp + RIVER.span
      pave(b, s, 0, from - s.x)
      pave(b, s, to - s.x, s.length)
    } else pave(b, s, 0, s.length)
  }
  zebra(b, 94.57, 14, true)
}
