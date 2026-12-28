import * as THREE from 'three'
import { surfaceUniforms } from '../gfx/surface.ts'
import { KERB } from './ground.ts'

export const WATER = KERB + 0.56
export const BEAK = 0.3
export const BASIN_Z = -62
export const RIM = 4.05

/** A shallow pool. The only thing above it is the duck, so the reflection costs no extra view. */
export function basin(time: THREE.IUniform<number>): THREE.Mesh {
  const { uGrain, uTop, uMid, uHorizon, uWet } = surfaceUniforms
  const material = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time, uGrain, uTop, uMid, uHorizon, uWet },
    fog: true,
    vertexShader: `#include <fog_pars_vertex>
      varying vec3 p;
      void main() {
        p = (modelMatrix * vec4(position, 1.)).xyz;
        vec4 mvPosition = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `#include <fog_pars_fragment>
      varying vec3 p;
      uniform float time, uWet;
      uniform sampler2D uGrain;
      uniform vec3 uTop, uMid, uHorizon;
      // How much of the reflected ray hits this rounded part of the statue.
      float duck(vec3 from, vec3 ray, vec3 centre, vec3 size) {
        vec3 a = (from - centre) / size, d = normalize(ray / size);
        float t = max(0., -dot(a, d));
        return 1. - smoothstep(.89, 1.07, length(a + d * t));
      }
      void main() {
        vec3 v = normalize(cameraPosition - p);
        vec2 q = p.xz - vec2(0., ${BASIN_Z}.), drift = time * vec2(.032, .019);
        float r = length(q), near = 1. - smoothstep(15., 48., length(cameraPosition - p));
        vec4 a = texture2D(uGrain, q * .22 + drift);
        vec4 b = texture2D(uGrain, q * .38 - drift.yx + .08 * a.rg);
        vec4 c = texture2D(uGrain, q * .9 - drift + b.br * .09);
        vec2 crosswind = (a.rg + b.ab - 1.) * .26 + (c.ga - .5) * (.14 + uWet * .11) * near;
        float ring = cos(21. * r + time * 6. + 9. * b.g) * .019;
        vec2 tilt = crosswind + q * ring;
        vec3 normal = normalize(vec3(tilt.x, 1., tilt.y));
        vec3 ray = reflect(-v, normal);
        float fresnel = pow(1. - clamp(dot(normal, v), 0., 1.), 3.);
        vec3 sky = mix(mix(uHorizon, uMid, smoothstep(.0, .32, ray.y)), uTop, smoothstep(.32, .85, ray.y));
        float light = clamp(dot(uMid, vec3(.43, .83, .34)), .1, 1.);
        // Shallow tiles and light gathered in the folds of the water.
        float ripple = 1. - smoothstep(.006, .047, abs(a.b + b.g - .96 + c.b * .22));
        float glint = smoothstep(.355, .5, (a.g - b.a) + .45 * (c.a - .52));
        vec3 floor = mix(vec3(.023,.164,.208), vec3(.078,.462,.475), smoothstep(1.3,3.45,r));
        floor *= (1. - smoothstep(3.77,4.22,r) * .53) * (.82 + .35 * b.b);
        // Distort the grout on the bottom independently of the highlights
        // on top. Lose the fine lines before they turn into moire.
        vec2 tile = (q + tilt * .43 - v.xz * .19) * 3.76;
        vec2 joint = abs(fract(tile + .5) - .5);
        float footprint = length(fwidth(tile));
        float grout = (1. - smoothstep(.009,.018 + footprint * .39,min(joint.x,joint.y))) * (1. - smoothstep(.07,.29,footprint));
        floor *= 1. - grout * .21;
        floor += vec3(.076,.152,.144) * ripple * near + vec3(.011,.036,.059);
        vec3 from = vec3(q.x,0.,q.y);
        vec3 beak = vec3(sin(${BEAK}),0.,cos(${BEAK}));
        float belly = duck(from, ray, vec3(0.,1.44,0.), vec3(1.79,1.45,1.85));
        float head = duck(from, ray, beak * .75 + vec3(0.,3.54,0.), vec3(1.07));
        float bill = duck(from, ray, beak * 1.85 + vec3(0.,3.34,0.), vec3(.6,.24,.55));
        sky = mix(sky, mix(vec3(.67,.31,.025), vec3(.72,.12,.018), bill) * light, max(max(belly,head),bill));
        vec3 colour = mix(floor * light, sky, .28 + .58 * fresnel);
        colour += light * vec3(.76,.96,1.) * glint * (.36 + .66 * fresnel);
        // Contact with stone: a dark band and the thin meniscus above it.
        float shore = min(r - 1.21, 4.12 - r) + (c.g - .5) * .07;
        colour *= .43 + .57 * smoothstep(.0,.36,shore);
        colour += vec3(.23,.54,.55) * light * (1. - smoothstep(.004,.034,abs(shore - .044))) * near;
        gl_FragColor = vec4(colour, 1.);
        #include <fog_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(4.15, 60).rotateX(-Math.PI / 2), material)
  mesh.position.set(0, WATER, BASIN_Z)
  return mesh
}
