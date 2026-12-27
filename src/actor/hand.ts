import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, surface } from '../gfx/surface.ts'
import type { Outfit } from './outfits.ts'
import { HAND_DROP, type Reach } from './reach.ts'

const turn = new THREE.Quaternion(), delta = new THREE.Vector3()

/** Cross sections from the roots of the fingers to the heel of the
 * hand. The palm is flatter at the knuckles and narrows at the wrist. */
function palm(): THREE.BufferGeometry {
  const rings = [
    [-.006, .047, 0, 0], [.002, .046, .047, .011], [.014, .045, .061, .017],
    [.031, .041, .064, .023], [.052, .032, .063, .033], [.073, .024, .057, .039],
    [.09, .018, .048, .041], [.104, .016, .036, .033], [.114, .016, 0, 0],
  ] as const
  const sides = 16, vertices = [], indices = []
  for (const [i, [z, y, w, h]] of rings.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = j * Math.PI * 2 / sides, x = Math.cos(a), v = Math.sin(a)
      vertices.push(w * x, y + h * v * (1 + .28 * x * x), z)
      if (i) {
        const l = i * sides + j, r = i * sides + (j + 1) % sides
        indices.push(l - sides, r - sides, r, r, l, l - sides)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const back = palm()

/** X along the handle, Y above it and the wrist on the near (+Z) side.
 * Bend each knuckle in turn. The last two joints come under the lever
 * after the fingertips have cleared it. */
function shape(o: Outfit, side: number, curl: number): THREE.BufferGeometry {
  const b = new Batch(), c = o.gloves ?? o.skin
  b.put(back, c, LOOK.matte)
  for (let i = 0; i < 4; i++) {
    const root = side * (.047 - i * .031), short = Math.abs(i - 1.25)
    const spread = (1 - curl) * root * .17
    const little = i === 3 ? .009 : 0
    let x = root, y = .044 - .002 * short, z = .034
    const points = [new THREE.Vector3(x, y, z)]
    const bend = (length: number, angle: number) => {
      x += spread * length / .14
      y -= length * Math.sin(angle)
      z -= length * Math.cos(angle)
      points.push(new THREE.Vector3(x, y, z))
    }
    bend(.044, -.12)
    bend(.037, .04 + .55 * curl)
    bend(.039 - .0016 * short - .42 * little, .07 + 1.46 * curl)
    bend(.023 - .002 * short - .83 * little, .13 + 2.26 * curl)
    // Identical ring counts in every pose, including on a coarse build.
    const radius = .017 - short * .0006
    b.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, radius, 8), c, LOOK.matte)
    b.ball(radius, x, y, z, c, LOOK.matte)
  }
  // Opposing the fingers, the thumb comes under the near side of the
  // lever. The thick pad at its base stays against the palm.
  const thumb = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * .031, .027, .067),
    new THREE.Vector3(side * .051, .012, .059),
    new THREE.Vector3(side * (.069 - .012 * curl), -.003 - .014 * curl, .057),
    new THREE.Vector3(side * (.081 - .042 * curl), -.008 - .03 * curl, .043 - .009 * curl),
  ])
  b.put(new THREE.TubeGeometry(thumb, 8, .021, 9), c, LOOK.matte)
  const tip = thumb.points[3]!
  b.ball(.021, tip.x, tip.y, tip.z, c, LOOK.matte)
  return b.bake()
}

/** One mesh from the start of a reach until the wrist drops. Only
 * upload new vertices while the fingers are actually moving. */
export class Hand extends THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  private readonly poses: readonly [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry]
  private readonly rest = new THREE.Quaternion()
  private readonly halfway = new THREE.Quaternion()
  private turning = false
  private bend = -1
  readonly arc = new THREE.Vector3()

  constructor(o: Outfit, side: number) {
    const open = shape(o, side, 0)
    super(open.clone(), surface())
    this.poses = [open, shape(o, side, .5), shape(o, side, 1)]
    for (const a of ['position', 'normal']) {
      const attribute = this.geometry.getAttribute(a)
      if (attribute instanceof THREE.BufferAttribute) attribute.setUsage(THREE.DynamicDrawUsage)
    }
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .157)
    this.castShadow = this.receiveShadow = true
    // In a loose arm, point the fingers down with the thumb forward.
    this.rest.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, side), new THREE.Vector3(side, 0, 0), new THREE.Vector3(0, 1, 0)))
  }

  /** The arm joins the heel of the hand, behind the fingers. The
   * physical hand target stays on the handle as the wrist rolls. */
  wrist(out: THREE.Vector3): void {
    const arm = this.parent!
    out.set(0, .021, .077).applyQuaternion(this.quaternion).add(this.position)
      .applyQuaternion(arm.quaternion).add(arm.position)
  }

  /** The wrist turns over the brass before the fingers close. Use its
   * actual position after passing the case, so a reach from the hinge
   * side follows the same path as one from the centre. */
  lever(grip: Reach): void {
    const arm = this.parent!, ease = THREE.MathUtils.smoothstep
    const p = this.arc.set(0, -HAND_DROP, 0).applyQuaternion(arm.quaternion).add(arm.position)
      .sub(grip.at).applyQuaternion(turn.copy(grip.frame).invert())
    const gap = p.length()
    if (gap >= .55 || grip.weight === 1 && grip.curl === 1) {
      this.pose(grip.frame, grip.alignment, grip.curl)
      return
    }
    const curl = Math.min(grip.curl, 1 - ease(gap, 0, .123))
    const travel = Math.max(gap, .1 * (1 - curl))
    // A swinging handle may accelerate away from a straight arm.
    // Centre the palm until the tips have lifted clear of the spindle.
    const clear = grip.follow ? Math.min(travel, .06 + .4 * (1 - grip.weight)) : travel
    const across = -p.x * (1 - ease(clear, .035, .175))
    const lift = (.064 * ease(clear, 0, .086) - p.y) * (1 - ease(gap, .084, .55))
    const out = (.185 * ease(clear, .02, .19) - p.z) * (1 - ease(gap, .207, .55))
    // On a pull the panel can overtake the elbow. Curve the hand
    // around its free edge before returning to the ordinary arm swing.
    const edge = p.x * grip.lever
    const around = grip.lever * Math.max(0, .36 - edge) * ease(-p.z, 0, .18) * ease(edge, .09, .255)
    const slide = (across + around) * (1 - ease(gap, .395, .55))
    this.pose(grip.frame, grip.alignment, curl)
    this.arc.set(slide, lift, out).clampLength(0, .245).applyQuaternion(grip.frame)
    this.position.add(delta.copy(this.arc).applyQuaternion(turn.copy(arm.quaternion).invert()))
  }

  pose(frame: THREE.Quaternion | undefined, align: number, curl: number): void {
    this.arc.setScalar(0)
    const rest = this.rest, mid = this.halfway
    this.quaternion.copy(rest)
    if (frame && align) {
      turn.copy(this.parent!.quaternion).invert().multiply(frame)
      if (align === 1) this.quaternion.copy(turn)
      else {
        // Reaching back can take the forearm through 180 degrees.
        // Stay on the same arc even when the other way becomes shorter.
        const sign = turn.dot(this.turning ? mid : rest) < 0 ? -1 : 1
        mid.set(rest.x + sign * turn.x, rest.y + sign * turn.y,
          rest.z + sign * turn.z, rest.w + sign * turn.w).normalize()
        if (align < .5) this.quaternion.slerp(mid, 2 * align)
        else this.quaternion.copy(mid).slerp(turn, 2 * align - 1)
      }
    }
    this.turning = align > 0 && align < 1
    // The forearm targets the centre of a closed fist. Resting hands
    // hang from the palm instead of the empty space under the fingers.
    this.position.set(0, -.033, -.058).applyQuaternion(this.quaternion).multiplyScalar(1 - align)
    this.position.y -= HAND_DROP
    const bent = THREE.MathUtils.lerp(.21, curl, align)
    if (this.bend === bent) return
    this.bend = bent
    const i = bent <= .5 ? 0 : 1, k = 2 * bent - i
    for (const name of ['position', 'normal']) {
      const a = this.poses[i].getAttribute(name).array, b = this.poses[i + 1]!.getAttribute(name).array
      const attribute = this.geometry.getAttribute(name), out = attribute.array
      for (let v = 0; v < out.length; v++) out[v] = (1 - k) * a[v]! + k * b[v]!
      attribute.needsUpdate = true
    }
  }
}
