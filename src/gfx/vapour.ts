import * as THREE from 'three'
import { surfaceUniforms } from './surface.ts'

/** Rolling mist lit by the sky. One draw call for a whole family of plumes. */
export function vapour(count: number) {
  const { uLit, uWet, uGrain } = surfaceUniforms
  const material = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLit, uWet, uGrain },
    transparent: true, depthWrite: false, fog: true,
    vertexShader: `#include <fog_pars_vertex>
      attribute vec3 centre;
      attribute vec4 curl;
      attribute float soot;
      varying vec2 point, noiseAt;
      varying float fade, dark;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.);
        point = position.xy;
        dark = soot;
        noiseAt = point * .264 + vec2(curl.z, curl.z * 1.417 - curl.w * .151);
        fade = curl.y * smoothstep(.62, 1.81, -mvPosition.z);
        mvPosition.xy += point * curl.x;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <fog_pars_fragment>
      varying vec2 point, noiseAt;
      varying float fade, dark;
      uniform sampler2D uGrain;
      uniform float uLit, uWet;
      void main() {
        vec4 a = texture2D(uGrain, noiseAt);
        vec4 b = texture2D(uGrain, noiseAt * 2.17 + a.ba * .34);
        float whirl = a.g * .71 + b.r * .52 + b.a * .29 - .76;
        float d = dot(point, point);
        float edge = smoothstep(.03, .59, .61 - d + whirl * .89);
        float shade = .89 + .14 * point.y + whirl * .58 - .17 * uWet;
        vec3 tint = mix(vec3(1.15, 1.13, 1.09), vec3(.219, .284, .425), smoothstep(1.38, 2.5, uLit));
        // Dense smoke absorbs more light at the core than at the curling edges.
        float density = clamp(dark * (1.08 + whirl * .37 + .084 * edge), 0., 1.);
        tint = mix(tint, vec3(.028, .024, .037), density);
        gl_FragColor = vec4(tint * shade, fade * edge * (1. - smoothstep(.59, 1., d)));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const quad = new THREE.PlaneGeometry(2, 2)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setIndex(quad.getIndex())
  geometry.setAttribute('position', quad.getAttribute('position'))
  const centre = new THREE.InstancedBufferAttribute(new Float32Array(3 * count), 3).setUsage(THREE.DynamicDrawUsage)
  const curl = new THREE.InstancedBufferAttribute(new Float32Array(4 * count), 4).setUsage(THREE.DynamicDrawUsage)
  const soot = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('soot', soot)
  geometry.setAttribute('centre', centre)
  geometry.setAttribute('curl', curl)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.visible = mesh.frustumCulled = false
  return { mesh, centre, curl, soot }
}
