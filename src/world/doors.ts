import * as THREE from 'three'
import { glass, pane } from '../gfx/surface.ts'
import type { Particles } from '../gfx/particles.ts'
import type { Sound } from '../audio/sound.ts'
import type { Thing } from '../physics/thing.ts'
import { light } from './joinery.ts'

const up = new THREE.Vector3(0, 1, 0)
const panel = new THREE.Matrix4(), point = new THREE.Vector3(), rotation = new THREE.Quaternion()

/** Swing away from the visitor where the hall allows. Open leaves remain solid and breakable. */
export class Doors {
  private readonly moving = new Map<Thing, { side: number; width: number; elapsed: number; fold: boolean }>()
  private readonly opened = new Set<Thing>()
  private readonly leaves: Thing[] = []
  private glass?: THREE.InstancedMesh
  private dirty = true

  /** The threshold stays put when its door swings away. */
  entranceAt(at: THREE.Vector3): Thing | undefined {
    return this.leaves.find(t => t.home.p.distanceToSquared(at) < 3 ** 2)
  }

  /** One transparent draw for both sides of every exterior door. */
  glaze(scene: THREE.Scene, leaves: Thing[]): void {
    this.leaves.push(...leaves)
    const material = glass(0.34)
    material.side = THREE.DoubleSide
    material.forceSinglePass = true
    const mesh = this.glass = new THREE.InstancedMesh(pane(new THREE.PlaneGeometry(1, 1)), material, leaves.length)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(mesh)
    this.draw()
  }

  draw(): void {
    const mesh = this.glass
    if (!mesh) return
    if (!this.dirty && !this.leaves.some(t => t.state !== 'home')) return
    this.dirty = false
    mesh.count = 0
    for (const t of this.leaves) {
      const shape = t.spec.shapes[0]
      if (t.state === 'gone' || shape?.kind !== 'box') continue
      const w = shape.half[0] * 2, h = shape.half[1] * 2
      rotation.copy(t.body.rotation() as THREE.Quaternion)
      point.set(0, h * light.y, 0).applyQuaternion(rotation).add(t.body.translation() as THREE.Vector3)
      panel.makeRotationFromQuaternion(rotation).setPosition(point).scale(point.set(w * light.w, h * light.h, 1))
      mesh.setMatrixAt(mesh.count++, panel)
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  open(t: Thing, visitor: THREE.Vector3): boolean {
    const shape = t.spec.shapes[0]
    if (t.state !== 'home' || t.spec.tally?.what !== 'doors' || shape?.kind !== 'box' || this.opened.has(t)) return false
    const side = !t.spec.inward && visitor.clone().sub(t.home.p).applyQuaternion(t.home.q.clone().invert()).z >= 0 ? 1 : -1
    const fold = side > 0 && !this.leaves.includes(t)
    this.moving.set(t, { side, width: shape.half[0], elapsed: 0, fold })
    this.opened.add(t)
    t.stirred = true
    return true
  }

  /** A shoulder charge splits the leaf. A whole fallen panel would wedge
   * sideways between the runner and the next doorway in a narrow passage. */
  splinter(t: Thing, velocity: THREE.Vector3, particles: Particles, sound: Sound): void {
    const at = t.body.translation(), push = { x: velocity.x * 0.6, y: 1.3, z: velocity.z * 0.6 }
    const glazed = this.leaves.includes(t)
    particles.burst('crumb', at, { n: 12, speed: 4, size: 0.18, life: 1.15, spread: 0.56,
      color: t.spec.debris?.color ?? [0xa35c38], push })
    if (glazed) particles.burst('shard', { x: at.x, y: at.y + 0.41, z: at.z },
      { n: 16, speed: 3.5, size: 0.073, life: 1.05, spread: 0.34, color: [0xe0fbff, 0x86cfd8], push })
    sound.play(glazed ? 'glass' : 'snap', { at, k: 0.68 })
    this.moving.delete(t)
    this.dirty = true
    t.remove()
  }

  step(h: number): void {
    for (const [t, swing] of this.moving) {
      if (t.state !== 'home') { this.moving.delete(t); continue }
      // Into a corridor, let the hinge carry the panel right back against
      // the wall. A right angle here would cut the hallway in two.
      const { fold, side, width } = swing
      const k = Math.min(1, (swing.elapsed += h) / (fold ? 0.45 : 0.26))
      const a = side * Math.PI * (fold ? 0.985 : 0.5) * (1 - (1 - k) ** 3)
      const offset = fold ? 0.12 : 0, c = Math.cos(a) - 1, s = Math.sin(a)
      point.set(c * width + s * offset, 0, -s * width + c * offset).applyQuaternion(t.home.q).add(t.home.p)
      t.body.setTranslation(point, false)
      t.body.setRotation(rotation.setFromAxisAngle(up, a).multiply(t.home.q), false)
      this.dirty = true
      t.sync()
      if (k === 1) this.moving.delete(t)
    }
  }

  reset(): void {
    this.moving.clear()
    this.opened.clear()
    this.dirty = true
  }
}
