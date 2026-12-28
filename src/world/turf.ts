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
export function sward(plants: Tuft[]) {
  const pixels = new Uint8Array(2 * W * H)
  for (const { x, z, size, gold } of plants) {
    const u = x * UNIT + W / 2 - .5, v = (z - STUDIO.z) * UNIT + H / 2 - .5
    const r = .98 + size * 1.17, xx = Math.ceil(u + r), yy = Math.ceil(v + r)
    for (let j = Math.floor(v - r); j <= yy; ++j) for (let i = Math.floor(u - r); i <= xx; ++i) {
      const k = ((i - u) ** 2 + (j - v) ** 2) / (r * r)
      if (k >= 1) continue
      const at = 2 * (i + j * W), weight = 1 - k
      const density = Math.round((1 - weight) * pixels[at]! + weight * 255)
      pixels[at] = density
      pixels[at + 1] = Math.round((1 - weight) * pixels[at + 1]! + weight * gold * 255)
    }
  }
  const t = new THREE.DataTexture(pixels, W, H, THREE.RGFormat)
  t.generateMipmaps = t.needsUpdate = true
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

export function turf(scene: THREE.Scene, plants: Tuft[]): void {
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
        vec2 growth = texture2D(roots, fieldUV).rg;
        float close = 1. - smoothstep(9., 34., length(vViewPosition));
        vec3 bed = vec3(.84,.94,.48) * (1. - .42 * close);
        vec3 cut = mix(vec3(1.), bed, growth.r) + growth.g * vec3(.87,.27,.054);
        diffuseColor.rgb *= mix(cut, vec3(1.), uSnow);
        #include <roughnessmap_fragment>
      `)
  }
  mesh.material = m
  scene.add(mesh)
}
