import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import { onRoad } from '../life/pavement.ts'
import { onRails } from './wash/cycle.ts'
import type { Axles } from './axles.ts'

/** Two rear tyres. At full speed the oldest marks have faded before
 * the strip wraps. No track is made on a wall, in the air or on a kerb. */
const SEGMENTS = 1536, HALF_WIDTH = 0.105, LIFE = 8
const p = new THREE.Vector3(), across = new THREE.Vector3()

/** A frame can be skipped, or the strip can wrap before the next
 * upload. Accumulate a maximum of two spans, one on either side. */
function dirty(attribute: THREE.BufferAttribute, n: number): void {
  const start = n * attribute.itemSize, count = 4 * attribute.itemSize
  const spans = attribute.updateRanges, last = spans.at(-1)
  if (last && last.start + last.count === start) last.count += count
  else if (!last || start < spans[0]!.start) attribute.addUpdateRange(start, count)
  if (spans.length === 2 && spans[1]!.count >= spans[0]!.start) {
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, attribute.array.length)
  }
  attribute.needsUpdate = true
}

class End {
  readonly centre = new THREE.Vector3()
  readonly edge = new THREE.Vector3()
  live = false
  metres = 0
  ink = 0
  time = 0
}

/** Tyre rubber, displaced water and compressed snow share the same
 * ribbon. Width is measured across the axle, not across the road. */
export class Tracks {
  private readonly ends = [new End(), new End()]
  private readonly position = new THREE.BufferAttribute(new Float32Array(SEGMENTS * 12), 3).setUsage(THREE.DynamicDrawUsage)
  private readonly trace = new THREE.BufferAttribute(new Float32Array(SEGMENTS * 16), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly clock = { value: 0 }
  private readonly mesh: THREE.Mesh
  private next = 0
  private last = 0

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', this.position)
    geometry.setAttribute('trace', this.trace)
    const index = []
    for (let i = 0; i < SEGMENTS * 4; i += 4) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    geometry.setIndex(index)
    const { uGrain, uSnow, uWet } = surfaceUniforms
    const material = new THREE.ShaderMaterial({
      uniforms: { time: this.clock, grain: uGrain, snow: uSnow, wet: uWet },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: /* glsl */ `
        attribute vec4 trace; varying vec4 v; uniform float time, wet, snow;
        void main() {
          float age = (time - trace.w) * (1. + 2.6 * wet * (1. - snow));
          float fade = (1. - smoothstep(3., ${LIFE.toFixed(1)}, age)) * (1. - smoothstep(32., 67., distance(cameraPosition, position)));
          v = vec4(trace.xyz, fade);
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 v; uniform sampler2D grain; uniform float snow;
        void main() {
          float edge = abs(v.x), w = fwidth(v.x);
          float grit = texture2D(grain, vec2(v.x * .22, v.y * .67)).a;
          float ribs = 1. - smoothstep(.03, .09 + w, abs(edge - .39));
          float width = 1. - smoothstep(.71 - w, 1. + w, edge + .22 * (grit - .5));
          float opacity = v.z * v.w * width * (.67 + .52 * grit) * (1. - .3 * ribs * (1. - smoothstep(.04, .33, w)));
          vec3 ink = mix(vec3(.017, .013, .026), vec3(.063, .075, .115), snow);
          gl_FragColor = vec4(ink, opacity);
        }`,
    })
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.frustumCulled = false
    this.reset()
    scene.add(this.mesh)
  }

  leave(): void {
    for (const end of this.ends) end.live = false
  }

  reset(): void {
    this.next = this.last = this.clock.value = 0
    this.position.clearUpdateRanges()
    this.trace.clearUpdateRanges()
    this.mesh.geometry.setDrawRange(0, 0)
    this.mesh.visible = false
    this.leave()
  }

  age(dt: number): void {
    this.clock.value += dt
    if (this.mesh.visible && this.clock.value - this.last > LIFE) this.reset()
  }

  roll(axles: Axles, at: THREE.Vector3, q: THREE.Quaternion, speed: number, slip: number, grip: number): void {
    const rubber = clamp((slip - 2.25) / 1.6)
    const snow = grip < 0.2, wet = !snow && (grip < 0.8 || axles.wet > 0)
    const ink = (snow ? 0.31 + 0.16 * rubber : wet ? 0.12 + 0.2 * rubber : 0.64 * rubber) * clamp((speed - 1.6) / 2.8)
    if (ink < 0.01) return this.leave()
    across.set(HALF_WIDTH, 0, 0).applyQuaternion(q)
    for (const wheel of axles.tyres) {
      if (wheel.position.z >= 0) continue
      const end = this.ends[wheel.position.x < 0 ? 0 : 1]!
      p.copy(wheel.position).applyQuaternion(q).add(at)
      if (!wheel.visible || Math.abs(p.y - axles.radius) > 0.055 || onRails(p) || !onRoad(p.x, p.z)) {
        end.live = false
        continue
      }
      const distance = p.distanceTo(end.centre)
      if (!end.live || distance > 1.7) {
        end.metres = end.ink = 0
        end.live = true
      } else {
        if (distance < 0.26) continue
        this.strip(end, distance, ink)
        end.metres += distance
        end.ink = ink
      }
      end.time = this.clock.value
      end.centre.copy(p)
      end.edge.copy(across)
    }
  }

  private strip(end: End, distance: number, ink: number): void {
    const n = 4 * (this.next++ % SEGMENTS), now = this.clock.value
    for (let j = 0; j < 4; j++) {
      const sign = j % 2 ? 1 : -1, to = j > 1, c = to ? p : end.centre, e = to ? across : end.edge
      // Above the crossing paint (41 mm), below the tram rails (47 mm).
      this.position.setXYZ(n + j, c.x + sign * e.x, 0.043, c.z + sign * e.z)
      this.trace.setXYZW(n + j, sign, end.metres + (to ? distance : 0), to ? ink : end.ink, to ? now : end.time)
    }
    dirty(this.position, n)
    dirty(this.trace, n)
    this.mesh.geometry.setDrawRange(0, Math.min(SEGMENTS, this.next) * 6)
    this.mesh.visible = true
    this.last = now
  }
}
