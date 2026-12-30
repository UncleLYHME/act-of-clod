import * as THREE from 'three'
import { HAND_DROP } from '../actor/reach.ts'
import type { Ragdoll } from '../actor/ragdoll.ts'
import { clamp, TAU } from '../core/math.ts'
import type { Grapple } from '../game/grapple.ts'
import { LINES } from '../game/tether.ts'
import { Batch } from './batch.ts'
import { LOOK, surface } from './surface.ts'

const INK = 0x222c42, BRASS = 0xffbe39, IVORY = 0xfff4c5, RED = 0xd74630
const up = new THREE.Vector3(0, 1, 0), forward = new THREE.Vector3(0, 0, 1)
const p = new THREE.Vector3(), end = new THREE.Vector3(), wrist = new THREE.Vector3()
const dir = new THREE.Vector3(), last = new THREE.Vector3(), centre = new THREE.Vector3()
const q = new THREE.Quaternion(), m = new THREE.Matrix4(), scale = new THREE.Vector3()
const SPANS = 18

/** A ratchet, red enamel spool and brass jaws, all on the free wrist. */
function reel(): THREE.Mesh {
  const b = new Batch()
  const cross = { rz: Math.PI / 2 }, tube = { rx: Math.PI / 2 }
  b.box(.144, .12, .32, 0, .048, .014, INK, LOOK.metal, .026)
  b.box(.168, .085, .26, 0, .117, .018, BRASS, LOOK.paint, .018)
  b.cyl(.055, .075, .17, 0, .104, .185, INK, LOOK.metal, 12, tube)
  b.cyl(.058, .059, .037, 0, .104, .263, IVORY, LOOK.metal, 12, tube)
  b.cyl(.076, .076, .174, 0, .14, -.059, RED, LOOK.paint, 14, cross)
  for (const side of [-1, 1]) {
    b.cyl(.091, .091, .029, .091 * side, .14, -.059, INK, LOOK.metal, 14, cross)
    b.cyl(.068, .068, .02, .11 * side, .14, -.059, BRASS, LOOK.paint, 14, cross)
    b.cyl(.03, .03, .022, .122 * side, .14, -.059, INK, LOOK.metal, 6, cross)
    b.box(.02, .032, .047, side * .075, .161, .105, RED, LOOK.paint, .006)
  }
  return b.mesh()
}

/** The back of the three-pronged hook is local +Y. */
function claw(): Batch {
  const b = new Batch()
  b.cyl(.032, .05, .2, 0, .09, 0, INK, LOOK.metal, 9)
  b.cyl(.068, .063, .064, 0, .124, 0, RED, LOOK.paint, 12)
  b.ring(.039, .016, 0, .2, 0, IVORY, LOOK.metal)
  for (let i = 0; i < 3; i++) b.at(0, 0, 0, i * TAU / 3, () => {
    b.pipe([[.018, .122, 0], [.11, .1, 0], [.15, .05, 0], [.138, -.006, 0]], .023, BRASS, LOOK.metal, 6)
    b.cyl(.027, .003, .08, .12, -.026, 0, INK, LOOK.metal, 6, { rz: -.52 })
  })
  return b
}

function instances(b: Batch, n: number): THREE.InstancedMesh {
  const group = new THREE.InstancedMesh(b.bake(), surface(), n)
  group.frustumCulled = false
  group.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  return group
}

/** All cables share a single draw, as do the hooks. Keep the same
 * buffers when a line breaks, changes hands, or a walk ends. */
export class Grapnel extends THREE.Group {
  private readonly grip = reel()
  private readonly jaws = instances(claw(), LINES * 2 + 2)
  private readonly cable = instances(new Batch()
    .cyl(.018, .018, .98, 0, .01, 0, 0xffbf27, LOOK.glow, 6)
    .cyl(.021, .021, .15, 0, -.425, 0, INK, LOOK.matte, 6)
    .cyl(.021, .021, .07, 0, -.314, 0, IVORY, LOOK.glow, 6), (LINES + 2) * SPANS)

  constructor() {
    super()
    this.visible = false
    this.add(this.grip, this.jaws, this.cable)
  }

  private pin(at: THREE.Vector3, out: THREE.Vector3, size = 1): void {
    q.setFromUnitVectors(up, out)
    this.jaws.setMatrixAt(this.jaws.count++, m.compose(at, q, scale.setScalar(size)))
  }

  private span(a: THREE.Vector3, b: THREE.Vector3, slack: number): void {
    const gap = a.distanceTo(b)
    const n = Math.ceil(clamp(gap * 2, 4, SPANS))
    const sag = Math.min(gap * .23, .05 + Math.sqrt(Math.max(0, slack) * gap * .3))
    const width = clamp(gap * .085, 1, 2.35)
    last.copy(a)
    for (let i = 1; i <= n; i++) {
      const t = i / n
      p.lerpVectors(a, b, t)
      p.y = Math.max(.033, p.y - sag * 4 * t * (1 - t))
      const length = dir.subVectors(p, last).length()
      q.setFromUnitVectors(up, dir.normalize())
      centre.lerpVectors(last, p, .5)
      this.cable.setMatrixAt(this.cable.count++, m.compose(centre, q, scale.set(width, length + .004, width)))
      last.copy(p)
    }
  }

  draw(h: Grapple | undefined, doll: Ragdoll, reveal: number): void {
    this.visible = !!h && !!(h.active || h.lines.length)
    if (!h || !this.visible) return
    this.jaws.count = this.cable.count = 0
    for (const { a, b, length } of h.lines) {
      if (!a.follow() || !b.follow()) continue
      this.pin(a.at, a.out)
      this.pin(b.at, b.out)
      this.span(a.at, b.at, length - a.at.distanceTo(b.at))
    }
    this.grip.visible = h.active && reveal > .5
    if (h.active) {
      const arm = doll.limbs[`fore${h.hand.side}`].body
      wrist.set(0, -HAND_DROP, 0).applyQuaternion(arm.rotation()).add(arm.translation())
      this.grip.position.copy(wrist)
      dir.subVectors(h.aim, wrist).normalize()
      this.grip.quaternion.setFromUnitVectors(forward, dir)
      wrist.add(p.set(0, .104, .28).applyQuaternion(this.grip.quaternion))
      const { first, shot, winch } = h
      const pulling = winch?.pin
      if (shot) {
        end.lerpVectors(wrist, shot.end.at, shot.time / shot.travel)
        this.pin(end, dir.negate())
        this.span(wrist, end, .04)
      } else if (pulling) {
        this.pin(pulling.at, pulling.out)
        if (winch.bend) this.span(pulling.at, winch.bend, 0)
        this.span(wrist, winch.bend ?? pulling.at, winch.slack)
      } else if (this.grip.visible) this.pin(end.copy(wrist).addScaledVector(dir, .14), dir.negate(), .64)
      if (first && first.follow()) {
        this.pin(first.at, first.out)
        this.span(first.at, wrist, .14)
      }
    }
    this.jaws.instanceMatrix.needsUpdate = this.cable.instanceMatrix.needsUpdate = true
  }
}
