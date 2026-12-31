import * as THREE from 'three'
import type { Ragdoll } from '../actor/ragdoll.ts'
import type { Walker } from '../game/walker.ts'
import { FEET as WAIST } from '../life/actor.ts'
import { groundAt } from '../life/pavement.ts'
import { RAPIER, type Physics, FEET } from '../physics/physics.ts'
import { grade } from '../world/city/avenues.ts'
import { highlands, terrain } from '../world/city/terrain.ts'
import { STUNT } from '../world/layout.ts'
import type { Town } from '../world/town.ts'

const m = new THREE.Matrix4(), tilt = new THREE.Euler(-Math.PI / 2, 0, 0, 'YXZ'), scale = new THREE.Vector3()
const q = new THREE.Quaternion(), spot = new THREE.Vector3(), point = new THREE.Vector3()

/** Soft occlusion underneath people and vehicles, even in the shade of a building. */
export class Contact {
  readonly patches = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    uniforms: { ramp: { value: new THREE.Vector4(STUNT.x, STUNT.lip, STUNT.half, STUNT.run) } },
    // A plane's unused third column carries opacity. Values above one
    // project a second patch onto the ramp, clipped at the four edges.
    vertexShader: /* glsl */ `uniform vec4 ramp; varying vec3 v; varying vec2 tile;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.);
        v = vec3(uv - .5, instanceMatrix[2].y);
        tile = vec2(0.);
        if (v.z > 1.5) {
          v.z -= 2.;
          tile = (p.xz - ramp.xy) * vec2(1. / ramp.z, 2. / ramp.w) - vec2(0., 1.);
          p.y = .041 + ${(STUNT.height / 2).toFixed(5)} * (1. - tile.y);
        }
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `varying vec3 v; varying vec2 tile;
      void main() {
        if (max(abs(tile.x), abs(tile.y)) > 1.) discard;
        gl_FragColor = vec4(.022, .016, .045, v.z * .52 * (1. - smoothstep(.02, .5, length(v.xy))));
      }`,
  }), 352)
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })

  constructor(scene: THREE.Scene) {
    this.patches.material.allowOverride = false
    this.patches.count = 0
    this.patches.frustumCulled = false
    this.patches.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(this.patches)
  }

  private put(p: THREE.Vector3, floor: number, yaw: number, w: number, l: number, opacity = 1): void {
    const mesh = this.patches
    if (mesh.count >= mesh.instanceMatrix.count) return
    tilt.y = yaw
    m.compose(spot.set(p.x, floor + .026, p.z), q.setFromEuler(tilt), scale.set(w, l, opacity))
    // Project both footprint axes along the world-space slope, regardless
    // of steering. Leave the spare opacity column intact.
    const hill = highlands(p.x, p.z) && Math.abs(terrain(p.x, p.z) - floor) < .28
    const dx = hill ? terrain(p.x + .5, p.z) - terrain(p.x - .5, p.z) : grade(p.x, p.z, floor)
    const dz = hill ? terrain(p.x, p.z + .5) - terrain(p.x, p.z - .5) : 0
    m.elements[1] += dx * m.elements[0] + dz * m.elements[2]
    m.elements[5] += dx * m.elements[4] + dz * m.elements[6]
    mesh.setMatrixAt(mesh.count++, m)
  }

  /** Add a patch to the current batch on a moving surface, with the
   * gradient parallel to the surface instead of the ground below. */
  onDeck(at: THREE.Vector3, pitch: number, width: number, depth: number, alpha: number): void {
    const mesh = this.patches
    if (mesh.count >= mesh.instanceMatrix.count) return
    q.setFromEuler(tilt.set(-Math.PI / 2 + pitch, 0, 0))
    mesh.setMatrixAt(mesh.count++, m.compose(at, q, scale.set(width, depth, alpha)))
    tilt.x = -Math.PI / 2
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
      const floor = groundAt(p.x, p.z, p.y)
      // A few members of the cast work on roofs or ride the airship.
      if (Math.abs(p.y - WAIST - floor) < 0.38) this.put(p, floor, actor.yaw, 1.08, 1.17)
    }
    for (const t of town.furniture) {
      const p = t.home.p, size = t.spec.footprint
      if (!size || t.state === 'gone') continue
      if ('patches' in size) {
        const o = t.spec.object
        if (!o) continue
        const range = 1 - THREE.MathUtils.smoothstep(o.position.distanceToSquared(eye), 26 ** 2, 35 ** 2)
        if (!range) continue
        for (const patch of size.patches) {
          point.fromArray(patch.at).applyQuaternion(o.quaternion).add(o.position)
          const y = groundAt(point.x, point.z, point.y)
          const rise = Math.max(0, point.y - y - patch.rest)
          const soft = THREE.MathUtils.smoothstep(rise, 0, Math.max(.62, patch.diameter))
          if (soft >= 1 || point.y < y - .15) continue
          const width = patch.diameter * (1 + soft * .46)
          this.put(point, y, 0, width, width, (patch.strength ?? 1) * range * (1 - soft))
        }
      } else if (t.state === 'home' && p.distanceToSquared(eye) < 33 ** 2) {
        this.put(p, groundAt(p.x, p.z, p.y), t.spec.ry ?? 0, size[0], size[1])
      }
    }
    for (const car of town.vehicles) {
      const o = car.spec.object
      if (!o || car.state === 'gone') continue
      const d = o.position.distanceToSquared(eye)
      if (d > 46 ** 2) continue
      const p = o.position, floor = groundAt(p.x, p.z, p.y)
      const rise = p.y - floor
      if (rise > 5.6) continue
      const yaw = tilt.setFromQuaternion(o.quaternion, 'YXZ').y
      tilt.set(-Math.PI / 2, 0, 0, 'YXZ')
      const axles = car.spec.axles
      const length = axles?.truck ? 6.3 : 5.7
      const shade = 1 - THREE.MathUtils.smoothstep(rise, 1, 5.6)
      this.put(p, floor, yaw, 3.5, length, shade)
      const over = Math.abs(p.x - STUNT.x) < STUNT.half + 3 && p.z > STUNT.lip - 3 && p.z < STUNT.lip + STUNT.run + 3
      if (over) this.put(p, floor, yaw, 3.5, length, 3)
      if (d < 22 ** 2 && axles) for (let i = 0; i < axles.tyres.length; i++) {
        const full = axles.tyres[i]!.visible
        const wheel = full ? axles.tyres[i]! : axles.hubs[i]!
        const radius = full ? axles.radius : axles.truck ? .173 : .146
        point.copy(wheel.position).applyQuaternion(o.quaternion).add(p)
        const road = groundAt(point.x, point.z, point.y)
        const deck = STUNT.height * (1 - (point.z - STUNT.lip) / STUNT.run)
        const gap = point.y - radius
        const ramp = over && Math.abs(gap - deck) < .14
        const angle = yaw + wheel.rotation.y
        if (ramp) this.put(point, road, angle, .7, 1.03, 3)
        if (Math.abs(gap - road) < .14) this.put(point, road, angle, .7, 1.03)
        // Darkest at the tread even on a pale, overcast road. Ease out
        // as the suspension unloads, and leave a narrow mark under a hub.
        const k = 1 - THREE.MathUtils.smoothstep(Math.abs(gap - (ramp ? deck : road)), .034, .121)
        if (k > 0) this.put(point, road, angle, full ? .55 : .26, full ? .62 : .36, (ramp ? 2 : 0) + 1.32 * k)
      }
    }
    this.patches.instanceMatrix.needsUpdate = true
    return floor
  }
}
