import * as THREE from 'three'
import type { Ragdoll } from '../actor/ragdoll.ts'
import type { Walker } from '../game/walker.ts'
import { FEET as WAIST } from '../life/actor.ts'
import { groundAt } from '../life/pavement.ts'
import { RAPIER, type Physics, FEET } from '../physics/physics.ts'
import type { Town } from '../world/town.ts'

const m = new THREE.Matrix4(), tilt = new THREE.Euler(-Math.PI / 2, 0, 0, 'YXZ'), scale = new THREE.Vector3()
const q = new THREE.Quaternion(), spot = new THREE.Vector3(), point = new THREE.Vector3()

/** Soft occlusion underneath people and vehicles, even in the shade of a building. */
export class Contact {
  private readonly patches = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 v; void main() { v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; void main() { gl_FragColor = vec4(.022, .016, .045, .52 * (1. - smoothstep(.02, .5, length(v)))); }',
  }), 300)
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })

  constructor(scene: THREE.Scene) {
    this.patches.count = 0
    this.patches.frustumCulled = false
    this.patches.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(this.patches)
  }

  private put(p: THREE.Vector3, floor: number, yaw: number, w: number, l: number): void {
    const mesh = this.patches
    if (mesh.count >= mesh.instanceMatrix.count) return
    tilt.y = yaw
    mesh.setMatrixAt(mesh.count++, m.compose(spot.set(p.x, floor + 0.026, p.z), q.setFromEuler(tilt), scale.set(w, l, 1)))
  }

  /** Return the same support plane for the shoes and the case. */
  draw(physics: Physics, town: Town, w: Walker, r: Ragdoll, riding: boolean, eye: THREE.Vector3): number {
    this.patches.count = 0
    let floor = -Infinity
    if (!riding && (w.on || !r.held)) {
      const centre = w.on ? w.pos : point.copy(r.limbs.pelvis.body.translation() as THREE.Vector3)
      this.ray.origin = centre
      const hit = physics.world.castRay(this.ray, 4, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.ONLY_FIXED, FEET)
      if (hit) {
        floor = centre.y - hit.timeOfImpact
        if (w.on || hit.timeOfImpact < 1) this.put(centre, floor, w.yaw, 1.04, 0.87)
        if (!w.on || w.grounded) for (const limb of [r.limbs.chest, r.limbs.head]) {
          point.copy(limb.body.translation() as THREE.Vector3)
          const k = THREE.MathUtils.clamp(1 - (point.y - floor - 0.25) * 2, 0, 1)
          if (k > 0) this.put(point, floor, w.yaw, 0.88 * k, 0.88 * k)
        }
        if (!w.on || w.grounded) for (const limb of [r.limbs.shinL, r.limbs.shinR]) {
          point.set(0, -0.2, 0).applyQuaternion(limb.body.rotation() as THREE.Quaternion).add(limb.body.translation() as THREE.Vector3)
          const k = THREE.MathUtils.clamp(1 - (point.y - floor - 0.08) * 5, 0, 1)
          if (k > 0) this.put(point, floor, w.yaw, 0.41 * k, 0.68 * k)
        }
      }
    }
    for (const actor of town.pedestrians) {
      const p = actor.at
      if (!actor.up || p.distanceToSquared(eye) >= 35 ** 2) continue
      const floor = groundAt(p.x, p.z)
      // A few members of the cast work on roofs or ride the airship.
      if (Math.abs(p.y - WAIST - floor) < 0.38) this.put(p, floor, actor.yaw, 1.08, 1.17)
    }
    for (const t of town.furniture) {
      const p = t.home.p, size = t.spec.footprint
      if (!size || t.state !== 'home' || p.distanceToSquared(eye) >= 33 ** 2) continue
      this.put(p, groundAt(p.x, p.z), t.spec.ry ?? 0, size[0], size[1])
    }
    for (const car of town.vehicles) {
      const o = car.spec.object
      if (!o || car.state === 'gone') continue
      const d = o.position.distanceToSquared(eye)
      if (d > 46 ** 2) continue
      const p = o.position, floor = groundAt(p.x, p.z)
      if (p.y - floor > 1.6) continue
      const yaw = tilt.setFromQuaternion(o.quaternion, 'YXZ').y
      tilt.set(-Math.PI / 2, 0, 0, 'YXZ')
      const axles = car.spec.axles
      this.put(p, floor, yaw, 3.5, axles?.truck ? 6.3 : 5.7)
      if (d < 22 ** 2 && axles) for (const wheel of axles.tyres) {
        point.copy(wheel.position).applyQuaternion(o.quaternion).add(p)
        const road = groundAt(point.x, point.z)
        if (Math.abs(point.y - road - axles.radius) < 0.14) this.put(point, road, yaw + wheel.rotation.y, 0.7, 1.03)
      }
    }
    this.patches.instanceMatrix.needsUpdate = true
    return floor
  }
}
