import { RingGeometry } from 'three'
import { makeRng, TAU } from '../../core/math.ts'
import { LOOP, reach, STUDIO } from '../layout.ts'
import { depots } from '../fuel/locations.ts'
import { workshops } from '../garage/locations.ts'
import { kerb, WALK } from '../city/avenues.ts'
import { FLAGS } from './plan.ts'
import type { Tuft } from '../verge.ts'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const drives = [...depots, ...workshops]

interface Patch { x: number; z: number; halfX: number; halfZ: number; hard: boolean }
const INNER = .926

/** The plots have the same level as the surrounding park. Record the
 * finished edges so the gardener can trim right up to each threshold. */
export class Yards {
  private readonly plots: Patch[] = []
  private readonly circles: { x: number; z: number; radius: number }[] = []
  readonly crop: Tuft[] = []
  private readonly b: Batch
  private promenade = false
  constructor(b: Batch) { this.b = b }

  private clear(x: number, z: number, w: number, d: number, hard: boolean): void {
    this.plots.push({ x, z, halfX: w / 2 + .11, halfZ: d / 2 + .11, hard })
  }

  /** The meadow skips all cleared ground. Tyres still turn up soil in planted rows. */
  paved = (x: number, z: number, hardOnly = false): boolean => {
    if (x > STUDIO.rx) return kerb(x, z) <= WALK || drives.some(p => Math.abs(x - p.x) < 2.5 && Math.abs(z - p.z) <= (p.drive ?? 18))
    if (this.promenade && reach(x, z) >= INNER - .0008 && reach(x, z) <= 1) return true
    for (const p of this.circles) if ((x - p.x) ** 2 + (z - p.z) ** 2 <= p.radius ** 2) return true
    for (const p of this.plots) {
      if (hardOnly && !p.hard) continue
      if (Math.abs(p.x - x) < p.halfX && Math.abs(p.z - z) < p.halfZ) return true
    }
    return false
  }

  /** The arcade paving continues through the side alleys. Stop the
   * cross-paths at the gravel walk and clear the stunt and wash lanes. */
  terraces(): void {
    this.promenade = true
    const { rx, rz, z: centre } = STUDIO
    const strip = (from: number, to: number, color: number, look: Look) => {
      this.b.put(new RingGeometry(from, to, 312), color, look,
        0, .004, centre, { rx: -Math.PI / 2, s: [rx, rz, 1] })
    }
    strip(INNER, .928, 0x8d7267, LOOK.setts)
    strip(.928, .93, 0xe1c9a4, LOOK.matte)
    strip(.93, .949, 0xc8b496, LOOK.paving)
    strip(.949, 1, 0x967d6c, LOOK.setts)
    for (const e of [-1, 1]) {
      for (const z of [-114.4, -96.2, -81.2, 1.1, 12.4, 31, 53.7, 66.7, 86.4]) {
        if (e < 0 && z > -107 && z < 0) continue
        const x = rx * Math.sqrt(.935 ** 2 - ((z - centre) / rz) ** 2)
        this.walk(true, z, e * 96.123, e * x, 2.42)
      }
      for (const north of [false, true]) {
        const x = e * (north ? 53 : e < 0 ? 61.42 : 57)
        const edge = (north ? LOOP.north : LOOP.south) + (north ? -1 : 1) * (LOOP.half + FLAGS)
        this.walk(false, x, edge, centre + (north ? -rz : rz) * Math.sqrt(.938 ** 2 - (x / rx) ** 2))
      }
    }
  }

  flags(x: number, z: number, w: number, d: number, color = 0xc8b39a, look: Look = LOOK.paving, y = .016): void {
    this.b.box(w, .046, d, x, y - .023, z, color, look, 0)
    this.paving(x, z, w, d)
  }

  /** Level with the grass, including paving laid by the fair and the park. */
  paving(x: number, z: number, w: number, d: number): void {
    this.clear(x, z, w, d, true)
  }

  /** Leave the lawn intact between a circular walk and the railway. */
  circle(x: number, z: number, radius: number): void {
    this.circles.push({ x, z, radius })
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
