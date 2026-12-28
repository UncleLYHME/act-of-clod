import * as THREE from 'three'
import type { Thing } from '../../physics/thing.ts'
import { WHARF } from './chart.ts'
import type { Site } from '../context.ts'

interface Line {
  boat: Thing
  cleat: THREE.Vector3
  post: THREE.Vector3
}
const SEG = 6, SIDES = 5

/** Two breast lines for each berth, short and slack. At one end of a
 * line the cleat moves with the deck. The other end stays on the pile.
 * All lines share one draw. A broken mooring leaves no floating rope. */
export class Lines {
  private readonly lines: Line[] = []
  private readonly pos: THREE.BufferAttribute
  private readonly normal: THREE.BufferAttribute
  private readonly from = new THREE.Vector3()
  private readonly up = new THREE.Vector3(0, 1, 0)
  private readonly side = new THREE.Vector3()
  private readonly along = new THREE.Vector3()

  constructor(s: Site, boats: Thing[]) {
    for (const boat of boats) {
      const { p, q } = boat.home
      const w = Math.sign(p.x) * WHARF, finger = p.z < -174 ? -179 : -169
      const mid = w + Math.sign(p.x - w) * 6.01, facing = Math.sign(q.y)
      const side = Math.sign(p.z - finger)
      for (const end of [-1, 1]) {
        const cleat = new THREE.Vector3(facing * side * (end > 0 ? .284 : .46), .604, end * 2.24)
        const post = new THREE.Vector3(mid + facing * end * 2.095, 1.334, finger + .803 * side)
        this.lines.push({ boat, cleat, post })
      }
    }
    const count = this.lines.length * (SEG + 1) * SIDES * 3
    this.pos = new THREE.BufferAttribute(new Float32Array(count), 3).setUsage(THREE.DynamicDrawUsage)
    this.normal = new THREE.BufferAttribute(new Float32Array(count), 3).setUsage(THREE.DynamicDrawUsage)
    const g = new THREE.BufferGeometry().setAttribute('position', this.pos).setAttribute('normal', this.normal)
    const index = []
    for (let i = 0; i < this.lines.length; i++) for (let j = 0; j < SEG; j++) {
      const base = (i * (SEG + 1) + j) * SIDES
      for (let k = 0; k < SIDES; k++) {
        const a = base + k, b = base + (k + 1) % SIDES
        index.push(a, b, b + SIDES, b + SIDES, a + SIDES, a)
      }
    }
    g.setIndex(index)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.21, -174), 33)
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc49a64, roughness: .91 }))
    mesh.renderOrder = 1
    mesh.receiveShadow = true
    s.scene.add(mesh)
  }

  draw(eye: THREE.Vector3): void {
    if (eye.z > -73) return
    let index = 0
    const { along, side, from } = this
    for (const { boat, cleat, post } of this.lines) {
      if (boat.state !== 'home') {
        for (let i = 0; i < (SEG + 1) * SIDES; i++) this.pos.setXYZ(index++, post.x, post.y, post.z)
        continue
      }
      from.copy(cleat).applyQuaternion(boat.body.rotation()).add(boat.body.translation())
      along.copy(post).sub(from)
      side.crossVectors(this.up, along).normalize()
      for (let j = 0; j <= SEG; j++) {
        const k = j / SEG
        for (let a = 0; a < SIDES; a++) {
          const t = a * Math.PI * 2 / SIDES, cos = Math.cos(t), y = Math.sin(t)
          const x = side.x * cos, z = side.z * cos
          this.normal.setXYZ(index, x, y, z)
          this.pos.setXYZ(index++, from.x + along.x * k + x * .018,
            from.y + along.y * k + y * .018 - .378 * k * (1 - k), from.z + along.z * k + z * .018)
        }
      }
    }
    this.normal.needsUpdate = this.pos.needsUpdate = true
  }
}
