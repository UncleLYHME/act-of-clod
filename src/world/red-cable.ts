import * as THREE from 'three'
import { TAU } from '../core/math.ts'
import { LOOK, plain, surface, variant } from '../gfx/surface.ts'
import { RAPIER, UNDERFOOT, type Physics } from '../physics/physics.ts'
import { footing } from './ground.ts'

type Point = readonly [number, number]
const SIDES = 6, RADIUS = .047, FLECKS = 32
const WHITE = new THREE.Color(0xfff7d1), RED = new THREE.Color(0xe32d1c), COAL = new THREE.Color(0x392c2c), FIRE = new THREE.Color(0xffb52d)
const position = new THREE.Vector3(), along = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
const scale = new THREE.Vector3(), q = new THREE.Quaternion(), matrix = new THREE.Matrix4()

/** A little slack between each pair of pins. Sample the actual paving
 * along the bend, so the cable climbs each kerb with the spark on it. */
function lay(pins: readonly Point[]): THREE.CatmullRomCurve3 {
  const path: THREE.Vector3[] = []
  for (let i = 1; i < pins.length; ++i) {
    const [x, z] = pins[i - 1]!, [toX, toZ] = pins[i]!
    const dx = toX - x, dz = toZ - z, length = Math.hypot(dx, dz)
    const slack = Math.min(.24, length * .05) * (i % 2 ? 1 : -1)
    const n = Math.ceil(length / .093)
    for (let j = path.length ? 1 : 0; j <= n; ++j) {
      const t = j / n, bend = Math.sin(t * Math.PI) * slack / length
      const a = x + dx * t - dz * bend, b = z + dz * t + dx * bend
      path.push(new THREE.Vector3(a, footing(a, b) + RADIUS, b))
    }
  }
  const curve = new THREE.CatmullRomCurve3(path)
  curve.arcLengthDivisions = path.length * 3
  return curve
}

/** Light scattered around the moving tip. The smoke and metal sparks
 * still pass behind the kerb or a passing car. */
export function fuseGlow(radius = .69): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { radius: { value: radius } },
    vertexShader: `
      uniform float radius;
      varying vec2 p;
      void main() {
        p = position.xy;
        vec4 centre = vec4(0., 0., 0., 1.);
        float size = radius;
        #ifdef USE_INSTANCING
          centre = instanceMatrix * centre;
          size *= instanceMatrix[0].x;
        #endif
        vec4 at = modelViewMatrix * centre;
        at.xyz += vec3(p * size, .073);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying vec2 p;
      void main() {
        float d = length(p);
        float bright = exp(-d * d * 61.);
        vec3 c = vec3(1., .27, .023) * (1. - smoothstep(0., 1., d)) * .65;
        gl_FragColor = vec4(c + vec3(2., 1.43, .59) * bright, 1.);
      }`,
  })
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
  glow.raycast = () => {}
  return glow
}

/** The wire, glowing front, and shower of embers all use the same
 * arc length, including after a slow-motion collision. */
export class RedCable {
  readonly length: number
  private readonly rings: THREE.Vector3[]
  private readonly bounds: THREE.Box3
  private readonly sheath: THREE.BufferGeometry
  private readonly tip = fuseGlow()
  private readonly sparks = new THREE.InstancedMesh(
    plain(new THREE.OctahedronGeometry(1), [.5, 0, 3, 0]), surface(), FLECKS)
  private readonly spacing: number
  private burnt = 0

  constructor(scene: THREE.Scene, pins: readonly Point[]) {
    const curve = lay(pins)
    this.length = curve.getLength()
    const n = Math.ceil(this.length / .138)
    this.spacing = this.length / n
    this.rings = curve.getSpacedPoints(n)
    this.bounds = new THREE.Box3().setFromPoints(this.rings).expandByScalar(1.25)
    this.sheath = plain(new THREE.TubeGeometry(curve, n, RADIUS, SIDES), LOOK.gloss)
    // The colour and heat change as it burns. Keep it out of the
    // scenery batch so a reset also restores every distant section.
    const wire = new THREE.Mesh(this.sheath, variant())
    wire.receiveShadow = true
    this.sparks.frustumCulled = false
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.sparks.setColorAt(0, WHITE)
    scene.add(wire, this.tip, this.sparks)
    this.reset()
  }

  at(distance: number, p = new THREE.Vector3()): THREE.Vector3 {
    const u = THREE.MathUtils.clamp(distance, 0, this.length) / this.spacing
    const i = Math.min(this.rings.length - 2, Math.floor(u))
    return p.lerpVectors(this.rings[i]!, this.rings[i + 1]!, u - i)
  }

  /** The scorched casing stays in place. Feet climb the exact bends of
   * the tube. A tyre squashes it flat and never takes a rigid impulse. */
  underfoot(physics: Physics): void {
    const points = this.sheath.getAttribute('position'), index = this.sheath.index!
    const tube = RAPIER.ColliderDesc.trimesh(new Float32Array(points.array), new Uint32Array(index.array))
    physics.world.createCollider(tube.setCollisionGroups(UNDERFOOT).setSolverGroups(0))
  }

  /** Just the part of this bend within reach of a shoe, in the walker's
   * frame. A sole is wide enough to span adjacent rings. */
  crossing(p: THREE.Vector3, yaw: number, heel: number): THREE.Vector3[] | undefined {
    if (!this.bounds.containsPoint(p)) return
    const c = Math.cos(yaw), s = Math.sin(yaw)
    let tops: THREE.Vector3[] | undefined
    for (const q of this.rings) {
      const x = q.x - p.x, z = q.z - p.z
      if (x * x + z * z > .91 || Math.abs(q.y + RADIUS - heel) > .22) continue
      tops ??= []
      tops.push(new THREE.Vector3(c * x - s * z, q.y + RADIUS - heel, c * z + s * x))
    }
    return tops
  }

  private colour(start: number, end: number, distance: number) {
    const paint = this.sheath.getAttribute('color'), finish = this.sheath.getAttribute('aLook')
    for (let i = start; i <= end; ++i) {
      const age = distance - i * this.spacing
      const heat = age < -.16 ? 0 : THREE.MathUtils.smoothstep(age, -.16, 0) * (1 - THREE.MathUtils.smoothstep(age, .08, 1.42))
      const c = age < 0 ? RED : COAL
      for (let j = 0; j <= SIDES; ++j) {
        const k = i * (SIDES + 1) + j
        const twist = 1 - ((i + j) % 3 === 0 ? .28 : 0) * (1 - heat)
        paint.setXYZ(k, c.r * twist + (FIRE.r - c.r) * heat, c.g * twist + (FIRE.g - c.g) * heat, c.b * twist + (FIRE.b - c.b) * heat)
        finish.setZ(k, 3100 * heat)
        finish.setX(k, age < 0 ? 270 : 940)
      }
    }
    paint.needsUpdate = finish.needsUpdate = true
  }

  cool(dt: number, speed: number): void {
    if (this.sparks.visible) this.burn(this.burnt + dt * speed, speed)
  }

  burn(distance: number, speed: number): void {
    this.tip.visible = distance < this.length
    this.sparks.visible = distance < this.length + .23 * speed
    const start = Math.max(0, Math.floor((this.burnt - 1.5) / this.spacing))
    const end = Math.min(this.rings.length - 1, Math.ceil((distance + .2) / this.spacing))
    if (start <= end) this.colour(start, end, distance)
    this.burnt = distance
    if (!this.sparks.visible) return
    this.at(distance, this.tip.position).y += .036
    this.sparks.count = 0
    for (let i = 0; i < FLECKS; i++) {
      // Follow each fleck from the point where it left the wire.
      const t = distance / speed + i * .0713, life = .138 + (i % 6) * .017
      const age = t % life, angle = (i * .382 + Math.floor(t / life) * .051) * TAU
      const from = distance - age * speed
      if (from < 0 || from >= this.length) continue
      const power = 1.6 + (i % 7) * .58
      along.set(Math.sin(angle) * power, 1.4 + (i % 5) * .88, Math.cos(angle) * power)
      this.at(from, position).addScaledVector(along, age)
      position.y += .035 - 7 * age * age
      along.y -= 14 * age
      q.setFromUnitVectors(up, along.normalize())
      scale.set(.015, .042 + .01 * power, .015).multiplyScalar(1 - age / life)
      this.sparks.setColorAt(this.sparks.count, i % 3 ? FIRE : WHITE)
      this.sparks.setMatrixAt(this.sparks.count++, matrix.compose(position, q, scale))
    }
    this.sparks.instanceMatrix.needsUpdate = true
    this.sparks.instanceColor!.needsUpdate = true
  }

  reset(): void {
    if (this.burnt === -1) return
    this.tip.visible = this.sparks.visible = false
    this.burnt = -1
    this.colour(0, this.rings.length - 1, -Infinity)
  }
}
