import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { solid } from '../gfx/batch.ts'
import { LOOK, looks, tints } from '../gfx/surface.ts'

// A knot, a narrow neck and a tapered blade. The same ring of vertices
// joins each pair of segments, even with the wearer upside down.
const WIDTH = [.018, .034, .021, .024, .028, .033, .038, .043, .048, .054, .003]
const DEPTH = [.012, .026, .014, .012, .012, .012, .012, .012, .012, .012, .003]
const SIDES = 8, LENGTH = .044
const RING = Array.from({ length: SIDES }, (_, j) => {
  const a = j * 2 * Math.PI / SIDES
  return { x: -Math.cos(a), z: Math.sin(a) }
})
// Depth of the shirt from the knot down to the belt.
const FRONT = [.143, .174, .19, .2, .208, .217, .222, .227, .231, .234, .236]
const dir = new THREE.Vector3(), x = new THREE.Vector3(), z = new THREE.Vector3(), temp = new THREE.Vector3()
const gravity = new THREE.Vector3(), speed = new THREE.Vector3(), turn = new THREE.Quaternion()

export class Tie {
  readonly mesh: THREE.Mesh
  private readonly path = WIDTH.map(() => new THREE.Vector3())
  private readonly last = new THREE.Vector3()
  private readonly velocity = new THREE.Vector3()
  private readonly angle = new THREE.Vector2()
  private readonly rate = new THREE.Vector2()
  private readonly tip = new THREE.Vector2()
  private readonly flutter = new THREE.Vector2()
  private readonly pos: THREE.BufferAttribute
  private placed = false

  constructor(colour: number) {
    const n = SIDES * WIDTH.length, geometry = new THREE.BufferGeometry()
    const tint = new Float32Array(n * 3), look = new Float32Array(n * 4), index: number[] = []
    const silk = new THREE.Color(colour)
    for (let v = 0; v < n; v++) {
      const i = Math.floor(v / SIDES), next = i * SIDES + (v + 1) % SIDES
      const k = i === 2 || i === 8 ? .64 : i === 1 ? 1.2 : 1
      tint.set([silk.r * k, silk.g * k, silk.b * k], v * 3)
      look.set(LOOK.paint, v * 4)
      if (i) index.push(v - SIDES, v, next, v - SIDES, next, next - SIDES)
    }
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', this.pos).setIndex(index)
    geometry.setAttribute('color', tints(tint)).setAttribute('aLook', looks(look))
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    this.mesh = solid(geometry)
    this.mesh.frustumCulled = false
  }

  update(centre: THREE.Vector3, rotation: THREE.Quaternion, dt: number, pad: number): void {
    const knot = this.path[0]!.set(0, .213, FRONT[0]! + pad)
    temp.copy(knot).applyQuaternion(rotation).add(centre)
    this.mesh.position.copy(centre)
    this.mesh.quaternion.copy(rotation)
    const shift = temp.distanceToSquared(this.last)
    if (!this.placed || shift > 1 || !dt && shift > 1e-7) {
      this.angle.set(0, 0)
      this.rate.set(0, 0)
      this.tip.set(0, 0)
      this.flutter.set(0, 0)
      this.velocity.setScalar(0)
      this.placed = true
    } else if (dt > 0) {
      // In the frame of the knot, steady travel produces no acceleration.
      // A quick stop brings the tip out in front of the wearer.
      speed.subVectors(temp, this.last).divideScalar(dt)
      gravity.subVectors(this.velocity, speed).multiplyScalar(.29 / dt).clampLength(0, 21)
      this.velocity.copy(speed)
      gravity.y -= 9.81
      gravity.applyQuaternion(turn.copy(rotation).invert())
      this.swing(Math.min(.1, dt), clamp(gravity.x / 12, -1, 1), clamp((gravity.z + Math.max(0, gravity.y)) / 11, 0, 1.32))
    }
    this.last.copy(temp)
    for (let i = 1; i < this.path.length; i++) {
      const t = (i - 1) / (this.path.length - 2)
      const lift = Math.max(Math.asin((FRONT[i]! - FRONT[i - 1]!) / LENGTH), Math.min(1.44, this.angle.y + t * (this.tip.y - this.angle.y)))
      const sway = Math.min(1, t * 3) * (this.angle.x + t * (this.tip.x - this.angle.x))
      dir.set(Math.sin(sway) * Math.cos(lift), -Math.cos(sway) * Math.cos(lift), Math.sin(lift))
      this.path[i]!.copy(this.path[i - 1]!).addScaledVector(dir, LENGTH)
    }
    this.draw()
  }

  /** The broad end follows the neck with a slight delay. Short substeps
   * keep the same stiffness when one display draws twice as many frames. */
  private swing(dt: number, side: number, lift: number): void {
    const count = Math.ceil(dt * 120), h = dt / count
    for (let n = 0; n < count; n++) {
      this.rate.x += ((side - this.angle.x) * 125 - 14 * this.rate.x) * h
      this.rate.y += ((lift - this.angle.y) * 125 - 14 * this.rate.y) * h
      this.angle.addScaledVector(this.rate, h)
      this.flutter.x += ((this.angle.x - this.tip.x) * 148 - 12 * this.flutter.x) * h
      this.flutter.y += ((this.angle.y - this.tip.y) * 148 - 12 * this.flutter.y) * h
      this.tip.addScaledVector(this.flutter, h)
    }
  }

  private draw(): void {
    for (let i = 0; i < this.path.length; i++) {
      const p = this.path[i]!
      dir.subVectors(this.path[i + 1] ?? p, this.path[i - 1] ?? p).normalize()
      x.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize()
      z.crossVectors(dir, x)
      for (const [j, point] of RING.entries()) {
        temp.copy(p).addScaledVector(x, WIDTH[i]! * point.x).addScaledVector(z, DEPTH[i]! * point.z)
        this.pos.setXYZ(i * SIDES + j, temp.x, temp.y, temp.z)
      }
    }
    this.pos.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }
}
