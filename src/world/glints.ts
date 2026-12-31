import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { HOLLOWS } from '../gfx/rain.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { Beams } from './cars/beams.ts'
import type { Site } from './context.ts'
import { KERB, paved } from './ground.ts'

const LIGHTS = 256, AXIS = new THREE.Vector3(), POINT = new THREE.Vector3()
const WARM = new THREE.Color(0xffc177), HEAD = new THREE.Color(0xd9ebff), TAIL = new THREE.Color(0xff4021)
const AMBER = new THREE.Color(0xff9413)

/** Streaks on the ground below lights, drawn together. A lamp has no reflection once knocked down. */
export class Glints {
  private readonly patches: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
  private readonly source = new THREE.InstancedBufferAttribute(new Float32Array(LIGHTS * 4), 4)
  private readonly tint = new THREE.InstancedBufferAttribute(new Float32Array(LIGHTS * 4), 4)
  private readonly axis = new THREE.InstancedBufferAttribute(new Float32Array(LIGHTS * 4), 4)
  private n = 0
  private readonly beams: Beams

  constructor({ scene, physics }: Site) {
    this.beams = new Beams(physics)
    const g = new THREE.InstancedBufferGeometry(), rect = new THREE.PlaneGeometry(2, 2)
    g.setAttribute('position', rect.getAttribute('position'))
    g.setIndex(rect.index)
    g.setAttribute('anchor', this.source)
    g.setAttribute('tint', this.tint)
    g.setAttribute('axis', this.axis)
    const { uGrain, uTime, uRoads } = surfaceUniforms
    const m = new THREE.ShaderMaterial({
      uniforms: { uGrain, uTime, uRoads }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: /* glsl */ `
        attribute vec4 anchor, tint, axis;
        varying vec3 colour; varying vec2 q, ground; varying float beam;
        void main() {
          colour = tint.rgb * tint.w;
          beam = anchor.w;
          q = position.xy;
          ground = anchor.xz + axis.xy * axis.w * q.y + vec2(axis.y,-axis.x) * axis.z * q.x;
          gl_Position = projectionMatrix * viewMatrix * vec4(ground.x,anchor.y,ground.y,1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 colour; varying vec2 q, ground; varying float beam;
        uniform sampler2D uGrain; uniform float uTime;
        ${HOLLOWS}
        void main() {
          float shine;
          if (beam > .5) {
            // A broad fan under each pair of headlights.
            float y = q.y * .5 + .5;
            float cut = 1. - smoothstep(.52,1.,abs(q.x) / (.27 + y * .77));
            shine = cut * (1. - smoothstep(.18,1.,y)) * smoothstep(.01,.21,y);
          } else {
            // The same hollows as the road shader, broken by wind and drops of rain.
            vec4 g = texture2D(uGrain, ground * .11), h = texture2D(uGrain, ground * .9 + .3);
            float depth = standingWater(ground, g, h);
            float ripple = texture2D(uGrain, ground * 1.9 + vec2(.0,uTime*.08)).g - .5;
            float x = q.x + (h.b - .5) * .33 + ripple * .36;
            float core = 1. / (1. + 64. * x * x + q.y * q.y * 7.);
            float edge = 1. - smoothstep(.48,1.,dot(q,q));
            float light = .13 + 1.27 * depth;
            shine = edge * core * light * clamp(.64 + ripple * 1.54 + (h.a - .5) * 1.9,.06,1.3);
          }
          gl_FragColor = vec4(colour * shine, 1.);
        }`,
    })
    m.forceSinglePass = true
    this.patches = new THREE.Mesh(g, m)
    this.patches.frustumCulled = false
    this.patches.visible = false
    scene.add(this.patches)
  }

  private patch(x: number, z: number, dx: number, dz: number, width: number, long: number, c: THREE.Color, k: number, beam = false): void {
    if (this.n >= LIGHTS || k < 0.01) return
    const i = this.n++
    this.source.setXYZW(i, x, paved(x, z) ? KERB + 0.009 : 0.029, z, beam ? 1 : 0)
    this.tint.setXYZW(i, c.r, c.g, c.b, k)
    this.axis.setXYZW(i, dx, dz, width, long)
  }

  private reflect(eye: THREE.Vector3, p: THREE.Vector3, colour: THREE.Color, k: number, size: number): void {
    const dx = p.x - eye.x, dz = p.z - eye.z, far = Math.hypot(dx, dz)
    if (far > 72 || far < 0.1 || eye.y < 0.14) return
    const portion = eye.y / (eye.y + p.y)
    // At kerb height the reflected image is quite close to the
    // camera. Its streak should never extend behind the viewer.
    const sizeX = size * .5 + .0088 * far
    const sizeZ = Math.min(size * 1.15 + far * .27, far * portion * .89, far * (1 - portion) * .95 + size * .18)
    this.patch(eye.x + dx * portion, eye.z + dz * portion, dx / far, dz / far, sizeX, sizeZ,
      colour, k * clamp((72 - far) / 36) * clamp(6 / eye.y))
  }

  draw(eye: THREE.Vector3, lamps: readonly Thing[], cars: readonly Thing[], night: boolean, rain: boolean, dim = night || rain): void {
    this.n = 0
    this.beams.clear()
    const wet = night ? 0.91 : 0.23
    if (rain) for (const t of lamps) if (t.state === 'home') {
      POINT.copy(t.home.p).y += 2.4
      this.reflect(eye, POINT, WARM, wet * 0.87, 0.72)
    }
    for (const t of cars) {
      const { axles, object } = t.spec
      if (!axles || !object?.visible) continue
      const running = axles.occupied || (t.spec.nature === 'moved' && t.state === 'home')
      axles.automatic(running, dim)
      if (axles.occupied && axles.headlights) this.beams.cast(t, night ? 1.04 : dim ? .66 : .22)
      const warning = axles.signals.lit
      if (!(rain || night) || !(running || warning) || object.position.distanceToSquared(eye) > 58 ** 2) continue
      const { position: p, quaternion: q } = object
      if (p.y < 0.3 || p.y > 1.6 || AXIS.set(0, 1, 0).applyQuaternion(q).y < 0.83) continue
      AXIS.set(0, 0, 1).applyQuaternion(q).setY(0).normalize()
      const dot = ((eye.x - p.x) * AXIS.x + (eye.z - p.z) * AXIS.z) / Math.max(0.1, Math.hypot(eye.x - p.x, eye.z - p.z))
      for (const lamp of axles.lamps) if (night && !axles.occupied && lamp.lit.visible) {
        const dx = AXIS.x, dz = AXIS.z, side = lamp.side * .69
        this.patch(p.x + dx * 5.1 + dz * side, p.z + dz * 5.1 - dx * side, dx, dz, 2.1, 3.95, HEAD, .054, true)
      }
      if (!rain) continue
      const front = dot > 0, c = front || axles.backing ? HEAD : TAIL
      const k = clamp(Math.abs(dot) * 1.8) * wet
      for (const lamp of axles.lamps) {
        if (front ? lamp.broken : lamp.tailBroken) continue
        if (running && (front ? lamp.lit.visible : axles.headlights || axles.braking || axles.backing)) {
          POINT.copy(front ? lamp.frame.position : lamp.tail)
          POINT.applyQuaternion(axles.chassis.quaternion).applyQuaternion(q).add(p)
          this.reflect(eye, POINT, c, k * (front ? 1.04 : axles.braking ? 1.67 : .59), .39)
        }
        if (axles.signals.bulb(lamp.side).visible) {
          POINT.copy(front ? lamp.frontSignal : lamp.rearSignal)
          POINT.applyQuaternion(axles.chassis.quaternion).applyQuaternion(q).add(p)
          this.reflect(eye, POINT, AMBER, k * 1.21, .32)
        }
      }
    }
    this.patches.visible = this.n > 0
    this.patches.geometry.instanceCount = this.n
    if (this.n) this.source.needsUpdate = this.tint.needsUpdate = this.axis.needsUpdate = true
  }
}
