import * as THREE from 'three'
import { column, TILT } from '../../actor/steering.ts'
import { Batch, solid } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Wear } from './wear.ts'

// From the wheel boss, round the stitched edge to the tether in the middle
// of the driver-facing panel. Radius, depth and lift in steering-column space.
const PANELS = [
  [.022, .026, 0], [.046, .031, .014], [.086, .032, .025], [.139, .035, .039],
  [.166, .048, .046], [.18, .071, .05], [.184, .081, .051], [.181, .086, .051],
  [.176, .102, .052], [.159, .127, .054], [.129, .147, .062], [.096, .152, .074],
  [.073, .151, .082], [.045, .141, .087], [.023, .131, .09], [.019, .132, .09], [0, .131, .09],
] as const
const SIDES = 56

function pattern() {
  const full: number[] = [], spent: number[] = [], index: number[] = []
  for (const [row, [radius, depth, lift]] of PANELS.entries()) {
    const t = row / (PANELS.length - 1)
    for (let i = 0; i < SIDES; i++) {
      const angle = i * 2 * Math.PI / SIDES
      const x = Math.cos(angle), y = Math.sin(angle)
      const ripple = .58 * Math.cos(11 * angle + t) + .42 * Math.sin(17 * angle - 5 * t)
      const r = radius * (1 + .024 * ripple + .019 * x * y + .025 * Math.cos(4 * angle + .77))
      const gathers = Math.sin(6 * angle + 1.6 * t) * .5 + Math.sin(9 * angle - .84) * .5
      full.push(r * x, lift + r * y * 1.066, -depth + ripple * r * .028 +
        gathers * (t > .56 ? Math.min(.006, r * r * 1.64) : r * .021))
      // As the vents empty, the seam droops over the lower spoke. Gather
      // the slack in deeper pleats and leave the horn clear for use again.
      const pleat = Math.cos(7 * angle + 4 * t) * .055 + ripple * .044
      const fold = r * (.49 + pleat)
      spent.push(fold * x - .026 * t, -.033 - .129 * t + fold * y * .49,
        -.028 - .063 * Math.sin(2.2 * t) - fold * y * .42 - r * pleat)
      if (row) {
        const a = (row - 1) * SIDES + i, b = (row - 1) * SIDES + (i + 1) % SIDES
        if (!radius) {
          for (let j = 0; j < SIDES; j++) index.push(a + j, a + SIDES, a + (j + 1) % SIDES)
          break
        }
        index.push(a, a + SIDES, b + SIDES, a, b + SIDES, b)
      }
    }
  }
  const cloth = new THREE.BufferGeometry().setIndex(index)
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(full, 3))
  cloth.computeVertexNormals()
  const clothGeo = new Batch().put(cloth, 0xfff9ec, LOOK.matte).bake()
  const dye = clothGeo.getAttribute('color')
  for (let i = 0; i < SIDES; i++) {
    dye.setXYZ(6 * SIDES + i, .65, .63, .59)
    dye.setXYZ(14 * SIDES + i, .8, .76, .69)
  }
  // Replace the packed static normals when the first fold is drawn.
  clothGeo.deleteAttribute('normal')
  clothGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .31)
  return { clothGeo, full, spent }
}

let cut: ReturnType<typeof pattern> | undefined

/** Build the moving fabric only for a vehicle whose inflator has fired.
 * Its attachment tilts with the column, independently of steering lock. */
export class Airbag {
  readonly bag: THREE.Mesh
  private age = -1

  constructor(van: boolean) {
    cut ??= pattern()
    this.bag = solid(cut.clothGeo.clone(), false)
    this.bag.position.set(...column(van))
    this.bag.rotation.x = TILT
    this.bag.visible = false
    this.bag.renderOrder = 1
  }

  reset(): void { this.age = -1; this.bag.visible = false }

  draw(wear: Wear): boolean {
    const age = Math.min(wear.airbag, .61)
    if (this.age === age) return false
    this.age = age
    this.bag.visible = age > 0
    if (!this.bag.visible) return true
    const { full, spent } = cut!
    const geo = this.bag.geometry, pos = geo.getAttribute('position')
    const p = wear.cushion, sag = age > .111 ? 1 - p : 0, packed = 1 - p - sag
    const sway = sag * .011 * Math.sin(24 * (age - .25)) * (1 - THREE.MathUtils.smoothstep(age, .3, .61))
    for (let i = 0, j = 0; i < pos.count; i++, j += 3) {
      pos.setXYZ(i, p * full[j]! + sag * spent[j]! + sway * (i / pos.count),
        p * full[j + 1]! + sag * spent[j + 1]!,
        p * full[j + 2]! + sag * spent[j + 2]! - packed * .03)
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
    return true
  }
}
