import * as THREE from 'three'
import { Batch, prototype } from '../../gfx/batch.ts'
import { silhouettes } from '../../gfx/pool.ts'
import { LOOK } from '../../gfx/surface.ts'

export const DAIRY_BLUE = 0x205599, MILK = 0xfff6dd, FOIL = 0xdf4330
const SLAT = 0x347ab7, STRAP = 0x173d7a
const glass = new THREE.LatheGeometry([
  [0, 0], [.064, 0], [.075, .013], [.075, .184], [.071, .208],
  [.041, .263], [.034, .285], [.034, .303], [.04, .309], [.04, .319], [0, .319],
].map(([r, h]) => new THREE.Vector2(r, h)), 10)

/** Square-shouldered pints with crimped foil caps. The rounded edge
 * at the heel catches a line of light inside the blue crates. */
export function pint(b: Batch, x: number, y: number, z: number, foil = FOIL): void {
  b.put(glass, MILK, LOOK.gloss, x, y, z)
    .cyl(.039, .046, .023, x, y + .321, z, foil, LOOK.metal, 10)
    .cyl(.0758, .0758, .034, x, y + .139, z, foil, LOOK.paint, 10)
}

/** Open handholds on the ends. A tray and a stack of three empty
 * return trays can share the same runners. */
export function rack(b: Batch, x: number, y: number, z: number): void {
  b.box(.831, .045, .703, x, y + .023, z, STRAP, LOOK.gloss, 0)
  for (const e of [-1, 1]) {
    const u = x + e * .404, v = z + e * .339
    for (const h of [.054, .183]) {
      b.box(.043, .048, .709, u, y + h, z, DAIRY_BLUE, LOOK.gloss, 0)
        .box(.846, .048, .039, x, y + h, v, DAIRY_BLUE, LOOK.gloss, 0)
    }
    for (let j = -3; j <= 3; j++) {
      b.box(.034, .129, .047, u, y + .116, z + j * .104, SLAT, LOOK.gloss, 0)
      if (Math.abs(j) > 1) b.box(.058, .131, .035, x + .12 * j, y + .116, v, SLAT, LOOK.gloss, 0)
    }
    b.box(.267, .025, .047, x, y + .178, v, STRAP, LOOK.gloss, 0)
  }
}

function distantPint(b: Batch, x: number, y: number, z: number, foil: number): void {
  b.spin([[.074, 0], [.074, .204], [.04, .273], [.037, .314]], x, y, z, MILK, LOOK.gloss, 6)
  b.cyl(.04, .046, .024, x, y + .32, z, foil, LOOK.metal, 6)
}

/** These six come free on impact. Their crate stays behind. */
export function unsecured(): THREE.Mesh {
  const row = (b: Batch, shape: typeof distantPint) => {
    for (const e of [-1, 1]) for (const k of [-1, 0, 1]) shape(b, e * .744, .634, -.717 + k * .205, FOIL)
  }
  const load = prototype('top-pints', b => row(b, pint))
  if (!silhouettes.has(load.geometry)) {
    const b = new Batch()
    row(b, distantPint)
    const draft = b.bake()
    silhouettes.set(load.geometry, [draft, draft, draft])
  }
  return load
}

/** All eight secured trays share two shapes. Preserve the rows of
 * pale shoulders and coloured tops as the handholds disappear. */
export function crate(foil: number): THREE.Mesh {
  const fill = (put: (x: number, z: number) => void) => {
    for (const i of [-1.5, -.5, .5, 1.5]) for (const k of [-1, 0, 1]) put(i * .19, k * .206)
  }
  const tray = prototype('milk-tray:' + foil, b => {
    rack(b, 0, 0, 0)
    fill((x, z) => pint(b, x, .046, z, foil))
  })
  if (!silhouettes.has(tray.geometry)) {
    const mid = new Batch(), far = new Batch()
    mid.box(.846, .189, .709, 0, .101, 0, SLAT, LOOK.gloss, 0)
    for (const y of [.046, .183]) mid.box(.852, .048, .715, 0, y, 0, DAIRY_BLUE, LOOK.gloss, 0)
    fill((x, z) => distantPint(mid, x, .046, z, foil))
    far.box(.846, .205, .709, 0, .104, 0, DAIRY_BLUE, LOOK.gloss, 0)
    far.box(.72, .069, .564, 0, .236, 0, MILK, LOOK.gloss, 0)
    fill((x, z) => {
      far.spin([[.075, .26], [.042, .355]], x, 0, z, MILK, LOOK.gloss, 5)
      far.box(.079, .028, .079, x, .364, z, foil, LOOK.metal, 0)
    })
    const distant = far.bake()
    silhouettes.set(tray.geometry, [mid.bake(), distant, distant])
  }
  return tray
}
