import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const IRON = 0x23292d, IRON_HI = 0x343d43, BLACK = 0x0a0c0e, YELLOW = 0xe7b52b
const GLASS = [0x421317, 0x3f2d0e, 0x0f371b] as const
const LIT = [0xff2b20, 0xffb52a, 0x35ff72] as const
const LAMP_Y = [5.76, 5.4, 5.04] as const

/** Dark iron traffic signal pole on the pavement at y=0, facing +Z. */
export function mast(b: Batch, draft: boolean): void {
  const iron = LOOK.metal, poleSeg = draft ? 4 : 14
  // Bolted base plate and tapered foot.
  b.box(0.46, 0.05, 0.46, 0, 0.025, 0, IRON, iron, 0)
  if (!draft) for (const x of [-0.175, 0.175]) for (const z of [-0.175, 0.175])
    b.box(0.055, 0.045, 0.055, x, 0.064, z, IRON_HI, iron, 0)
  b.cyl(0.095, 0.16, 0.52, 0, 0.30, 0, IRON, iron, poleSeg)
  if (!draft) b.cyl(0.108, 0.108, 0.08, 0, 0.58, 0, IRON_HI, iron, 14)
  b.cyl(0.068, 0.09, 5.77, 0, 3.435, 0, IRON, iron, poleSeg)
  if (!draft) b.cyl(0.04, 0.082, 0.14, 0, 6.33, 0, IRON_HI, iron, 10)
  // In left hand traffic the arm extends right from the far kerb.
  b.box(2.94, 0.12, 0.11, 1.42, 6.19, 0, IRON, iron, 0)
  if (!draft) b.box(0.055, 0.16, 0.14, 2.915, 6.19, 0, IRON_HI, iron, 0)
  b.box(0.055, 1.36, 0.055, 0.46, 5.66, 0, IRON, iron, 0, { rz: -0.753 })
  b.box(0.07, 0.22, 0.08, 2.5, 6.045, 0, IRON_HI, iron, 0)
  // Black three-aspect housing against a yellow-trimmed rectangular backing.
  b.box(0.38, 1.10, 0.24, 2.5, 5.4, -0.02, BLACK, LOOK.gloss, 0)
  b.box(0.56, 1.22, 0.04, 2.5, 5.4, -0.125, BLACK, LOOK.gloss, 0)
  b.box(0.64, 1.30, 0.03, 2.5, 5.4, -0.153, YELLOW, LOOK.enamel, 0)
  // Shallow round hoods around inset, unlit coloured glass.
  for (let i = 0; i < 3; i++) {
    const y = LAMP_Y[i]!
    if (draft) b.box(0.196, 0.196, 0.016, 2.5, y, 0.107, GLASS[i]!, LOOK.gloss, 0)
    else {
      b.cyl(0.098, 0.098, 0.018, 2.5, y, 0.106, GLASS[i]!, LOOK.gloss, 12, { rx: Math.PI / 2 })
      b.spin([[0.105, 0], [0.142, 0], [0.136, 0.040], [0.110, 0.046], [0.105, 0]],
        2.5, y, 0.095, BLACK, LOOK.gloss, 12, { rx: Math.PI / 2 })
    }
  }
}

/** Lit lens only, facing +Z at full strength day and night. */
export function lens(b: Batch, which: 0 | 1 | 2): void {
  b.cyl(0.099, 0.099, 0.008, 2.5, LAMP_Y[which], 0.118, LIT[which], LOOK.lamp, 14, { rx: Math.PI / 2 })
}
