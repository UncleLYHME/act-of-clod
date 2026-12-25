import * as THREE from 'three'
import type { Limb } from './physics.ts'

const V = new THREE.Vector3(), ALL = new THREE.Vector3(), Q = new THREE.Quaternion()
/** Share of its energy, and joules on top of that, that a body may gain in one step from gravity, its own muscles and rounding. */
const SHARE = 1.12, SPARE = 250
/** What is left of the speed of somebody whose landing went wrong. */
const THUD = 0.5

interface State { p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3 }
/** Moment of inertia of a limb about its own axes, and how those are turned in it. */
interface Heft { i: THREE.Vector3; q: THREE.Quaternion }

/**
 * Keeps a body in one piece. A light limb caught between a heavy one and the ground can pull a joint open by centimetres, and the solver
 * closes the gap in a single step, at whatever speed that takes: now and then a hard landing sent people up through the painted sky.
 * Falling and hitting things only ever costs energy, so a step that made some is not allowed to stand, and the landing is a thud instead.
 * In mid-air the body as a whole keeps its speed, whatever the limbs are up to.
 */
export class Steady {
  private readonly was: State[] = []
  private readonly heft: Heft[] = []
  private energy = 0
  /** Joules of the body as a whole, out of `energy`. */
  private whole = 0
  /** The last step was wrong as well. */
  private again = false
  private readonly limbs: readonly Limb[]
  /** Closes the joints. Without it a body that is stuck stays stuck. */
  private readonly mend: () => void

  constructor(limbs: readonly Limb[], mend: () => void) {
    this.limbs = limbs
    this.mend = mend
  }

  get mass(): number {
    return this.limbs.reduce((a, l) => a + l.mass, 0)
  }

  /** Speed and spin of every limb. Limbs that swing out turn one into the other, which is nobody's fault. Leaves the speed of the whole in `ALL`. */
  private count(): void {
    let e = 0, mass = 0
    ALL.set(0, 0, 0)
    this.limbs.forEach(({ body, mass: m }, n) => {
      const h = (this.heft[n] ??= { i: new THREE.Vector3().copy(body.principalInertia() as THREE.Vector3), q: new THREE.Quaternion().copy(body.principalInertiaLocalFrame() as THREE.Quaternion) })
      V.copy(body.linvel() as THREE.Vector3)
      e += m * V.lengthSq()
      ALL.addScaledVector(V, m)
      mass += m
      V.copy(body.angvel() as THREE.Vector3).applyQuaternion(Q.copy(body.rotation() as THREE.Quaternion).multiply(h.q).invert())
      e += h.i.x * V.x ** 2 + h.i.y * V.y ** 2 + h.i.z * V.z ** 2
    })
    ALL.divideScalar(mass)
    this.energy = e / 2
    this.whole = (mass * ALL.lengthSq()) / 2
  }

  /** Before a step. */
  note(): void {
    this.count()
    this.limbs.forEach(({ body }, i) => {
      const s = (this.was[i] ??= { p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3() })
      s.p.copy(body.translation() as THREE.Vector3)
      s.q.copy(body.rotation() as THREE.Quaternion)
      s.v.copy(body.linvel() as THREE.Vector3)
      s.w.copy(body.angvel() as THREE.Vector3)
    })
  }

  /** After it. `pushed` is how many joules others can have added, or null in mid-air; it is only asked for when it matters. Says whether something was wrong. */
  check(pushed: () => number | null): boolean {
    const had = this.energy, inside = had - this.whole
    this.count()
    if (this.energy <= had * SHARE + SPARE) return (this.again = false)
    const extra = pushed()
    if (extra === null) {
      this.calm(ALL, Math.min(1, Math.sqrt((inside * SHARE + SPARE) / Math.max(1, this.energy - this.whole))))
      return (this.again = false)
    }
    if (this.energy <= had * SHARE + SPARE + extra) return (this.again = false)
    // twice running means that they are stuck in something, and the same step again would end the same way: let them out, slowly
    if (this.again) this.calm(ALL.set(0, 0, 0), Math.sqrt(had / this.energy))
    else {
      this.limbs.forEach(({ body }, i) => {
        const s = this.was[i]
        if (!s) return
        body.setTranslation(s.p, true)
        body.setRotation(s.q, true)
        body.setLinvel(s.v.multiplyScalar(THUD), true)
        body.setAngvel(s.w.multiplyScalar(THUD), true)
      })
    }
    this.mend()
    return (this.again = true)
  }

  /** Every limb keeps `share` of its spin, and of its speed compared to `around`. */
  private calm(around: THREE.Vector3, share: number): void {
    for (const { body } of this.limbs) {
      body.setLinvel(V.copy(body.linvel() as THREE.Vector3).sub(around).multiplyScalar(share).add(around), true)
      body.setAngvel(V.copy(body.angvel() as THREE.Vector3).multiplyScalar(share), true)
    }
  }
}
