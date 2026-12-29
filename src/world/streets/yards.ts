import { makeRng, TAU } from '../../core/math.ts'
import type { Tuft } from '../verge.ts'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

interface Patch { x: number; z: number; halfX: number; halfZ: number; hard: boolean }

/** The plots have the same level as the surrounding park. Record the
 * finished edges so the gardener can trim right up to each threshold. */
export class Yards {
  private readonly plots: Patch[] = []
  readonly crop: Tuft[] = []
  private readonly b: Batch
  constructor(b: Batch) { this.b = b }

  private clear(x: number, z: number, w: number, d: number, hard: boolean): void {
    this.plots.push({ x, z, halfX: w / 2 + .11, halfZ: d / 2 + .11, hard })
  }

  /** The meadow skips all cleared ground. Tyres still turn up soil in planted rows. */
  paved = (x: number, z: number, hardOnly = false): boolean => {
    for (const p of this.plots) {
      if (hardOnly && !p.hard) continue
      if (Math.abs(p.x - x) < p.halfX && Math.abs(p.z - z) < p.halfZ) return true
    }
    return false
  }

  flags(x: number, z: number, w: number, d: number, color = 0xc8b39a, look: Look = LOOK.paving, y = .016): void {
    this.b.box(w, .046, d, x, y - .023, z, color, look, 0)
    this.clear(x, z, w, d, true)
  }

  /** Drill wheat in rows. These are the same bending, mowable stems
   * as the seed heads in the meadow, with more room to grow. */
  wheat(x: number, z: number, rows: number, d: number): void {
    const r = makeRng(2141 + this.crop.length), w = rows * .298
    this.clear(x, z, w + .3, d + .5, false)
    this.b.box(w + .216, .024, d + .27, x, -.004, z, 0x7a5636, LOOK.grass, 0)
    for (let i = 0; i < rows; i++) {
      const u = x + (i + .5 - rows * .5) * .298
      this.b.box(.247, .019, d + .171, u, .005, z, 0xa38048, LOOK.grass, 0)
      for (let v = z - d * .5; v < z + d * .5; v += .204) {
        this.crop.push({ x: u + r.range(-.079, .079), z: v + r.range(-.089, .089),
          gold: r.range(.72, 1), bloom: 3, size: r.range(1.119, 1.617), spin: r() * TAU })
      }
    }
  }

  /** A cobbled drive, edged by two courses of brick. */
  walk(across: boolean, fixed: number, from: number, to: number, width = 2.84): void {
    const mid = (from + to) * .5, length = Math.abs(to - from)
    const strip = (offset: number, w: number, color: number, look: Look) => {
      if (across) this.flags(mid, fixed + offset, length, w, color, look, .013)
      else this.flags(fixed + offset, mid, w, length, color, look, .013)
    }
    strip(0, width - .38, 0xd9bc93, LOOK.cobbles)
    for (const e of [-1, 1]) strip((width / 2 - .095) * e, .19, 0xac775d, LOOK.setts)
  }
}
