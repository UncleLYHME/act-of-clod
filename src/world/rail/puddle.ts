import * as THREE from 'three'
import { surfaceUniforms } from '../../gfx/surface.ts'
import { CENTRE } from './parterre.ts'

const N = 96, WIDTH = 14.6, SCALE = N / WIDTH
const { x: X, z: Z } = CENTRE

/** Water lands in small patches. The texture that catches the light is
 * also the one the shoes sample. Let the outer edge dry first. */
export function puddle() {
  const field = new Uint8Array(N * N)
  const film = new THREE.DataTexture(field, N, N, THREE.RedFormat)
  film.minFilter = film.magFilter = THREE.LinearFilter
  film.needsUpdate = true
  const { uMid, uHorizon, uGrain } = surfaceUniforms
  const clock = { value: 0 }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uMid, uHorizon, uGrain, film: { value: film }, clock },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 p;
      varying vec2 q;
      void main() {
        q = vec2(position.x,-position.y);
        p = (modelMatrix * vec4(position,1.)).xyz;
        vec4 mvPosition = viewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 p;
      varying vec2 q;
      uniform vec3 uMid, uHorizon;
      uniform float clock;
      uniform sampler2D uGrain, film;
      void main() {
        vec4 grain = texture2D(uGrain, q * .376);
        float d = texture2D(film, .5 + (q + .189 * (grain.gb - .5)) / ${WIDTH}).r;
        if (d < .027) discard;
        float cover = smoothstep(.013,.33,d - .17 * (grain.r - .5));
        float fresh = smoothstep(.91,1.,d);
        vec3 eye = normalize(cameraPosition - p);
        vec2 chop = texture2D(uGrain, q * .486 + vec2(.17,.11) * clock).rg;
        vec2 bump = (grain.ba - .5) * .074 + (chop - .5) * .164 * fresh;
        vec3 ray = reflect(-eye, normalize(vec3(bump.x,1.,bump.y)));
        float edge = pow(1. - clamp(eye.y,0.,1.),3.);
        vec3 sky = mix(uHorizon,uMid,clamp(ray.y,0.,1.));
        float h = clamp(dot(-q,ray.xz) / max(.001,dot(ray.xz,ray.xz)),0.,6.);
        float pole = (1. - smoothstep(.093,.181,length(q + ray.xz * h))) *
          (1. - smoothstep(1.37,1.59,h * ray.y));
        vec3 shine = mix(vec3(.057,.058,.051),sky,.229 + .53 * edge);
        shine += fresh * smoothstep(.69,.81,chop.r) * .18;
        shine = mix(shine,vec3(.051,.124,.084),pole * .78);
        gl_FragColor = vec4(shine,cover * (.393 + .354 * edge + .12 * d));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const object = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, WIDTH), material)
  object.rotation.x = -Math.PI / 2
  object.position.set(X, .042, Z)
  object.visible = false
  let dt = 0, dirty = false
  return {
    object,
    reset() {
      field.fill(0)
      dirty = true
      object.visible = false
      clock.value = dt = 0
    },
    hit(p: THREE.Vector3) {
      const x = (p.x - X) * SCALE + N / 2 - .5, z = (p.z - Z) * SCALE + N / 2 - .5
      for (let j = Math.max(0, Math.ceil(z - 2.5)); j <= Math.min(N - 1, z + 2.5); ++j) {
        for (let i = Math.max(0, Math.ceil(x - 2.5)); i <= Math.min(N - 1, x + 2.5); ++i) {
          const k = j * N + i
          field[k] = Math.max(field[k]!, 255 - 48 * ((x - i) ** 2 + (z - j) ** 2))
        }
      }
      dirty = object.visible = true
    },
    wet(p: THREE.Vector3): boolean {
      if (!object.visible || p.y > .24 || p.y < -.15) return false
      const x = Math.floor((p.x - X) * SCALE + N / 2), z = Math.floor((p.z - Z) * SCALE + N / 2)
      return x >= 0 && x < N && z >= 0 && z < N && field[z * N + x]! >= 59
    },
    step(h: number) {
      if (!object.visible) return
      clock.value += h
      dt += h
      if (dt < .1) return
      dt -= .1
      let top = 0
      for (let i = 0; i < field.length; ++i) if (field[i]) {
        field[i] = Math.max(0, field[i]! - 2)
        top = Math.max(top, field[i]!)
      }
      object.visible = top > 7
      dirty = true
    },
    draw() {
      if (dirty) film.needsUpdate = true
      dirty = false
    },
  }
}
