import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const TEAL = 0x2b858b
const DEEP = 0x174650
const IVORY = 0xf3ead8
const TANGERINE = 0xf5822e
const WARM = 0xffe2a6

// Folded canopy: high teal rear panel, ivory forward panels, tangerine front lip.
const S1 = { z: -0.65, y: 2.895, len: 0.8713, rx: Math.atan2(0.14, 0.86), h: 0.07 }
const S2 = { z: 0.30, y: 2.695, len: 1.0720, rx: Math.atan2(0.26, 1.04), h: 0.07 }
const S3 = { z: 0.95, y: 2.54, len: 0.2668, rx: Math.atan2(0.06, 0.26), h: 0.06 }
const POST_X = 2.25
const POST_Z = -0.98

/** Stylized cantilever transit-station roof segment, 5.72 m wide and 2.28 m deep. */
export function awning(b: Batch, draft = false): void {
  // Teal steel columns, flared plinths and folded capitals.
  for (const sx of [-1, 1]) {
    const x = sx * POST_X
    b.cyl(0.087, 0.087, 2.62, x, 1.31, POST_Z, TEAL, LOOK.metal, 14)
    b.spin(
      [[0.155, 0], [0.155, 0.04], [0.125, 0.09], [0.098, 0.17], [0.087, 0.24]],
      x, 0, POST_Z, DEEP, LOOK.metal, 14,
    )
    b.box(0.17, 0.30, 0.19, x, 2.77, POST_Z + 0.02, DEEP, LOOK.metal, 0.025)
    // Main cantilever bracket hugs the upper post and sweeps up to the fold.
    b.pipe(
      [[x, 2.45, POST_Z + 0.02], [x, 2.61, POST_Z + 0.25], [x, 2.79, -0.34]],
      0.045, TEAL, LOOK.metal, 10,
    )
    if (draft) continue
    // Rear kicker brace to the tall rear panel.
    b.pipe(
      [[x, 2.47, POST_Z - 0.01], [x, 2.68, POST_Z + 0.07], [x, 2.85, -0.82]],
      0.036, DEEP, LOOK.metal, 8,
    )
  }

  // Folded canopy slabs.
  b.box(5.72, S1.h, S1.len, 0, S1.y, S1.z, DEEP, LOOK.metal, 0.02, { rx: S1.rx })
  b.box(5.72, S2.h, S2.len, 0, S2.y, S2.z, IVORY, LOOK.metal, 0.02, { rx: S2.rx })
  b.box(5.72, S3.h, S3.len, 0, S3.y, S3.z, IVORY, LOOK.metal, 0.015, { rx: S3.rx })

  if (!draft) {
    // Deep teal rear upstand and fold ridge cap.
    b.box(5.72, 0.10, 0.06, 0, 3.035, -1.105, DEEP, LOOK.metal, 0.018)
    b.box(5.72, 0.05, 0.26, 0, 2.88, -0.22, DEEP, LOOK.metal, 0.015, { rx: 0.19 })

    // Deep teal folded side fascias following both main roof planes.
    for (const sx of [-1, 1]) {
      const x = sx * 2.835
      b.box(0.05, 0.11, S1.len, x, S1.y, S1.z, DEEP, LOOK.metal, 0.012, { rx: S1.rx })
      b.box(0.05, 0.11, S2.len, x, S2.y, S2.z, DEEP, LOOK.metal, 0.012, { rx: S2.rx })
    }

    // Rib seams running over the folded ivory roof.
    for (const x of [-2.3, -1.15, 0, 1.15, 2.3]) {
      b.pipe(
        [
          [x, 2.999, -1.04],
          [x, 2.866, -0.22],
          [x, 2.607, 0.82],
          [x, 2.548, 0.95],
        ],
        0.017, DEEP, LOOK.metal, 8,
      )
    }

    // Slender teal rafters under the canopy.
    for (const x of [-1.85, 0, 1.85]) {
      b.pipe(
        [
          [x, 2.875, -1.03],
          [x, 2.770, -0.22],
          [x, 2.555, 0.78],
        ],
        0.028, DEEP, LOOK.metal, 8,
      )
    }
  }

  // Tangerine stripe lip along the open front edge.
  b.box(5.72, 0.15, 0.06, 0, 2.545, 1.10, TANGERINE, LOOK.paint, 0.015)

  // Teal light housing across the fold, with a long warm strip beneath it.
  b.box(5.40, 0.10, 0.16, 0, 2.735, -0.18, DEEP, LOOK.metal, 0.02)
  b.box(4.92, 0.045, 0.075, 0, 2.672, -0.18, WARM, LOOK.lamp, 0.01)

  // Recessed warm strip under the front lip.
  b.box(4.92, 0.04, 0.075, 0, 2.50, 0.95, WARM, LOOK.lamp, 0.01)
}
