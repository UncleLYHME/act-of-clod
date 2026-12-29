import * as THREE from 'three'
import { surfaceUniforms, variant } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Yards } from './streets/yards.ts'
import type { Site } from './context.ts'
import { verges, type Tuft } from './verge.ts'
import { turf, type Stripes } from './turf.ts'
import { bunch } from './wildflowers.ts'

interface Growth extends Tuft {
  dx: number
  dz: number
  when: number
  blade: number
  blossom: number
  cut: boolean
}
interface Plot {
  x: number
  z: number
  plants: Growth[]
}

const TILE = 10, PAD = 2
const centre = new THREE.Vector3(), front = new THREE.Vector3()

/** A stem folds in the direction of first contact. Hitting its far
 * side on the way out can't flip a flattened flower through a boot. */
function bend(t: Growth, x: number, z: number, radius: number, time: number, dt: number): boolean {
  const dist = Math.hypot(x, z)
  if (dist >= radius) return false
  const pressure = 1 - THREE.MathUtils.smoothstep(dist, radius * .55, radius)
  const held = Math.hypot(t.dx, t.dz)
  const bent = held * (1 - THREE.MathUtils.smoothstep(time - t.when, .04, 1.26))
  if (bent > pressure + 1e-6) return false
  const force = Math.min(pressure, bent + dt * 19)
  if (bent > .001) {
    t.dx *= force / held
    t.dz *= force / held
  } else {
    t.dx = force * (dist > .001 ? x / dist : Math.cos(t.spin))
    t.dz = force * (dist > .001 ? z / dist : Math.sin(t.spin))
  }
  t.when = time
  return true
}

function blades(breeze: THREE.Vector3) {
  const material = variant(), standard = material.onBeforeCompile
  material.side = THREE.DoubleSide
  // Leave the ink pass the smooth ground, not a black contour round
  // every individual stem. Opaque people and props already have depth.
  material.transparent = material.forceSinglePass = true
  material.depthWrite = false
  material.customProgramCacheKey = () => 'clod-meadow'
  material.onBeforeCompile = (shader, renderer) => {
    standard.call(material, shader, renderer)
    shader.uniforms.breeze = { value: breeze }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute vec4 stalk, bruise;
        uniform vec3 breeze;
        uniform float uSnow, uWet;
      `)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        #include <beginnormal_vertex>
        vec2 heading = vec2(cos(stalk.w), sin(stalk.w));
        mat2 turn = mat2(heading, vec2(-heading.y, heading.x));
        objectNormal.xz = turn * objectNormal.xz;
      `)
      .replace('#include <project_vertex>', /* glsl */ `
        vec3 anchor = vec3(stalk.x, -.024, stalk.y);
        float far = distance(anchor, cameraPosition);
        float height = 1. - smoothstep(breeze.z * .53, breeze.z, far);
        float phase = dot(stalk.xy, vec2(-.78,.43)) + breeze.x * 2.35;
        float gust = (.54 + .31 * sin(phase) + .15 * sin(phase * .62 + stalk.w)) * breeze.y;
        vec2 wind = vec2(-gust, .37 * gust * cos(phase * 1.34));
        vec2 down = bruise.yz * (1. - smoothstep(.04, 1.26, breeze.x - bruise.w));
        float rest = 1. - min(.92, length(down) * .94);
        transformed.xz = turn * position.xz * (.65 + .35 * stalk.z);
        transformed.y *= stalk.z * height * (1. - .51 * uSnow);
        transformed.xz += (wind * min(1., position.y * 2.7) * rest + down) * transformed.y;
        transformed.y *= rest;
        vColor.a *= smoothstep(-.005, .064, transformed.y);
        transformed += anchor;
        vLP = transformed;
        if (bruise.x > 0.) {
          vec3 straw = vec3(.057, .045, .009) + vec3(.568,.385,.096) * min(1., position.y * 2.9);
          vColor.rgb = mix(vColor.rgb, straw, bruise.x);
        }
        vec3 winter = mix(vec3(.081,.066,.043), vec3(.78,.82,.9), smoothstep(.09,.32,position.y));
        vColor.rgb = mix(vColor.rgb * (1. - .22 * uWet), winter, uSnow);
        vLook.x -= .33 * uWet;
        #include <project_vertex>
      `)
    // The shading follows the curve of the whole tuft. Both sides
    // of a translucent blade catch the light from above.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nif (!gl_FrontFacing) normal = -normal;')
  }
  return material
}

/** One draw for all plants of a kind. Only refill the visible set once
 * the camera leaves its spare border, well beyond the last bent tip. */
class Bed {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry>
  readonly active: Growth[] = []
  private readonly stalk: THREE.InstancedBufferAttribute
  private readonly bruise: THREE.InstancedBufferAttribute
  private readonly kind: number

  constructor(kind: number, n: number, material: THREE.Material) {
    const g = bunch(kind)
    this.kind = kind
    const slots = () => new THREE.InstancedBufferAttribute(new Float32Array(4 * n), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('stalk', this.stalk = slots())
    g.setAttribute('bruise', this.bruise = slots())
    this.mesh = new THREE.Mesh(g, material)
    this.mesh.receiveShadow = true
    this.mesh.renderOrder = kind ? -1 : -2
    this.mesh.visible = this.mesh.frustumCulled = false
    this.mesh.raycast = () => {}
  }

  plant(t: Growth): number {
    const at = this.active.length
    this.active.push(t)
    this.stalk.setXYZW(at, t.x, t.z, t.cut ? Math.min(.227, t.size) : t.size, t.spin)
    this.press(at, t)
    return at
  }

  press(at: number, t: Growth) {
    this.bruise.setXYZW(at, this.kind ? 0 : t.gold, t.dx, t.dz, t.when)
  }

  show(refill: boolean, pressed: boolean) {
    const n = this.mesh.geometry.instanceCount = this.active.length
    this.mesh.visible = n > 0
    if (!n) return
    if (refill) this.upload(this.stalk, n)
    if (refill || pressed) this.upload(this.bruise, n)
  }

  private upload(buffer: THREE.InstancedBufferAttribute, n: number) {
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0, 4 * n)
    buffer.needsUpdate = true
  }
}

/** Mown borders stay short. Taller grass and flowers lean in rolling
 * gusts, lie flat underfoot and recover in a little over a second. */
export class Meadow {
  private readonly beds: Bed[]
  private readonly plots: Plot[]
  private readonly stripes: Stripes
  private readonly cached = new THREE.Vector3(Infinity, 0, 0)
  private readonly breeze = new THREE.Vector3()
  range = 46
  clippings = 0

  constructor(scene: THREE.Scene, roots: readonly THREE.Vector3[], yards?: Yards) {
    const all = new Map<string, Plot>(), totals = [0, 0, 0, 0]
    const lawn = verges(roots)
    const plants = yards ? lawn.filter(t => !yards.paved(t.x, t.z)).concat(yards.crop) : lawn
    this.stripes = turf(scene, plants)
    for (const t of plants) {
      const x = TILE * Math.round(t.x / TILE), z = TILE * Math.round(t.z / TILE), key = x + ',' + z
      let plot = all.get(key)
      if (!plot) all.set(key, plot = { x, z, plants: [] })
      plot.plants.push({ ...t, dx: 0, dz: 0, when: -5, blade: -1, blossom: -1, cut: false })
      totals[0]!++
      if (t.bloom) totals[t.bloom]!++
    }
    this.plots = [...all.values()]
    const material = blades(this.breeze)
    this.beds = totals.map((n, i) => new Bed(i, n, material))
    scene.add(...this.beds.map(b => b.mesh))
  }

  private nearby(eye: THREE.Vector3): void {
    this.cached.copy(eye)
    for (const bed of this.beds) bed.active.length = 0
    const far = this.range + PAD, bound = far + TILE * .71
    for (const plot of this.plots) {
      if ((eye.x - plot.x) ** 2 + (eye.z - plot.z) ** 2 + eye.y ** 2 > bound * bound) continue
      for (const t of plot.plants) {
        if ((eye.x - t.x) ** 2 + (eye.z - t.z) ** 2 + eye.y ** 2 > far * far) continue
        t.blade = this.beds[0]!.plant(t)
        if (t.bloom && !t.cut) t.blossom = this.beds[t.bloom]!.plant(t)
      }
    }
  }

  /** The sound of brushing past the stems follows the heel, even
   * when a wall, a cut or a distant camera hides them. */
  brushing(x: number, z: number): boolean {
    for (const plot of this.plots) {
      if (Math.abs(plot.x - x) > TILE / 2 + .48 || Math.abs(plot.z - z) > TILE / 2 + .48) continue
      for (const t of plot.plants) {
        if (!t.cut && t.size >= .25 && (t.x - x) ** 2 + (t.z - z) ** 2 < .48 ** 2) return true
      }
    }
    return false
  }

  /** The blade cuts a 65 cm circle independently of the camera. */
  mow(x: number, z: number, yaw: number): number {
    let cut = 0
    for (const plot of this.plots) {
      if (Math.abs(plot.x - x) > TILE / 2 + .325 || Math.abs(plot.z - z) > TILE / 2 + .325) continue
      for (const t of plot.plants) {
        if (t.cut || (t.x - x) ** 2 + (t.z - z) ** 2 > .325 ** 2) continue
        t.cut = true
        cut++
      }
    }
    this.stripes.roll(x, z, yaw)
    this.clippings += cut
    if (cut) this.cached.x = Infinity
    return cut
  }

  draw(site: Site, car: Thing | null, wind: number, calm: boolean, noses?: readonly THREE.Vector3[]): void {
    const refill = this.cached.distanceToSquared(site.eye) >= PAD * PAD || this.range !== this.breeze.z
    if (refill) this.nearby(site.eye)
    const dt = THREE.MathUtils.clamp(site.time - this.breeze.x, 0, .08)
    this.breeze.set(site.time, calm ? 0 : .29 + wind * .38, this.range)
    let contact = false
    if (car) {
      centre.copy(car.body.translation() as THREE.Vector3)
      front.set(0, 0, 1).applyQuaternion(car.body.rotation() as THREE.Quaternion)
      contact = centre.y < 1.14
    } else {
      const walker = site.events.pedestrian()
      if (walker?.grounded && walker.pos.y < 1.1) {
        centre.copy(walker.pos)
        front.set(0, 0, 0)
        contact = true
      }
    }
    const radius = car ? 1.19 : .56, reach = car ? 3.14 : .6
    const grass = this.beds[0]!
    let changed = false
    if (contact && dt > 0) for (let i = 0; i < grass.active.length; ++i) {
      const t = grass.active[i]!
      const x = t.x - centre.x, z = t.z - centre.z
      if (Math.abs(x) > reach || Math.abs(z) > reach) continue
      const d = THREE.MathUtils.clamp(x * front.x + z * front.z, -1.56, 1.56)
      if (!bend(t, x - d * front.x, z - d * front.z, radius, site.time, dt)) continue
      grass.press(i, t)
      if (t.bloom && !t.cut) this.beds[t.bloom]!.press(t.blossom, t)
      changed = true
    }
    // Only the few stems under a grazing muzzle need checking. A
    // mouthful flattens the flowers without paying the mower operator.
    if (noses && dt > 0) for (const p of noses) for (const plot of this.plots) {
      if (Math.abs(plot.x - p.x) > TILE / 2 + .31 || Math.abs(plot.z - p.z) > TILE / 2 + .31) continue
      for (const t of plot.plants) {
        if (grass.active[t.blade] !== t || !bend(t, t.x - p.x, t.z - p.z, .31, site.time, dt)) continue
        grass.press(t.blade, t)
        if (t.bloom && !t.cut) this.beds[t.bloom]!.press(t.blossom, t)
        changed = true
      }
    }
    for (const bed of this.beds) bed.show(refill, changed)
    if (surfaceUniforms.uSnow.value) {
      this.beds[1]!.mesh.visible = this.beds[2]!.mesh.visible = false
    }
  }

  reset() {
    this.clippings = 0
    this.cached.x = Infinity
    this.stripes.reset()
    for (const p of this.plots) for (const t of p.plants) {
      t.when = -5
      t.cut = false
    }
  }
}
