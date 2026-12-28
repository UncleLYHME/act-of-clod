import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, variant } from '../gfx/surface.ts'
import { STUDIO } from './layout.ts'
import type { Tuft } from './verge.ts'

// Four samples across a metre. The texture covers the whole studio,
// including the narrow verges in the curved corners of the boulevard.
const UNIT = 4
const span = (radius: number) => Math.ceil((radius + 3) * 2 * UNIT / 32) * 32
const W = span(STUDIO.rx), H = span(STUDIO.rz)

/** The patch under each clump is always there, even when the real
 * leaves are too small to see. The darker centre meets the roots. */
function sward(plants: Tuft[]) {
  const pixels = new Uint8Array(4 * W * H)
  for (const { x, z, size, gold } of plants) {
    const u = x * UNIT + W / 2 - .5, v = (z - STUDIO.z) * UNIT + H / 2 - .5
    const r = .98 + size * 1.17, xx = Math.ceil(u + r), yy = Math.ceil(v + r)
    for (let j = Math.floor(v - r); j <= yy; ++j) for (let i = Math.floor(u - r); i <= xx; ++i) {
      const k = ((i - u) ** 2 + (j - v) ** 2) / (r * r)
      if (k >= 1) continue
      const at = 4 * (i + j * W), weight = 1 - k
      const density = Math.round((1 - weight) * pixels[at]! + weight * 255)
      pixels[at] = density
      pixels[at + 1] = Math.round((1 - weight) * pixels[at + 1]! + weight * gold * 255)
    }
  }
  const t = new THREE.DataTexture(pixels, W, H)
  t.generateMipmaps = t.needsUpdate = true
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

/** Blue holds how much of the pixel the blade crossed. Alpha holds
 * the direction in which the roller laid the stubble. Keep the two
 * original colours intact so a restart can put the meadow back. */
export class Stripes {
  private readonly map: THREE.DataTexture
  private readonly changed = new Set<number>()
  private partial = false

  constructor(map: THREE.DataTexture) {
    this.map = map
    map.onUpdate = () => { this.partial = true }
  }

  roll(x: number, z: number, direction: number): void {
    const t = this.map, data = t.image.data as Uint8Array
    const u = x * UNIT + W / 2 - .5, v = (z - STUDIO.z) * UNIT + H / 2 - .5
    const shade = Math.round(127 + 125 * Math.cos(direction - .43))
    let touched = false
    for (let j = Math.max(0, Math.floor(v) - 1); j < H && j <= v + 1.86; ++j) {
      for (let i = Math.max(0, Math.floor(u) - 1); i < W && i <= u + 1.86; ++i) {
        const at = 4 * (i + j * W)
        const blade = Math.round(255 * (1 - THREE.MathUtils.smoothstep(Math.hypot(i - u, j - v), .82, 1.86)))
        if (!data[at] || !blade || (blade <= data[at + 2]! && (blade < 245 || data[at + 3] === shade))) continue
        data[at + 2] = blade
        data[at + 3] = shade
        this.changed.add(at)
        if (this.partial) t.addUpdateRange(at, 4)
        touched = true
      }
    }
    if (touched) t.needsUpdate = true
  }

  reset(): void {
    if (!this.changed.size) return
    const t = this.map, data = t.image.data as Uint8Array
    for (const at of this.changed) data[at + 2] = data[at + 3] = 0
    this.changed.clear()
    t.clearUpdateRanges()
    this.partial = false
    t.needsUpdate = true
  }
}

export function turf(scene: THREE.Scene, plants: Tuft[]): Stripes {
  const mesh = new Batch().box(2 * STUDIO.rx + 4, .5, 2 * STUDIO.rz + 4, 0, -.27, STUDIO.z, 0x73875a, LOOK.grass, 0).mesh(false)
  const m = variant(true), standard = m.onBeforeCompile, roots = sward(plants)
  m.customProgramCacheKey = () => 'clod-sward'
  m.onBeforeCompile = (s, renderer) => {
    standard.call(m, s, renderer)
    s.uniforms.roots = { value: roots }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D roots;')
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        vec2 fieldUV = (vLP.xz - vec2(0., ${STUDIO.z.toFixed(2)})) * vec2(${UNIT / W},${UNIT / H}) + .5;
        vec4 growth = texture2D(roots, fieldUV);
        float close = 1. - smoothstep(9., 34., length(vViewPosition));
        vec3 bed = vec3(.84,.94,.48) * (1. - .42 * close);
        vec3 cut = mix(vec3(1.), bed, growth.r) + growth.g * vec3(.87,.27,.054);
        vec3 stubble = mix(vec3(.82,.94,.64), vec3(1.18,1.27,.81), growth.a);
        cut = mix(cut, stubble, growth.b * smoothstep(.015,.35,growth.r));
        diffuseColor.rgb *= mix(cut, vec3(1.), uSnow);
        #include <roughnessmap_fragment>
      `)
  }
  mesh.material = m
  scene.add(mesh)
  return new Stripes(roots)
}
