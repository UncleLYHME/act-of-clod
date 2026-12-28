import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { followCap, plunger } from '../plunger.ts'
import type { Carrier } from '../../physics/carry.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { carriage, RAIL, WEST } from './line.ts'
import { across, BRASS, CREAM, forward, IRON, LIVERY, runningGear } from './running-gear.ts'

const UP = new THREE.Vector3(0, 1, 0)
const FIR = 0x0f6251, PLANK = 0xc48d57
const LIMIT = .744, GATE = .793, RAIL_FACE = -.404, OFFSET = .104
const smooth = THREE.MathUtils.smoothstep

/** Open brake van. The platform faces the sliding half gates, and
 * beyond them a brass whistle valve doubles as the starting signal. */
export class Van implements Carrier {
  readonly body: Thing
  readonly button: THREE.Mesh
  private readonly leaves: THREE.Mesh[] = []
  private readonly local = new THREE.Vector3()
  private readonly q = new THREE.Quaternion()
  private readonly run: (metres: number) => void
  private pressed = -1
  private drawn = 0
  private last = Math.PI
  yaw = Math.PI
  private readonly s: Site

  constructor(s: Site, press: () => void) {
    this.s = s
    const o = new THREE.Group(), b = new Batch()
    o.userData.stir = 0
    this.run = runningGear(o, false)
    const shapes: Shape[] = [
      { kind: 'box', half: [.831, .082, 1.58], at: [0, -.082, 0] },
      { kind: 'box', half: [.041, .461, 1.523], at: [-.785, .461, 0] },
    ]
    for (let i = -3; i <= 3; ++i) b.box(.227, .049, 3.121, i * .231, -.022, 0, i % 2 ? PLANK : 0xbf804f, LOOK.wood, .007)
    for (const e of [-1, 1]) {
      b.box(1.637, .544, .101, 0, .263, e * 1.501, FIR, LOOK.gloss, .024)
        .box(1.641, .052, .106, 0, .454, e * 1.501, CREAM, LOOK.matte, .009)
        .cyl(.034, .034, 1.56, 0, .898, e * 1.501, BRASS, LOOK.metal, 10, across)
        .cyl(.023, .023, 1.546, 0, .689, e * 1.501, BRASS, LOOK.metal, 8, across)
      shapes.push({ kind: 'box', half: [.793, .461, .051], at: [0, .461, e * 1.501] })
      for (const side of [-1, 1]) {
        for (const z of [.716, 1.501]) {
          b.cyl(.041, .059, .921, .781 * side, .452, z * e, FIR, LOOK.gloss, 9)
          b.ball(.063, .781 * side, .918, z * e, BRASS, LOOK.metal)
        }
        const span = side > 0 ? .799 : 1.509, mid = e * (1.511 - span / 2)
        b.box(.071, .53, span, side * .781, .263, mid, FIR, LOOK.gloss, .019)
          .box(.078, .052, span + .003, side * .781, .454, mid, CREAM, LOOK.matte, .007)
        for (const y of [.688, .898]) b.cyl(.029, .029, span, side * .781, y, mid, BRASS, LOOK.metal, 10, forward)
      }
      shapes.push({ kind: 'box', half: [.05, .459, .424], at: [.794, .459, e * 1.096] })
    }
    // The guard's brass foot rail leaves room to swing at the valve,
    // which sits just left of centre under the bare hand.
    for (const side of [-1, 1]) {
      b.box(.253, .397, .057, -.57, .233, .238 * side, FIR, LOOK.paint, .014)
      b.cyl(.064, .064, .053, -.455, .429, .241 * side, IRON, LOOK.metal, 16, forward)
    }
    b.cyl(.051, .051, .585, -.455, .429, 0, BRASS, LOOK.metal, 16, forward)
    b.box(.249, .034, .46, -.573, .354, 0, PLANK, LOOK.wood, .009)
    b.box(.131, 1.406, .628, -.755, .702, OFFSET, IRON, LOOK.paint, .069)
      .box(.152, .713, .65, -.765, 1.157, OFFSET, FIR, LOOK.gloss, .04)
      .cyl(.212, .212, .059, -.681, 1.223, OFFSET, BRASS, LOOK.metal, 20, across)
      .cyl(.174, .174, .06, -.656, 1.223, OFFSET, IRON, LOOK.metal, 20, across)
    this.button = plunger('WHISTLE')
    this.button.rotation.y = Math.PI / 2
    this.button.position.set(-.599, 1.223, OFFSET)
    o.add(b.mesh(), this.button)
    shapes.push({ kind: 'box', half: [.08, .751, .326], at: [-.763, .751, OFFSET] },
      { kind: 'box', half: [.14, .24, .289], at: [RAIL_FACE - .14, .24, 0] },
      { kind: 'post', axis: 'x', r: .155, h: .127, at: [-.614, 1.223, OFFSET] })
    for (const e of [-1, 1]) {
      const leaf = prototype('van-gate', b => {
        b.box(.049, .496, .694, 0, -.172, 0, LIVERY, LOOK.gloss, .021)
        for (const z of [-.311, .311]) b.cyl(.033, .033, .875, 0, 0, z, IRON, LOOK.metal, 9)
        for (const y of [.158, .407]) b.cyl(.03, .03, .675, 0, y, 0, BRASS, LOOK.metal, 10, forward)
        b.box(.051, .051, .615, 0, .027, 0, CREAM, LOOK.gloss, .007)
      })
      leaf.position.set(GATE + .073, .476, e * 1.103)
      this.leaves.push(leaf)
      o.add(leaf)
      shapes.push({ kind: 'box', half: [.033, .439, .348], at: [.866, .476, e * 1.103] })
    }
    this.body = s.add({ name: 'Guard’s van', nature: 'moved', cover: 'motor', value: 2800, grip: 1570, mass: 535, wilful: true,
      at: [WEST, RAIL.deck, RAIL.stop], ry: Math.PI, object: o, shapes,
      plunger: (t, at) => this.onButton(at) ? followCap(t, this.button) : undefined,
      onSmack: (t, hit) => {
        if (t.state !== 'home') return
        if (this.onButton(hit.at)) {
          this.pressed = s.time
          press()
        }
      },
    })
  }
  reset(): void {
    this.body.before.setScalar(0)
    this.last = this.yaw = Math.PI
    this.pressed = -1
    this.draw(0)
    this.panel(0)
  }
  private relative(p: THREE.Vector3) {
    const b = this.body.body
    return this.local.copy(p).sub(b.translation()).applyQuaternion(this.q.copy(b.rotation()).invert())
  }
  inside(p: THREE.Vector3, who: 'near' | 'rider' | 'fallen' = 'near'): boolean {
    const a = this.relative(p)
    // No roof. A boarded passenger can jump as high as their boots
    // allow, without catching an unrelated visitor flying overhead.
    return Math.abs(a.x) < .797 && Math.abs(a.z) < 1.498 && a.y > (who === 'fallen' ? 0 : .51) &&
      (who === 'rider' || a.y < 2.85)
  }
  onButton(at: THREE.Vector3): boolean {
    const p = this.relative(at)
    return p.x < -.536 && p.x > -.71 && Math.abs(p.z - OFFSET) < .2 && Math.abs(p.y - 1.223) < .208
  }
  clear(p: THREE.Vector3): boolean {
    const a = this.relative(p)
    return a.x < .497 && a.x > -.61 && Math.abs(a.z) < 1.224 && a.y > .74 && a.y < 1.023
  }
  panel(shut: number): void {
    const t = this.s.time - this.pressed
    const down = smooth(t, 0, .053) * (1 - smooth(t, .066, .233))
    const x = -.599 - .067 * down, gap = 1.103 - .755 * shut
    if (this.button.position.x === x && this.leaves[1]!.position.z === gap) return
    this.button.position.x = x
    for (const [i, leaf] of this.leaves.entries()) {
      leaf.position.z = (i ? 1 : -1) * gap
      this.body.colliders.at(i - 2)!.setTranslationWrtParent(leaf.position)
    }
    this.body.spec.object!.userData.stir++
  }
  move(distance: number, h: number) {
    const { x, z, yaw } = carriage(distance, .867)
    const t = this.body, next = this.local.set(x, RAIL.deck, z)
    this.last = this.yaw
    this.yaw = yaw
    t.before.copy(next).sub(t.body.translation()).multiplyScalar(1 / h)
    t.body.setNextKinematicTranslation(next)
    t.body.setNextKinematicRotation(this.q.setFromAxisAngle(UP, yaw))
  }
  draw(distance: number) {
    if (distance === this.drawn) return
    this.run(distance)
    this.drawn = distance
  }

  /** carry() already added the centre's travel. Take the remaining
   * offset round the bend too, including during a jump on the deck. */
  enclose(p: THREE.Vector3, radius: number, half: number): boolean {
    p.applyAxisAngle(UP, -this.last)
    const feet = p.y - half
    if (feet < .93) {
      p.x = clamp(p.x, radius - LIMIT, LIMIT - radius)
      p.z = clamp(p.z, radius - 1.45, 1.45 - radius)
    }
    // The whistle and its case rise above the other rails. Let a jump
    // clear the low sides, but keep boots out of the controls.
    if (feet < 1.502 && p.x < 0) {
      if (feet < .48) cabinet(p, radius, RAIL_FACE, .289)
      p.z -= OFFSET
      cabinet(p, radius, -.683, .326)
      if (feet < 1.378) cabinet(p, radius, -.55, .155)
      p.z += OFFSET
    }
    p.applyAxisAngle(UP, this.yaw)
    if (p.y > half) return false
    p.y = half
    return true
  }
}

// Resolve against a rounded corner in the deck plane, preserving the
// component of the stride along it.
function cabinet(p: THREE.Vector3, radius: number, face: number, width: number) {
  const x = Math.max(p.x - face, 0), z = p.z - clamp(p.z, -width, width)
  const d = Math.hypot(x, z)
  if (d >= radius) return
  if (d < .0001) { p.x = face + radius; return }
  p.x += x * (radius / d - 1)
  p.z += z * (radius / d - 1)
}
