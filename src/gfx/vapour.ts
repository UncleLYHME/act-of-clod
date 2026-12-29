import * as THREE from 'three'
import { surfaceUniforms } from './surface.ts'

const VERTEX = /* glsl */ `#include <fog_pars_vertex>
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
      }`

const DENSITY = /* glsl */ `
        vec4 a = texture2D(uGrain, noiseAt);
        vec4 b = texture2D(uGrain, noiseAt * 2.17 + a.ba * .34);
        float whirl = a.g * .71 + b.r * .52 + b.a * .29 - .76;
        float d = dot(point, point);
        float edge = smoothstep(.03, .59, .61 - d + whirl * .89);
        float opacity = fade * edge * (1. - smoothstep(.59, 1., d));
`

/** Rolling mist lit by the sky. One draw call for a whole family of plumes. */
export function vapour(count: number, scene: THREE.Scene) {
  const { uLit, uWet, uGrain } = surfaceUniforms
  const material = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLit, uWet, uGrain },
    transparent: true, depthWrite: false, fog: true,
    vertexShader: VERTEX,
    fragmentShader: `#include <fog_pars_fragment>
      varying vec2 point, noiseAt;
      varying float fade, dark;
      uniform sampler2D uGrain;
      uniform float uLit, uWet;
      void main() {
${DENSITY}
        float shade = .89 + .14 * point.y + whirl * .58 - .17 * uWet;
        vec3 tint = mix(vec3(1.15, 1.13, 1.09), vec3(.219, .284, .425), smoothstep(1.38, 2.5, uLit));
        // Dense smoke absorbs more light at the core than at the curling edges.
        float density = clamp(dark * (1.08 + whirl * .37 + .084 * edge), 0., 1.);
        tint = mix(tint, vec3(.028, .024, .037), density);
        gl_FragColor = vec4(tint * shade, opacity);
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
  scene.add(mesh)
  hazeFor(scene).add(mesh)
  return { mesh, centre, curl, soot }
}

/** The town's outlines come from opaque depth. Attenuate them through
 * the same plumes that obscured the colour. Share the position buffers
 * with the main pass and paint straight into its single-channel ink map. */
export class Haze {
  private readonly scene = new THREE.Scene()
  private readonly clouds = new Map<THREE.Mesh, THREE.Mesh>()
  private readonly depth = { value: null as THREE.Texture | null }
  private readonly nib = { value: new THREE.Vector2() }
  readonly material = new THREE.ShaderMaterial({
    uniforms: { uGrain: surfaceUniforms.uGrain, street: this.depth, nib: this.nib },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      varying vec2 point, noiseAt;
      varying float fade;
      uniform sampler2D uGrain;
      uniform highp sampler2D street;
      uniform vec2 nib;
      void main() {
        // The pen straddles a silhouette. Both sides of its stroke
        // belong to the nearest surface among the same five samples.
        vec2 uv = gl_FragCoord.xy / vec2(textureSize(street, 0));
        float front = texture2D(street, uv).r;
        for (int i = 0; i < 2; i++) {
          vec2 o = i == 0 ? vec2(nib.x, 0.) : vec2(0., nib.y);
          front = min(front, min(texture2D(street, uv + o).r, texture2D(street, uv - o).r));
        }
        if (gl_FragCoord.z > front) discard;
${DENSITY}
        gl_FragColor = vec4(0., 0., 0., opacity);
      }`,
  })

  add(cloud: THREE.Mesh): void {
    const copy = new THREE.Mesh(cloud.geometry, this.material)
    copy.frustumCulled = false
    this.scene.add(copy)
    this.clouds.set(cloud, copy)
  }

  draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera, depth: THREE.DepthTexture, nib: THREE.Vector2): void {
    let visible = false
    for (const [cloud, copy] of this.clouds) {
      copy.visible = cloud.visible && camera.layers.test(cloud.layers)
      visible ||= copy.visible
    }
    if (!visible) return
    const clear = renderer.autoClear
    this.depth.value = depth
    this.nib.value = nib
    renderer.autoClear = false
    try { renderer.render(this.scene, camera) } finally { renderer.autoClear = clear }
  }
}

const veils = new WeakMap<THREE.Scene, Haze>()
export function hazeFor(scene: THREE.Scene): Haze {
  let haze = veils.get(scene)
  if (!haze) veils.set(scene, haze = new Haze())
  return haze
}
