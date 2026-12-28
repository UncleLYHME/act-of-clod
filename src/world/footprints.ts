import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import type { Ragdoll } from '../actor/ragdoll.ts'
import { TREAD } from '../audio/tread.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import { onRoad } from '../life/pavement.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Site } from './context.ts'
import { BASIN_Z, RIM, WATER } from './basin.ts'
import { shallows, TIDE } from './harbour/chart.ts'

const SIZE = 64, LIFE = 11
const matrix = new THREE.Matrix4(), heel = new THREE.Vector3()

/** The shoe points down +Z. Its heel ends 11 cm behind the ankle,
 * and the toe comes 21 cm ahead. Mirror the arch on the other foot. */
function soles() {
  const clock = { value: 0 }
  const material = new THREE.ShaderMaterial({
    uniforms: { clock, grain: surfaceUniforms.uGrain, uLit: surfaceUniforms.uLit },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      uniform float clock;
      varying vec2 shoe;
      varying vec3 spot;
      varying float ink, snow;
      void main() {
        // The plane never uses its Z column. Pack the strike time,
        // signed strength and type of surface alongside the pose.
        vec3 data = instanceMatrix[2].xyz;
        spot = (instanceMatrix * vec4(position, 1.)).xyz;
        shoe = position.xy * vec2(sign(data.y), 1.);
        snow = data.z;
        float age = (clock - data.x) / mix(6.7, 11., snow);
        ink = abs(data.y) * (1. - smoothstep(.18, 1., age));
        ink *= 1. - smoothstep(13., 27., distance(cameraPosition, spot));
        gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 shoe;
      varying vec3 spot;
      varying float ink, snow;
      uniform sampler2D grain;
      uniform float uLit;
      void main() {
        vec2 q = shoe;
        float grit = texture2D(grain, spot.xz * 1.48).g;
        float heel = length((q - vec2(-.002,-.107)) * vec2(1.,1.097)) - .056;
        float toe = length((q - vec2(.004,.050)) * vec2(1.,.708)) - .077;
        float arch = length(q - vec2(.109,-.051)) - .080;
        float d = min(heel, max(toe,-arch)) + (grit - .5) * .019;
        float w = max(.002, fwidth(d) * .65);
        float full = 1. - smoothstep(-w,w,d);
        float seam = smoothstep(.001,.007 + w,abs(d + .006));
        float ridges = cos(255. * (q.y + abs(q.x) * .23));
        float tread = 1. - .36 * smoothstep(.38,.87,ridges) * (1. - smoothstep(.003,.013,w));
        float weight = full * (.43 + .57 * seam) * tread * (.67 + .48 * grit);
        float glance = 1. - clamp(normalize(cameraPosition - spot).y, 0., 1.);
        vec3 colour = mix(vec3(.021,.028,.048) + vec3(.111,.17,.21) * pow(glance,3.), vec3(.084,.109,.18), snow);
        float edge = snow * .29 * (1. - smoothstep(.002,.012 + w,abs(d - .005)));
        float light = mix(1., .249, smoothstep(1.35, 2.5, uLit));
        gl_FragColor = vec4(light * mix(colour, vec3(.94,.97,1.), edge * 3.), ink * (weight + edge));
      }`,
  })
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(.206, .375), material, SIZE)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  return { mesh, clock }
}

/** A heel press transfers a little less water each time. Impressions
 * in snow linger while the loose surface settles. The simulation can
 * slow down or stop without the prints racing ahead. */
export class Footprints {
  private readonly site: Pick<Site, 'scene' | 'physics'>
  private readonly down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
  private readonly trail = soles()
  private readonly wet = [0, 0]
  private readonly support = new Map<number, Collider>()
  private next = 0
  private last = 0

  constructor(site: Pick<Site, 'scene' | 'physics'>) {
    this.site = site
    this.reset()
    site.scene.add(this.trail.mesh)
  }

  reset() {
    this.wet.fill(0)
    this.support.clear()
    this.next = this.last = this.trail.clock.value = 0
    this.trail.mesh.count = 0
    this.trail.mesh.visible = false
  }

  age(dt: number) {
    const { mesh, clock } = this.trail
    clock.value += dt
    for (let i = 0; i < 2; i++) this.wet[i] = Math.max(0, this.wet[i]! - dt * .1)
    if (mesh.visible && clock.value - this.last > LIFE) {
      this.next = mesh.count = 0
      mesh.visible = false
      this.support.clear()
    }
    // The fixed colliders of a shop go away one bay at a time.
    for (const [i, floor] of this.support) {
      if (floor.isValid() && floor.isEnabled() && floor.parent()?.isEnabled()) continue
      mesh.instanceMatrix.setComponent(i, 9, 0)
      mesh.instanceMatrix.needsUpdate = true
      this.support.delete(i)
    }
  }

  /** Standing water wets a stationary foot too. The next step can
   * be a jump straight onto dry land, without a walking sound first. */
  immerse(rag: Ragdoll, line: number) {
    for (const leg of ['shinL', 'shinR'] as const) {
      const body = rag.limbs[leg].body
      heel.set(0, -.2, 0).applyQuaternion(body.rotation() as THREE.Quaternion).add(body.translation() as THREE.Vector3)
      if (heel.y - .067 <= line) this.wet[leg === 'shinL' ? 0 : 1] = 1
    }
  }

  strike(p: THREE.Vector3, yaw: number, ground: number, left?: boolean) {
    // Landing after a jump puts both feet down together.
    if (left === undefined) {
      this.one(p, yaw, ground, true, .124)
      this.one(p, yaw, ground, false, -.124)
    } else this.one(p, yaw, ground, left, 0)
  }

  private floor(x: number, y: number, z: number) {
    const { physics } = this.site
    this.down.origin.x = x
    this.down.origin.y = y + .256
    this.down.origin.z = z
    const hit = physics.world.castRayAndGetNormal(this.down, .567, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET)
    if (!hit || hit.normal.y < .906) return
    const owner = physics.ownerOf(hit.collider)
    if (owner?.kind !== 'thing' || owner.thing.spec.nature !== 'fixed') return
    const n = hit.normal
    return { y: this.down.origin.y - hit.timeOfImpact, dx: -n.x / n.y, dz: -n.z / n.y, floor: hit.collider }
  }

  private one(p: THREE.Vector3, yaw: number, ground: number, left: boolean, offset: number) {
    const i = left ? 0 : 1
    if (ground === TREAD.pool || ground === TREAD.wet) this.wet[i] = 1
    const snow = ground === TREAD.snow
    const ink = snow ? .428 : ground === TREAD.wet ? .349 : this.wet[i]! * .574
    if (ground === TREAD.pool || ink < .051) return
    if (!snow && ground !== TREAD.wet) this.wet[i] = this.wet[i]! * .622
    if (ground === TREAD.stairs || ground === TREAD.indoor) return
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const x = p.x + s * .05 + offset * c, z = p.z + c * .05 - offset * s
    const centre = this.floor(x, p.y, z)
    if (!centre || (centre.y < TIDE && shallows(x, z))) return
    const { y: h, dx, dz } = centre
    const r2 = x * x + (z - BASIN_Z) ** 2
    if (h < WATER && r2 < RIM ** 2) return
    // Don't bridge a kerb or leave a mark behind on a moving deck.
    const along = dx * s + dz * c, across = -dx * c + dz * s
    for (const sign of [-1, 1]) {
      const end = sign * .142, side = sign * .069
      const toe = this.floor(x + end * s, p.y, z + end * c)
      const edge = this.floor(x - side * c, p.y, z + side * s)
      if (!toe || Math.abs(toe.y - h - end * along) > .008 ||
          !edge || Math.abs(edge.y - h - side * across) > .008) return
    }
    // Crossing paint, plaza cobbles and paving sit on the physical slab.
    const y = Math.max(h + (dx || dz ? .006 : .022), onRoad(x, z) ? .044 : .025, r2 < 121 ? .194 : 0)
    const { clock, mesh } = this.trail
    matrix.set(-c, s, clock.value, x, across, along, left ? ink : -ink, y, s, c, +snow, z, 0, 0, 0, 1)
    const index = this.next++ % SIZE
    mesh.setMatrixAt(index, matrix)
    this.support.set(index, centre.floor)
    mesh.count = Math.min(this.next, SIZE)
    mesh.visible = mesh.instanceMatrix.needsUpdate = true
    this.last = clock.value
  }
}
