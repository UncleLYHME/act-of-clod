import * as THREE from 'three'
import { surfaceUniforms } from '../../gfx/surface.ts'
import type { Patch } from './spill.ts'

const GRID = 320, WIDTH = 20, PPM = GRID / WIDTH

/** Combine all the drops before drawing. A bend, junction or puddle
 * has one reflective edge and never a stack of dark circles. */
export class TrailPaint {
  private readonly pixels = new Uint8Array(GRID * GRID * 2)
  private readonly field = new THREE.DataTexture(this.pixels, GRID, GRID, THREE.RGFormat)
  readonly mesh: THREE.Mesh

  private readonly x0: number
  private readonly z0: number

  constructor(y: number, centre: { x: number; z: number }) {
    this.x0 = centre.x - WIDTH / 2
    this.z0 = centre.z - WIDTH / 2
    this.field.minFilter = this.field.magFilter = THREE.LinearFilter
    const { uLit, uGrain } = surfaceUniforms
    const material = new THREE.ShaderMaterial({
      uniforms: { field: { value: this.field }, base: { value: new THREE.Vector2(this.x0, this.z0) }, uLit, uGrain },
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetUnits: -1,
      vertexShader: /* glsl */ `
        varying vec3 spot;
        void main() {
          spot = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D field, uGrain;
        uniform vec2 base;
        uniform float uLit;
        varying vec3 spot;
        void main() {
          vec2 f = texture2D(field, (spot.xz - base) / ${WIDTH}.).rg;
          if (max(f.r, f.g) < .04) discard;
          vec3 eye = normalize(cameraPosition - spot);
          vec3 grain = texture2D(uGrain, spot.xz * .71).rgb;
          vec2 pool = f - .5 + (grain.g - .5) * .21;
          float w = max(.036, fwidth(pool.r) * .6);
          float wet = smoothstep(-w, w, pool.r);
          float ash = smoothstep(-.41, .25, pool.g + .34 * (grain.r - .5));
          // A film of colour around the lip, broken by the grit of the road.
          float angle = .39 * dot(eye.xz,vec2(.7,.45)) + .48 * grain.b + .24 * grain.g;
          float line = smoothstep(.15, .87, cos(angle * 23. + 3. * pool.r));
          float rim = 1. - smoothstep(.03, .265, abs(pool.r - .127));
          vec3 tint = mix(vec3(.158, .068, .18), vec3(.035, .295, .32), line);
          vec3 film = vec3(.009,.012,.026) + tint * (.135 + rim * .88);
          float glint = smoothstep(.89, .98, sin(33. * angle + 2. * eye.y));
          film += vec3(.44,.52,.57) * glint * (.114 + rim * .54);
          vec3 colour = mix(vec3(.026,.018,.022) * (.42 + grain.b), film, wet);
          float dim = mix(1., .35, smoothstep(1.4, 2.5, uLit));
          gl_FragColor = vec4(colour * dim, max(wet * .96, ash * .74));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material)
    this.mesh.position.y = y
    this.mesh.visible = false
    this.mesh.raycast = () => {}
  }

  update(patches: readonly Patch[]): void {
    this.mesh.visible = !!patches.length
    if (!patches.length) return
    const { x0, z0 } = this
    this.pixels.fill(0)
    let left = GRID, top = GRID, right = 0, bottom = 0
    for (const p of patches) {
      const x = (p.at.x - x0) * PPM - .5, z = (p.at.z - z0) * PPM - .5
      const r = p.radius * PPM, spread = r + 2
      const x1 = Math.max(0, Math.floor(x - spread)), x2 = Math.min(GRID - 1, Math.ceil(x + spread))
      const z1 = Math.max(0, Math.floor(z - spread)), z2 = Math.min(GRID - 1, Math.ceil(z + spread))
      left = Math.min(left, x1)
      top = Math.min(top, z1)
      right = Math.max(right, x2 + 1)
      bottom = Math.max(bottom, z2 + 1)
      for (let j = z1; j <= z2; ++j) for (let i = x1; i <= x2; ++i) {
        const k = 2 * (j * GRID + i) + (p.started ? 1 : 0)
        const depth = r - Math.sqrt((x - i) ** 2 + (z - j) ** 2)
        this.pixels[k] = Math.max(this.pixels[k]!, Math.min(255, 128 + depth * 69))
      }
    }
    this.field.needsUpdate = true
    // Restrict the fragment work to the part of the bay that got wet.
    this.mesh.position.x = x0 + (left + right) / (2 * PPM)
    this.mesh.position.z = z0 + (top + bottom) / (2 * PPM)
    this.mesh.scale.set((right - left) / PPM, 1, (bottom - top) / PPM)
  }
}
