import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { hazeFor, type Haze } from './vapour.ts'

/** Covers the whole picture. */
export const FLAT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'

const DIST = 'uniform float near, far; float dist(vec2 uv) { float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }'

/** Outlines: how far the middle sits off the line between opposite neighbours, relative to how steep that line is. */
const PEN = /* glsl */ `
  varying vec2 vUv; uniform highp sampler2D tDepth; uniform vec2 nib; uniform float mist; ${DIST}
  void main() {
    float z = dist(vUv), line = 0.; if (z > mist) { gl_FragColor = vec4(0.); return; }
    for (int i = 0; i < 2; i++) {
      vec2 o = i == 0 ? vec2(nib.x, 0.) : vec2(0., nib.y);
      float a = dist(vUv + o), b = dist(vUv - o), bendy = abs(a + b - 2. * z) / z, steep = min(abs(a - z), abs(b - z)) / z;
      line = max(line, smoothstep(.012, .05, bendy - steep * .9));
    }
    gl_FragColor = vec4(line * (1. - smoothstep(mist * .2, mist, z)) * .9);
  }`

/** Red, green and blue: whatever is bright enough to glow. Alpha: how much light gets into the corner that this is. */
const LOOK = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform vec2 texel, slope; uniform float mist, glows; ${DIST}
  vec3 spot(vec2 uv, float z) { return vec3((uv * 2. - 1.) * slope * z, -z); }
  // the middle of a dot: right on the line between two of them it could be either, and then flat ground gets stripes
  vec2 snap(vec2 uv) { return (floor(uv / texel) + .5) * texel; }
  void main() {
    vec3 c = vec3(0.);
    if (glows > 0.) {
      for (int i = 0; i < 4; i++) c += min(texture2D(tDiffuse, vUv + texel * glows * vec2(i % 2 == 0 ? -.25 : .25, i < 2 ? -.25 : .25)).rgb, 6.);
      c *= .25; c *= smoothstep(.95, 1.25, dot(c, vec3(.2126, .7152, .0722)));
    }
    float open = 1.;
    #if TAPS > 0
    vec2 here = snap(vUv + texel * .25); float z = dist(here);
    float reach = mist * .8;
    if (z < reach) {
      // the flatter of the two sides says which way this faces, or every outline would be a corner
      vec3 p = spot(here, z); vec2 dx = vec2(texel.x, 0.), dy = vec2(0., texel.y);
      float l = dist(here - dx), r = dist(here + dx), b = dist(here - dy), t = dist(here + dy);
      vec3 ax = abs(l - z) < abs(r - z) ? p - spot(here - dx, l) : spot(here + dx, r) - p, ay = abs(b - z) < abs(t - z) ? p - spot(here - dy, b) : spot(here + dy, t) - p;
      vec3 n = normalize(cross(ax, ay));
      // sixteen different turns, that a blur of four by four puts back together
      ivec2 at = ivec2(gl_FragCoord.xy) & 3; float turn = float((at.x * 5 + at.y * 11 + (at.x ^ at.y) * 6) & 15) / 16.;
      vec2 span = min(vec2(WIDE * .5) / (slope * z), vec2(.16) / vec2(slope.x / slope.y, 1.)); float dark = 0.;
      for (int i = 0; i < TAPS; i++) {
        float k = (float(i) + turn * .9 + .1) / float(TAPS), a = (float(i) * .618 + turn) * 6.2832; vec2 uv = snap(here + vec2(cos(a), sin(a)) * span * k);
        vec3 v = spot(uv, dist(uv)) - p; float d = length(v) + 1e-4;
        dark += max(0., dot(v, n) / d - .12 - z * .0015) * max(0., 1. - d / WIDE);
      }
      open = 1. - min(1., dark * 2. / float(TAPS)) * (1. - smoothstep(reach * .4, reach, z));
    }
    #endif
    gl_FragColor = vec4(c, open);
  }`

/** Five sizes of the same bright spots on top of each other. The wide ones count for more. */
const SPREAD = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 texel;
  void main() {
    vec3 c = vec3(0.);
    for (int l = 1; l < 6; l++) {
      vec2 o = texel * exp2(float(l)); float lod = float(l); vec3 s = textureLod(tDiffuse, vUv, lod).rgb * 4.;
      for (int i = 0; i < 4; i++) { vec2 e = i < 2 ? vec2(i == 0 ? -1. : 1., 0.) : vec2(0., i == 2 ? -1. : 1.); s += textureLod(tDiffuse, vUv + o * e, lod).rgb * 2. + textureLod(tDiffuse, vUv + o * (e + e.yx * vec2(1., -1.)), lod).rgb; }
      c += s / 16. * (.38 + .08 * lod);
    }
    gl_FragColor = vec4(c, 1.);
  }`

/** Exactly four by four, one of each turn: nothing is left of the pattern. */
const MELT = 'varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 texel; void main(){ float o = 0.; for (int i = 0; i < 4; i++) o += texture2D(tDiffuse, vUv + texel * vec2(i % 2 == 0 ? -1.5 : .5, i < 2 ? -1.5 : .5)).a; gl_FragColor = vec4(o * .25); }'

const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number | string> = {}): { quad: FullScreenQuad; material: THREE.ShaderMaterial } => {
  const material = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false })
  return { quad: new FullScreenQuad(material), material }
}

/**
 * Everything that is drawn over the picture afterwards. Outlines are as sharp as the picture is. Glow and the shade in
 * corners cost next to nothing: both are soft, so both come out of one small picture, and all the
 * blurring happens in even smaller ones.
 */
export class Soft {
  readonly ink = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, depthBuffer: false })
  /** Bright spots, and the shade in alpha. */
  readonly small = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  readonly glow = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  /** The shade without the pattern it was worked out in. */
  readonly shade = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, depthBuffer: false })
  private readonly seen = { tDiffuse: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null }, texel: { value: new THREE.Vector2() }, slope: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 1000 }, nib: { value: new THREE.Vector2() }, mist: { value: 110 }, glows: { value: 0 } }
  private readonly pen = quad(PEN, this.seen)
  private readonly look = quad(LOOK, this.seen, { TAPS: 0, WIDE: '1.4' })
  private readonly spread = quad(SPREAD, { tDiffuse: { value: this.small.texture }, texel: { value: new THREE.Vector2() } })
  private readonly melt = quad(MELT, { tDiffuse: { value: this.small.texture }, texel: { value: new THREE.Vector2() } })
  private readonly haze: Haze
  readonly materials: readonly THREE.Material[]
  private share = 4
  private glows = true

  constructor(scene: THREE.Scene) {
    this.haze = hazeFor(scene)
    this.materials = [this.pen, this.look, this.spread, this.melt, this.haze].map(q => q.material)
  }

  /** `share`: how many times smaller than the real picture. `taps`: how many places to look for whatever is in the way of the light. */
  set(share: number, taps: number, glows: boolean): void {
    this.share = share
    this.glows = glows
    if (this.look.material.defines.TAPS === taps) return
    this.look.material.defines.TAPS = taps
    this.look.material.needsUpdate = true
  }
  /** `ratio`: dots of the picture for every dot of the page. The pen is as wide as those are. */
  size(w: number, h: number, ratio: number): void {
    const a = Math.max(1, Math.ceil(w / this.share)), b = Math.max(1, Math.ceil(h / this.share))
    this.ink.setSize(w, h)
    this.small.setSize(a, b)
    this.glow.setSize(Math.max(1, Math.ceil(w / 8)), Math.max(1, Math.ceil(h / 8)))
    this.seen.texel.value.set(1 / w, 1 / h)
    this.seen.nib.value.set(.9 * ratio / w, 1.02 * ratio / h)
    this.shade.setSize(a, b)
    for (const { material } of [this.spread, this.melt]) material.uniforms.texel?.value.set(1 / a, 1 / b)
  }
  draw(renderer: THREE.WebGLRenderer, from: THREE.WebGLRenderTarget, camera: THREE.PerspectiveCamera, mist: number): void {
    const u = this.seen, { glows } = this, tall = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom
    u.tDiffuse.value = from.texture
    u.tDepth.value = from.depthTexture
    u.near.value = camera.near
    u.far.value = camera.far
    u.slope.value.set(tall * camera.aspect, tall)
    u.mist.value = mist
    u.glows.value = glows ? this.share : 0
    this.small.texture.generateMipmaps = glows
    renderer.setRenderTarget(this.ink)
    this.pen.quad.render(renderer)
    if (from.depthTexture) this.haze.draw(renderer, camera, from.depthTexture, u.nib.value)
    if (!glows && !this.look.material.defines.TAPS) return
    renderer.setRenderTarget(this.small)
    this.look.quad.render(renderer)
    if (this.look.material.defines.TAPS) {
      renderer.setRenderTarget(this.shade)
      this.melt.quad.render(renderer)
    }
    if (!glows) return
    renderer.setRenderTarget(this.glow)
    this.spread.quad.render(renderer)
  }
}
