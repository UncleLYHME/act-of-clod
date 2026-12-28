import { surfaceUniforms } from '../gfx/surface.ts'
import * as THREE from 'three'
import { basin, BASIN_Z, BEAK, WATER } from './basin.ts'
import { Ripples } from './ripples.ts'
import { makeRng } from '../core/math.ts'
import type { Site } from './context.ts'

/** Middle of the pond, height of the water, and how far out it goes. */
const X = 0, Z = BASIN_Z, WET = WATER + 0.01, RIM = 4.05
/** Seconds between eruptions, and how long one lasts. */
const EVERY = 13, LASTS = 3.4

const SHOW = /* glsl */ `
uniform float uT;
uniform vec4 uPeal;
const float EVERY = ${EVERY.toFixed(1)}, LASTS = ${LASTS.toFixed(1)};
/** 0 most of the time, 1 when it goes off. */
float blow(float t) {
  float k = mod(max(0., t), EVERY) - (EVERY - LASTS);
  float regular = smoothstep(0., .25, k) * (1. - smoothstep(LASTS - .5, LASTS, k));
  float encore = smoothstep(0., .28, t - uPeal.x) * smoothstep(0., .5, uPeal.y - t);
  return max(regular, encore);
}`

const TRAJECTORY = /* glsl */ `
attribute vec4 aJet;
${SHOW}
/** aJet: kind, angle, phase, life. aOwn: a little to every side. */
vec3 fly(float age, vec3 drift, out vec3 v, out float size) {
  float kind = aJet.x, a = aJet.y, e = uT - age, big = blow(e);
  vec2 out2 = vec2(sin(a), cos(a)); vec3 p; size = .035;
  if (kind < .5) {
    // the outer ring takes turns, first one way round and then the other
    float turn = sin(e * 2.25 + sin(e * .47) * sin(a * 2.) * 2.4 + cos(a * 4.) * .44);
    v = vec3(-out2.x, 0., -out2.y) * (1.15 + .35 * turn); v.y = 4.7 + 1.5 * turn + big * 1.5; p = vec3(out2.x * 3.75, ${WET}, out2.y * 3.75);
  } else if (kind < 1.5) {
    float turn = sin(e * 4.2 + a * 4.); v = vec3(-out2.x * .51, 2.2 + 1.8 * max(0., turn) + big * 3., -out2.y * .51); p = vec3(out2.x * 2.95, ${WET}, out2.y * 2.95); size = .019;
  } else if (kind < 2.5) {
    v = vec3(out2.x * .55, 1.2 + .6 * sin(e * 5. + a) + big * 12.5, out2.y * .55); p = vec3(out2.x * 2.25, ${WET}, out2.y * 2.25); size = .023 + big * .05;
  } else {
    // Separate valve for the beak. Keep the previous squirt while
    // that water is still in flight. Ripples use the same shot times.
    vec2 ago = e - uPeal.zw;
    vec2 tap = smoothstep(vec2(0.), vec2(.075), ago) * (1. - smoothstep(vec2(.26), vec2(.48), ago));
    big = max(big, max(tap.x, tap.y));
    float spit = 1.5 + .25 * sin(e * 7.) + big * 3.6; v = vec3(sin(${BEAK}) * spit, 1.4 + big * 1.6, cos(${BEAK}) * spit); p = vec3(sin(${BEAK}) * 2.35, 4.02, cos(${BEAK}) * 2.35); size = .048 + big * .018;
  }
  v += drift * (.23 + big * .63); p += v * age + vec3(0., -4.5 * age * age, 0.); v.y -= 9. * age;
  return p;
}
// Positive root of the same parabola, at water level.
float contact(float age, vec3 p, vec3 v) {
  float up = v.y + 9. * age;
  float start = p.y - ${WET} - up * age + 4.5 * age * age;
  return (up + sqrt(max(0., up * up + 18. * start))) / 9.;
}
float shore(vec3 p) { return length(p.xz) < ${RIM} ? ${WET} : .16; }`

/** A ribbon turns to face the eye, with spray on both sides following the same ballistic path.
 * Drawing without a depth write keeps the ink pass from making a black outline round each drop. */
function spray(time: THREE.IUniform<number>, peal: THREE.IUniform<THREE.Vector4>, streams: number[], scatter: number[] | null): THREE.Mesh {
  const drops = !!scatter
  const shape = new THREE.PlaneGeometry(2, 1, 1, drops ? 1 : 58)
  const g = new THREE.InstancedBufferGeometry()
  g.setIndex(shape.index)
  g.setAttribute('position', shape.getAttribute('position'))
  g.setAttribute('uv', shape.getAttribute('uv'))
  g.setAttribute('aJet', new THREE.InstancedBufferAttribute(new Float32Array(streams), 4))
  if (scatter) g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(scatter), 3))
  g.instanceCount = streams.length / 4
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 12)
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    defines: drops ? { DROPS: '' } : {},
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: time, uPeal: peal, dim: surfaceUniforms.uLit },
    vertexShader: /* glsl */ `${TRAJECTORY}
      #include <fog_pars_vertex>
      #ifdef DROPS
        attribute vec3 aOwn;
      #endif
      varying vec3 spray; varying float below;
      void main() {
        float width; vec3 v;
        #ifdef DROPS
          float age = fract(uT / aJet.w + aJet.z) * aJet.w;
          vec3 p = fly(age, aOwn, v, width);
          if (p.y < ${WET} && v.y < 0.) {
            float since = age - contact(age, p, v);
            vec2 strike = p.xz - since * v.xz;
            // The tallest jets can clear the lip. Those drops keep
            // falling to the pavement instead of bouncing on thin air.
            if (length(strike) < ${RIM}) {
              float rebound = min(1.9, .84 - .117 * (v.y + 9. * since)) * (.78 + .44 * aOwn.y);
              v.xz = v.xz * .31 + aOwn.xz * .74;
              p.xz = strike + since * v.xz;
              p.y = ${WET} + since * (rebound - 4.5 * since);
              v.y = rebound - 9. * since;
            }
          }
          width *= (.2 + .34 * abs(aOwn.y)) * smoothstep(.015, .19, age);
        #else
          float age = uv.y * aJet.w;
          vec3 p = fly(age, vec3(0.), v, width);
          width *= (.91 + .09 * cos((uT - age) * 33.)) * (1. - .44 * uv.y);
        #endif
        below = p.y - shore(p);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
        vec2 along = (modelViewMatrix * vec4(v, 0.)).xy;
        vec2 axis = along / max(.05, length(along));
        vec2 side = vec2(axis.y, -axis.x);
        mvPosition.xy += width * position.x * side;
        #ifdef DROPS
          mvPosition.xy += width * position.y * axis * (2. + length(along) * .46);
        #endif
        spray = vec3(position.x, uv.y, (uT - age) * 33. + aJet.y * 6.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `#include <fog_pars_fragment>
      varying vec3 spray; varying float below; uniform float dim;
      void main(){
        if (below < -.016) discard;
        float edge = abs(spray.x);
        float light = mix(1., .28, smoothstep(1.5,2.5,dim));
        #ifdef DROPS
          float k = length(vec2(spray.x, spray.y * 2. - 1.));
          vec4 colour = vec4(vec3(1.2,1.42,1.53) * light, .85 * (1. - smoothstep(.55,1.,k)));
        #else
          float shine = 1. - smoothstep(.07,.32,abs(spray.x + .42 + .14 * sin(spray.z)));
          float split = smoothstep(.32,.78,spray.y) * (.58 + .39 * cos(spray.z));
          vec3 c = mix(vec3(.14,.52,.65),vec3(.85,1.14,1.22),edge) + shine * .91;
          vec4 colour = vec4(c * light, (1. - split) * (.65 + .26 * edge) * (1. - smoothstep(.8,1.,edge)));
        #endif
        gl_FragColor = colour;
        #include <fog_fragment>
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new THREE.Mesh(g, mat)
  mesh.position.set(X, 0, Z)
  return mesh
}

/** The municipal water feature, and its temper. */
export class Spout {
  private readonly site: Site
  private readonly time = { value: 0 }
  private readonly peal = { value: new THREE.Vector4(-20, -10, -20, -10) }
  private readonly ripples: Ripples
  private diving = 0
  private rest = 0
  private drip = 0
  private was = false
  private immersed = false

  constructor(site: Site) {
    this.site = site
    const r = makeRng(31), jets: number[] = [], streams: number[] = [], own: number[] = []
    const jet = (kind: number, angle: number, n: number, life: number): void => {
      streams.push(kind, angle, 0, life)
      for (let i = 0; i < n; i++) {
        jets.push(kind, angle, (i + r() * 0.5) / n, life)
        own.push(r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1))
      }
    }
    for (let i = 0; i < 12; i++) jet(0, (i / 12) * Math.PI * 2, 48, 1.78)
    for (let i = 0; i < 16; i++) jet(1, ((i + 0.5) / 16) * Math.PI * 2, 26, 1.65)
    for (let i = 0; i < 7; i++) jet(2, (i / 7) * Math.PI * 2 + 0.2, 120, 3.2)
    jet(3, 0, 130, 1.6)
    this.ripples = new Ripples(this.time, this.peal, streams, TRAJECTORY)
    site.scene.add(basin(this.time), spray(this.time, this.peal, streams, null), spray(this.time, this.peal, jets, own), this.ripples.mesh)
  }

  /** The lip is dry. A heel or a body below it sends out a wave. */
  wade(at: THREE.Vector3, force: number): boolean {
    if (at.y > WATER + .066 || at.y < WATER - .28 || at.x ** 2 + (at.z - Z) ** 2 >= RIM ** 2) return false
    this.ripples.disturb(at.x, at.z, this.time.value, force)
    this.site.particles.burst('crumb', { x: at.x, y: WET, z: at.z }, {
      n: Math.ceil(7 * force), speed: 1.4 * force, size: .039, life: .34,
      color: [0x8cd7e4, 0xc9f7ff, 0xf0ffff], spread: .16, push: { x: 0, y: 1.03 * force, z: 0 },
    })
    return true
  }

  /** Open just the beak, without arming the paid geyser. */
  squirt(): void {
    const p = this.peal.value
    if (this.time.value - p.z < .97) return
    p.w = p.z
    p.z = this.time.value
  }

  /** A second cue for the jets. Never restart the water already in the air. */
  salute(dive = false): void {
    const at = this.time.value, p = this.peal.value
    if (at >= p.y) p.x = at
    p.y = at + 5.4
    if (dive) this.diving = 4
  }
  reset(): void {
    this.ripples.reset()
    this.immersed = false
    this.peal.value.set(-20, -10, -20, -10)
    this.rest = this.diving = 0
  }

  get highDive(): boolean { return this.diving > 0 }

  get erupting(): boolean {
    const t = this.time.value, p = this.peal.value
    return (t > p.x + 0.15 && t < p.y - 0.4) || (t % EVERY > EVERY - LASTS + 0.15 && t % EVERY < EVERY - 0.4)
  }

  step(h: number): void {
    const { site } = this, { events, sound, particles } = site
    this.time.value += h
    this.diving -= h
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
    // Track the chest. Rolling over in the shallows can lift it a
    // little above the entry height without taking it out of the pool.
    const inPool = !!you && you.y >= WATER - .28 && you.y < WATER + (this.immersed ? .51 : .3)
      && you.x ** 2 + (you.z - Z) ** 2 < RIM ** 2
    if (you && inPool && !this.immersed && !events.pedestrian()) {
      this.wade(new THREE.Vector3(you.x, WATER, you.z), 1.86)
      if (!now && this.rest <= 0) sound.play('splash', { at: you })
    }
    this.immersed = inPool
    if (!you || !now || this.rest > 0 || you.y < WATER - .28 || you.y > 7 || Math.hypot(you.x - X, you.z - Z) > RIM - 0.3) return
    this.rest = 1
    if (this.diving > 0) {
      this.diving = 0
      events.mark('plunge')
      events.reward('High dive, low excess', 4000)
      sound.play('quack', { at: you })
      particles.burst('star', you, { n: 33, speed: 7, size: 0.21, life: 2.2, color: [0xffca3c, 0xfff0bc], push: { x: 0, y: 5, z: 0 } })
    }
    events.updraught(you, 1, 19)
    events.mark('geyser')
    events.reward('Rinsed', 1000)
    sound.play('splash', { at: you })
    particles.burst('puff', you, { n: 14, speed: 6, size: 0.4, life: 0.9, color: 0xe8f8fb, push: { x: 0, y: 8, z: 0 } })
  }
}
