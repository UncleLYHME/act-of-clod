import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { surfaceUniforms } from '../../gfx/surface.ts'
import { WASH } from '../layout.ts'
import type { Cycle, Visitor } from './cycle.ts'

/** Two matched curtains. A jet from the roof travels down to the
 * first surface below it. One from a pillar meets the near side.
 * Fine droplets run the length of the jet, the larger ones rebound. */
export function jets() {
  const rand = makeRng(2301)
  const pos: number[] = [], quad: number[] = [], seed: number[] = [], ids: number[] = []
  const spray = (x: number, y: number, z: number, top: boolean) => {
    for (let i = 0; i < 40; i++) {
      const n = pos.length / 3, phase = i < 23 ? (i + rand.range(0, .72)) / 23 : rand.range(0, 1), a = rand.range(-1, 1), b = rand.range(-1, 1)
      const kind = i < 23 ? 0 : i < 34 ? 1 : i < 37 ? 2 : 3
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        pos.push(x, y, z)
        quad.push(u, v, kind, top ? 1 : 0)
        seed.push(phase, a, b)
      }
      ids.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
    }
  }
  for (const end of [-WASH.gate, WASH.gate]) for (const e of [-1, 1]) {
    for (let i = 0; i < 4; i++) spray(e * 2.128, .531 + i * .75, end, false)
    for (let i = 0; i < 3; i++) spray(e * (.337 + i * .824), 3.791, end, true)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('corner', new THREE.Float32BufferAttribute(quad, 4))
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3))
  g.setIndex(ids)
  g.computeBoundingSphere()
  g.boundingSphere!.radius += 2
  const target = new THREE.Vector4(), clock = new THREE.Vector4()
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLit: surfaceUniforms.uLit,
      clock: { value: clock }, target: { value: target },
    },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform vec4 clock, target;
      attribute vec4 corner;
      attribute vec3 seed;
      varying vec2 uvw;
      varying float alpha, soap;
      void main() {
        bool top = corner.w > .5;
        float k = corner.z, side = sign(position.x), roof = clock.w;
        float t = fract(seed.x + clock.x * (k < .5 ? 3.7 : k < 1.5 ? 2.28 : .79));
        vec2 edge = abs(position.xz - target.xy) - target.zw;
        float hit = 1. - smoothstep(-.12,.115,edge.y);
        vec3 to = position;
        if (top) {
          hit *= 1. - smoothstep(-.11,.11,edge.x);
          to.y = mix(.06, min(3.76,roof + .031), hit);
        } else {
          hit *= 1. - smoothstep(-.08,.1,position.y - roof - .24);
          to.x = mix(-.087 * side, target.x + side * (target.z + .032), hit);
          to.y = max(.077, to.y - (1. - hit) * (to.y - .077) - .192 * hit);
        }
        float boost = clock.z;
        vec3 p;
        vec2 span, trail = vec2(0.);
        soap = 0.;
        if (k < .5) {
          p = mix(position, to, t);
          p.y += .64 * t * (1. - t);
          vec3 d = to - position;
          d.y += .64 * (1. - 2. * t);
          vec3 ray = mat3(modelViewMatrix) * d;
          vec3 eye = (modelViewMatrix * vec4(p,1.)).xyz;
          trail = ray.xy - eye.xy * ray.z / min(-.08,eye.z);
          p += vec3(top ? seed.y : 0., top ? 0. : seed.y, seed.z) * t * t * .159;
          span = vec2(min(.22,.027 + length(trail) * .061), .027 + .052 * t);
          alpha = .72 - .348 * t;
        } else if (k < 1.5) {
          vec3 push = top ? vec3(seed.y, 0., seed.z) : vec3(.31 * side,seed.y * .44,seed.z);
          p = to + push * (.45 + boost * .27) * t;
          p.y = max(.08,p.y + t * (1.06 - 1.21 * t));
          span = vec2((.052 + .032 * seed.z) * (1. - .41 * t));
          alpha = .64 * (1. - t);
        } else if (k < 2.5) {
          p = mix(position,to,.73) + vec3(seed.z,t * .81,seed.y) * (.36 + t * .55);
          span = vec2(.354 + .316 * t);
          alpha = (.17 + .24 * boost) * sin(t * 3.14);
        } else {
          soap = 1.;
          p = to + vec3(seed.y * .67, t * 1.73, seed.z * 1.6 - 2.39 * t);
          span = vec2((.075 + .047 * seed.y) * (.63 + .53 * t));
          alpha = sin(t * 3.14) * (.17 + .83 * boost);
        }
        uvw = corner.xy;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
        alpha *= clock.y * smoothstep(.42,1.79,-mvPosition.z);
        vec2 along = length(trail) > .001 ? normalize(trail) : vec2(1.,0.);
        mvPosition.xy += mat2(along,vec2(-along.y,along.x)) * (uvw * span);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uLit;
      varying vec2 uvw;
      varying float alpha, soap;
      void main() {
        float d = dot(uvw,uvw);
        if (d > 1.) discard;
        float rim = smoothstep(.4,.88,d);
        float spot = 1. - smoothstep(.013,.057,dot(uvw - vec2(-.46,.53),uvw - vec2(-.46,.53)));
        vec3 blue = vec3(.67,.885,.99);
        vec3 bubble = mix(vec3(.55,.973,1.),vec3(1.,.55,.746),uvw.y * .54 + .3) + spot;
        float strength = mix((1. - d) * (1. - d), (.17 + .66 * rim + spot) * (1. - smoothstep(.83,1.,d)), soap);
        gl_FragColor = vec4(mix(blue,bubble,soap) * mix(1.,.51,smoothstep(1.4,2.8,uLit)), alpha * strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  const object = new THREE.Mesh(g, m)
  object.renderOrder = 4
  object.visible = false
  return { object, set(time: number, w: Cycle, v: Visitor | null): void {
    object.visible = w.spray > 0
    clock.set(time, w.spray, w.air, v?.top ?? 0)
    if (v) target.set(v.x, v.z, v.width, v.half)
    else target.set(12, 12, 0, 0)
  } }
}
