import * as THREE from 'three'
import { build } from '../gfx/tier.ts'
import { makeRng } from '../core/math.ts'
import type { Site } from './context.ts'

/** Middle of the pond, height of the water, and how far out it goes. */
const X = 0, Z = -62, WET = 0.72, RIM = 4.05
/** Seconds between eruptions, and how long one lasts. */
const EVERY = 13, LASTS = 3.4
/** Way the duck is facing. */
const BEAK = 0.3

const SHOW = /* glsl */ `
uniform float uT;
const float EVERY = ${EVERY.toFixed(1)}, LASTS = ${LASTS.toFixed(1)};
/** 0 most of the time, 1 when it goes off. */
float blow(float t) { float k = mod(t, EVERY) - (EVERY - LASTS); return smoothstep(0., .25, k) * (1. - smoothstep(LASTS - .5, LASTS, k)); }`

const DROPS = /* glsl */ `
attribute vec4 aJet; attribute vec3 aOwn;
${SHOW}
/** aJet: kind, angle, phase, life. aOwn: a little to every side. */
vec3 fly(out vec3 v, out float size) {
  float kind = aJet.x, a = aJet.y, age = fract(uT / aJet.w + aJet.z) * aJet.w, e = uT - age, big = blow(e), beat = floor(e / 6.5);
  vec2 out2 = vec2(sin(a), cos(a)); vec3 p; size = .05;
  if (kind < .5) {
    // the outer ring takes turns, first one way round and then the other
    float turn = mod(beat, 3.) < 1. ? sin(e * 2.6 - a * 2.) : mod(beat, 3.) < 2. ? sin(e * 3. + a * 6.) : sin(e * 2.2);
    v = vec3(-out2.x, 0., -out2.y) * (1.15 + .35 * turn); v.y = 4.7 + 1.5 * turn + big * 1.5; p = vec3(out2.x * 3.75, ${WET}, out2.y * 3.75);
  } else if (kind < 1.5) {
    float turn = sin(e * 4.2 + a * 4.); v = vec3(0., 2.2 + 2.1 * max(0., turn) + big * 3., 0.); p = vec3(out2.x * 2.95, ${WET}, out2.y * 2.95); size = .036;
  } else if (kind < 2.5) {
    v = vec3(out2.x * .55, 1.2 + .6 * sin(e * 5. + a) + big * 12.5, out2.y * .55); p = vec3(out2.x * 2.25, ${WET}, out2.y * 2.25); size = .045 + big * .035;
  } else {
    // the duck has opinions
    float spit = 1.5 + .25 * sin(e * 7.) + big * 3.6; v = vec3(sin(${BEAK}) * spit, 1.4 + big * 1.6, cos(${BEAK}) * spit); p = vec3(sin(${BEAK}) * 2.35, 4.02, cos(${BEAK}) * 2.35); size = .058 + big * .012;
  }
  v += aOwn * (.18 + big * .55); p += v * age + vec3(0., -4.5 * age * age, 0.); v.y -= 9. * age;
  float shore = length(p.xz) < ${RIM} ? ${WET} : .16; size *= (.75 + .5 * abs(aOwn.x)) * smoothstep(0., .06, age) * step(shore - .02, p.y);
  return p;
}
mat3 along(vec3 v) { float l = length(v); vec3 y = v / max(l, .01), x = normalize(cross(y, vec3(.31, .02, .95))), z = cross(x, y); return mat3(x, y * (1. + l * .34), z); }`

/** The municipal water feature, and its temper. */
export class Spout {
  private readonly site: Site
  private readonly time = { value: 0 }
  private rest = 0
  private drip = 0
  private was = false

  constructor(site: Site) {
    this.site = site
    const r = makeRng(31), jets: number[] = [], own: number[] = []
    const jet = (kind: number, angle: number, n: number, life: number): void => {
      for (let i = 0; i < n; i++) {
        jets.push(kind, angle, (i + r() * 0.5) / n, life)
        own.push(r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1))
      }
    }
    for (let i = 0; i < 12; i++) jet(0, (i / 12) * Math.PI * 2, 46, 1.45)
    for (let i = 0; i < 16; i++) jet(1, ((i + 0.5) / 16) * Math.PI * 2, 24, 1.65)
    for (let i = 0; i < 7; i++) jet(2, (i / 7) * Math.PI * 2 + 0.2, 120, 3.2)
    jet(3, 0, 130, 1.6)
    const g = new THREE.OctahedronGeometry(1, build.coarse ? 0 : 1), m = new THREE.MeshStandardMaterial({ color: 0xd9f3fa, roughness: 0.12, emissive: 0x7fc6d8, emissiveIntensity: 0.3, transparent: true, opacity: 0.84 })
    g.setAttribute('aJet', new THREE.InstancedBufferAttribute(new Float32Array(jets), 4))
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(own), 3))
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = this.time
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${DROPS}`)
        .replace('#include <beginnormal_vertex>', 'vec3 jetV; float jetSize; vec3 jetP = fly(jetV, jetSize); mat3 jetWay = along(jetV); vec3 objectNormal = normalize(jetWay * normal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = jetP + jetWay * position * jetSize;')
    }
    const drops = new THREE.InstancedMesh(g, m, jets.length / 4), one = new THREE.Matrix4()
    for (let i = 0; i < drops.count; i++) drops.setMatrixAt(i, one)
    drops.position.set(X, 0, Z)
    drops.frustumCulled = false
    site.scene.add(drops, this.rings())
  }

  /** Where all of that lands. */
  private rings(): THREE.InstancedMesh {
    const r = makeRng(8), n = 44, g = new THREE.RingGeometry(0.7, 1, 20).rotateX(-Math.PI / 2), at: number[] = []
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = i % 3 ? r.range(2.3, 2.9) : r.range(3, 3.8)
      at.push(Math.sin(a) * d, Math.cos(a) * d, r(), r.range(0.7, 1.3))
    }
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: this.time },
      vertexShader: `attribute vec4 aAt; varying float vA; ${SHOW} void main() { float k = fract(uT / aAt.w + aAt.z), big = blow(uT); vA = (1. - k) * (.45 + big * .3); vec3 p = position * (.06 + k * (.34 + big * .3)); p.xz += aAt.xy; p.y = ${WET - 0.005}; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(.93, 1., 1., vA); }',
    }), mesh = new THREE.InstancedMesh(g, m, n), one = new THREE.Matrix4()
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, one)
    mesh.position.set(X, 0, Z)
    mesh.frustumCulled = false
    return mesh
  }

  /** It is going off. */
  get erupting(): boolean {
    return this.time.value % EVERY > EVERY - LASTS + 0.15 && this.time.value % EVERY < EVERY - 0.4
  }

  step(h: number): void {
    const { site } = this, { events, sound, particles } = site
    this.time.value += h
    this.rest -= h
    const now = this.erupting, at = { x: X, y: 1.5, z: Z }
    if (now && !this.was) {
      sound.play('geyser', { at })
      particles.burst('puff', at, { n: 16, speed: 5, size: 0.5, life: 1.3, color: [0xe8f8fb, 0xc9ecf3], spread: 2.4, push: { x: 0, y: 5, z: 0 } })
    }
    this.was = now
    if ((this.drip -= h) < 0) {
      this.drip = 0.42
      sound.play('trickle', { at, k: now ? 1.6 : 1 })
    }
    const you = events.claimant()
    if (!you || !now || this.rest > 0 || you.y > 7 || Math.hypot(you.x - X, you.z - Z) > RIM - 0.3) return
    this.rest = 1
    events.updraught(you, 1, 19)
    events.mark('geyser')
    events.reward('Rinsed', 1000)
    sound.play('splash', { at: you })
    particles.burst('puff', you, { n: 14, speed: 6, size: 0.4, life: 0.9, color: 0xe8f8fb, push: { x: 0, y: 8, z: 0 } })
  }
}
