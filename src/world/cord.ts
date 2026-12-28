import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, surface } from '../gfx/surface.ts'

const H = 1 / 120, N = 24, ROPE = 0x463f39
export const rail = (x: number): number => 2.16 + .21 * x * x / 9

const delta = new THREE.Vector3(), centre = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
const q = new THREE.Quaternion(), m = new THREE.Matrix4(), scale = new THREE.Vector3()

function copies(b: Batch, n: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(b.bake(), surface(), n)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 6.5)
  return mesh
}

/** A sagging line of equal spans. While both posts are up, the two
 * draws are static. Only a broken line needs a simulation. */
export class Cord extends THREE.Group {
  private readonly pts = Array.from({ length: N + 1 }, (_, i) => {
    const x = i * 6 / N - 3
    const home = new THREE.Vector3(x, rail(x), 0)
    return { home, p: home.clone(), old: home.clone(), fixed: i === 0 || i === N }
  })
  private readonly lengths = this.pts.slice(1).map(({ p }, i) => p.distanceTo(this.pts[i]!.p))
  private readonly cord: THREE.InstancedMesh
  private readonly clips: THREE.InstancedMesh
  private readonly stations: number[]
  private moving = 0
  private carry = 0
  private dirty = true

  constructor(places: number[]) {
    super()
    this.stations = places.map(x => (x + 3) * N / 6)
    this.cord = copies(new Batch().cyl(.013, .013, 1, 0, 0, 0, ROPE, LOOK.matte, 5), N)
    const peg = new Batch()
    peg.box(.042, .141, .129, 0, .031, 0, 0xda9f51, LOOK.wood, .008)
    peg.box(.049, .019, .136, 0, .016, 0, ROPE, LOOK.metal, .003)
    this.clips = copies(peg, places.length)
    this.add(this.cord, this.clips)
    this.draw()
  }

  get taut(): boolean { return this.pts[0]!.fixed && this.pts[N]!.fixed }

  release(side: number): boolean {
    const end = this.pts[side < 0 ? 0 : N]!
    if (!end.fixed) return false
    end.fixed = false
    end.old.z = end.p.z - side * 1.56 * H
    this.moving = 3.5
    return true
  }

  reset(): void {
    if (this.taut) return
    this.moving = this.carry = 0
    for (const [i, a] of this.pts.entries()) {
      a.fixed = i === 0 || i === N
      a.p.copy(a.home)
      a.old.copy(a.home)
    }
    this.dirty = true
  }

  step(h: number): void {
    if (this.moving <= 0) return
    // p - old encodes the distance covered in one interval. Keep that
    // interval constant even through hit stop and uneven physics steps.
    this.carry += h
    while (this.carry + 1e-10 >= H) {
      this.carry -= H
      this.moving -= H
      this.advance()
    }
  }

  private advance(): void {
    this.dirty = true
    for (const { p, old, fixed } of this.pts) {
      if (fixed) continue
      delta.subVectors(p, old).multiplyScalar(p.y < .045 ? .64 : .975)
      old.copy(p)
      p.add(delta)
      p.y -= 13 * H * H
    }
    for (let pass = 0; pass < 8; pass++) {
      for (let j = 0; j < N; j++) {
        const i = pass % 2 ? N - 1 - j : j
        const a = this.pts[i]!, b = this.pts[i + 1]!
        delta.subVectors(b.p, a.p)
        const length = Math.max(.00001, delta.length())
        delta.multiplyScalar((1 - this.lengths[i]! / length) * (a.fixed || b.fixed ? 1 : .5))
        if (!a.fixed) a.p.add(delta)
        if (!b.fixed) b.p.sub(delta)
      }
      for (const { p } of this.pts) p.y = Math.max(.039, p.y)
    }
  }

  draw(): void {
    if (!this.dirty) return
    this.dirty = false
    for (let i = 0; i < N; i++) {
      const p = this.pts[i]!.p, next = this.pts[i + 1]!.p
      const h = delta.subVectors(next, p).length()
      centre.lerpVectors(p, next, .5)
      q.setFromUnitVectors(up, delta.normalize())
      this.cord.setMatrixAt(i, m.compose(centre, q, scale.set(1, h + .004, 1)))
    }
    for (const [i, at] of this.stations.entries()) {
      const j = Math.floor(at), p = this.pts[j]!.p, next = this.pts[j + 1]!.p
      centre.lerpVectors(p, next, at - j)
      if (centre.y < .087) centre.y = .087
      q.setFromAxisAngle(delta.set(0, 0, 1), Math.atan2(next.y - p.y, next.x - p.x))
      this.clips.setMatrixAt(i, m.compose(centre, q, scale.setScalar(1)))
    }
    this.cord.instanceMatrix.needsUpdate = this.clips.instanceMatrix.needsUpdate = true
  }
}
