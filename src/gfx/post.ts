import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { breathe } from '../core/breathe.ts'
import { clamp } from '../core/math.ts'
import { LAYER } from './layers.ts'
import { REFLECTIONS } from './rain.ts'
import { busy, kind, Rehearsal } from './rehearsal.ts'
import { SIGHT } from './sight.ts'
import { FLAT, Soft } from './soft.ts'
import { hurry, peep, surfaceUniforms } from './surface.ts'
import { SCALED, TIERS, type Quality, type Tier } from './tier.ts'

const FINISH = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null }, tInk: { value: null as THREE.Texture | null }, stride: { value: new THREE.Vector2() },
    ink: { value: new THREE.Color(0x1b1d3a) }, rush: { value: 0 }, punch: { value: 0 },
    tBody: { value: null as THREE.Texture | null }, tBodyZ: { value: null as THREE.Texture | null }, tStreetZ: { value: null as THREE.Texture | null }, reveal: { value: 0 },
    tPeople: { value: null as THREE.Texture | null }, tPeopleZ: { value: null as THREE.Texture | null }, passing: { value: false },
    tSoft: { value: null as THREE.Texture | null }, tGlow: { value: null as THREE.Texture | null }, grid: { value: new THREE.Vector2() }, glow: { value: 0 }, shade: { value: 0 },
    worldFromClip: { value: new THREE.Matrix4() }, streetUp: { value: new THREE.Vector4() }, streetEye: { value: new THREE.Vector3() },
    uRoads: { value: null as THREE.Texture | null }, roadGrain: { value: null as THREE.Texture | null }, reflecting: { value: 0 },
  },
  vertexShader: FLAT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tDiffuse, tInk, tSoft, tGlow; uniform vec2 stride, grid; uniform float rush, punch, glow, shade; uniform vec3 ink;
    uniform sampler2D tBody; uniform highp sampler2D tBodyZ, tStreetZ; uniform float reveal;
    uniform sampler2D tPeople; uniform highp sampler2D tPeopleZ; uniform bool passing;
    ${REFLECTIONS}
    // Only shade the nearest piece of clothing. The frame of the door
    // can still pass between a person and the lens.
    void silhouette(inout vec3 c, inout float depth, sampler2D colour, highp sampler2D zMap, float opacity) {
      float z = texture2D(zMap, vUv).r;
      if (z >= depth) return;
      depth = z;
      vec4 body = texture2D(colour, vUv);
      float edge = 0.;
      for (int i = 0; i < 2; i++) {
        vec2 o = i == 0 ? vec2(stride.x, 0.) : vec2(0., stride.y);
        float bend = abs(texture2D(zMap, vUv + o).r + texture2D(zMap, vUv - o).r - 2. * z);
        edge = max(edge, smoothstep(.012, .05, bend / max(.0001, 1. - z)));
      }
      c = mix(c, mix(body.rgb, body.rgb * ink * 2.2, edge * .8), opacity * body.a);
    }
    void main() {
      vec2 mid = vUv - .5; float r = length(mid); vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (reflecting > .5) c = wetRoad(c);
      if (rush > .01) { for (int i = 1; i < 9; i++) c += texture2D(tDiffuse, .5 + mid * (1. - rush * .0036 * float(i) * smoothstep(.18, .62, r))).rgb; c /= 9.; }
      // half a dot over, because it was blurred half a dot the other way
      if (shade > 0.) c *= mix(vec3(.2, .13, .3), vec3(1.), pow(texture2D(tSoft, vUv + grid * .5).r, shade));
      if (glow > 0.) c += texture2D(tGlow, vUv).rgb * glow;
      // twice between four dots each, or the pen would leave stairs
      float line = .5 * (texture2D(tInk, vUv + stride * .5).r + texture2D(tInk, vUv - stride * .5).r);
      c = mix(c, c * ink * 2.2, line);
      if (reveal > 0. || passing) {
        float depth = texture2D(tStreetZ, vUv).r;
        if (reveal > 0.) silhouette(c, depth, tBody, tBodyZ, reveal);
        if (passing) silhouette(c, depth, tPeople, tPeopleZ, 1.);
      }
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, 1.19);
      c = mix(c * vec3(1.04, 1.02, 1.1) + vec3(.008, .005, .012), c * vec3(1.035, 1., .95), smoothstep(.03, .5, l));
      c *= 1. - smoothstep(.42, .95, r) * .34; c += punch * vec3(.5, .42, .3) * (1. - r);
      if (punch > .02 && r > .23) {
        float spoke = floor(atan(mid.y, mid.x) * 48.);
        float ray = fract(sin(spoke * 83.1) * 454.2);
        c += vec3(1., .72, .26) * punch * step(.72, ray) * smoothstep(.28 + .16 * ray, .6, r);
      }
      gl_FragColor = vec4(max(c, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

function compact(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext()
  if (!(gl instanceof WebGL2RenderingContext) || !gl.getExtension('EXT_color_buffer_float')) return false
  const t = gl.createTexture(), f = gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R11F_G11F_B10F, 4, 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, f)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
  gl.deleteFramebuffer(f)
  gl.deleteTexture(t)
  renderer.resetState()
  return ok
}

/** More dots than this, and two samples each will have to do. */
const MANY = 1.3e6
/** Bytes from which something is sent to the graphics chip by itself. */
const HEAVY = 200000

/** The town, then its glow and the shade in its corners from a much smaller copy, and then everything else in one go straight to the screen. */
export class Post {
  readonly uniforms = THREE.UniformsUtils.clone(FINISH.uniforms) as typeof FINISH.uniforms
  quality: Quality = 'high'
  /** Automatic distance and shadow changes can keep the current lighting shaders. */
  shiny = true
  private readonly renderer: THREE.WebGLRenderer
  private readonly camera: THREE.PerspectiveCamera
  private readonly scene: THREE.Scene
  private readonly plain = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4) })
  private readonly body = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4) })
  private readonly people = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4) })
  private readonly opacity: () => number
  private readonly passing: () => boolean
  private readonly soft: Soft
  private readonly last: FullScreenQuad
  /** Share of the most pixels that this setting allows. */
  private sharp = 1
  private reduced = false
  /** Things left out because the machine cannot keep up even with the fewest pixels. */
  private bare = 0
  private frame = 0

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, quality: Quality, opacity: () => number, passing: () => boolean) {
    this.renderer = renderer
    this.camera = camera
    this.scene = scene
    this.soft = new Soft(scene)
    this.opacity = opacity
    this.passing = passing
    this.rehearsal = new Rehearsal(renderer, scene, camera)
    const last = new THREE.ShaderMaterial({ ...FINISH, uniforms: this.uniforms, depthTest: false, depthWrite: false })
    this.last = new FullScreenQuad(last)
    this.uniforms.tInk.value = this.soft.ink.texture
    this.uniforms.tDiffuse.value = this.plain.texture
    this.uniforms.tStreetZ.value = this.plain.depthTexture
    this.uniforms.tSoft.value = this.soft.shade.texture
    this.uniforms.tGlow.value = this.soft.glow.texture
    renderer.shadowMap.autoUpdate = false
    // half the memory to write and read back, where the graphics card can draw to it
    if (compact(renderer)) Object.assign(this.plain.texture, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat })
    this.setQuality(quality)
  }

  get detail(): Tier {
    return (this.reduced || this.sharp < 0.99 ? SCALED : TIERS)[this.quality]
  }
  setQuality(q: Quality, automatic = false): void {
    const shiny = automatic ? this.shiny : TIERS[q].shiny
    const other = shiny !== this.shiny, pixels = this.pixels
    this.quality = q
    this.reduced = automatic
    this.shiny = shiny
    this.changes++
    const [most, least] = this.range
    this.sharp = automatic ? clamp(pixels / most, least / most) : 1
    this.bare = 0
    hurry(!shiny)
    // Whatever was rehearsed is still good while the lighting stays the same.
    if (this.warmed && other) this.rehearsal.start()
    this.dress()
    this.resize()
  }
  private dress(): void {
    const { shade, glow } = this.detail, corners = this.bare < 2
    this.uniforms.shade.value = corners ? shade.strength : 0
    this.uniforms.glow.value = this.bare < 3 ? glow : 0
    this.soft.set(shade.share, corners ? shade.taps : 0, this.uniforms.glow.value > 0)
  }
  /** Leave something out: smooth edges, then the shade in corners, then the glow. False when there is nothing left to leave out. */
  strip(): boolean {
    if (this.bare > 2) return false
    this.bare++
    this.dress()
    this.resize()
    return true
  }

  /** Build the shaders and hand over the corners before anyone is looking. All of that at once is most of a second on a phone, and somebody may be at the menu. */
  async warm(): Promise<void> {
    const { renderer, scene, camera, plain, changes } = this, kinds = new Map<string, THREE.Object3D>(), heavy = new Map<THREE.BufferAttribute, boolean>()
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line)) return
      const { material, geometry } = o as THREE.Mesh
      for (const m of [material].flat()) kinds.set([m.uuid, kind(o), o.receiveShadow].join(), o)
      if (!o.layers.test(camera.layers)) return
      for (const a of [...Object.values(geometry.attributes), geometry.index]) if (a instanceof THREE.BufferAttribute && a.array.byteLength > HEAVY) heavy.set(a, a === geometry.index)
    })
    await breathe()
    // for the target they will be drawn to, or they would be built twice
    const begin = async (o: THREE.Object3D, target: THREE.WebGLRenderTarget | null, among?: THREE.Scene): Promise<void> => {
      renderer.setRenderTarget(target)
      renderer.compile(o, camera, among)
      renderer.setRenderTarget(null)
      await breathe()
    }
    // everything over the whole picture as well, or the first picture would do those one after the other. Not as part of the town: that has lights and fog, and so other shaders
    const sheet = new THREE.BufferGeometry()
    for (const [k, n] of [['position', 3], ['uv', 2]] as const) sheet.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), n))
    await begin(new THREE.Mesh(sheet, this.last.material), null)
    for (const m of this.soft.materials) await begin(new THREE.Mesh(sheet, m), plain)
    for (const o of kinds.values()) await begin(o, plain, scene)
    const ordinary = [...renderer.info.programs ?? []], needed = new Set(ordinary)
    // nobody has to wait for the holes
    peep(true)
    for (const o of kinds.values()) await begin(o, plain, scene)
    peep(false)
    while (busy(renderer, needed)) await new Promise((next) => setTimeout(next, 10))
    // Three looks up uniforms on first use. Resolve the street materials
    // here so looking down from the roof does not defer that to the first drive.
    for (const program of ordinary) {
      if (renderer.info.programs?.includes(program)) program.getUniforms()
      await breathe()
    }
    // drawing nothing with it is the only way to have three send it off
    const stage = new THREE.Scene(), dot = new THREE.WebGLRenderTarget(1, 1), paint = new THREE.MeshBasicMaterial()
    for (const [a, index] of heavy) {
      const g = new THREE.BufferGeometry().setAttribute('position', index ? new THREE.BufferAttribute(new Float32Array(3), 3) : a), o = new THREE.Mesh(g, paint)
      if (index) g.setIndex(a)
      g.setDrawRange(0, 0)
      // or it would be measured first, millions of corners and all
      g.boundingSphere = new THREE.Sphere()
      o.frustumCulled = false
      stage.add(o)
      renderer.setRenderTarget(dot)
      renderer.render(stage, camera)
      renderer.setRenderTarget(null)
      stage.remove(o)
      await breathe()
    }
    dot.dispose()
    paint.dispose()
    // somebody was in the settings meanwhile
    if (this.changes !== changes) return this.warm()
    this.warmed = true
    this.rehearsal.start()
  }
  private readonly rehearsal: Rehearsal
  private warmed = false
  /** Of the quality. */
  private changes = 0

  resize(): void {
    const w = innerWidth, h = innerHeight, tier = this.detail
    const ratio = this.range[0] * this.sharp
    // CSS sizes the stage. Asking separately for a ratio and a size
    // would allocate the canvas twice on each change of resolution.
    this.renderer.setDrawingBufferSize(w, h, ratio)
    const across = Math.floor(w * ratio), down = Math.floor(h * ratio), samples = this.bare ? 0 : across * down > MANY ? tier.smoothing[1] : tier.smoothing[0]
    if (this.plain.samples !== samples) {
      this.plain.samples = samples
      this.plain.dispose()
    }
    this.plain.setSize(across, down)
    this.soft.size(across, down, ratio)
    this.uniforms.grid.value.set(1 / this.soft.small.width, 1 / this.soft.small.height)
    this.uniforms.stride.value.set(1 / across, 1 / down)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.blank = true
  }

  /** Dots for every dot of the page, at best and at worst. A page can be wider than the screen it is on, and then most of them would be thrown away again. */
  private get range(): readonly [most: number, least: number] {
    const { pixels, dots } = TIERS[this.quality], real = Math.min(1, Math.max(screen.width, screen.height) / Math.max(innerWidth, innerHeight) || 1)
    const area = innerWidth * innerHeight
    const most = Math.min(devicePixelRatio * real, pixels[0] * real, Math.sqrt((dots * 1e6) / area))
    // At 1080p and 1x the old minimum was already the maximum. Keep
    // smaller windows crisp, and give large ones room for a trial.
    const least = Math.max(0.76 * Math.min(real, most), Math.sqrt(1.2e6 / area))
    return [most, Math.min(pixels[1] * real, least)]
  }
  /** Fewer pixels, or more, within reason. Returns how many times as many there are now. */
  sharpen(k: number): number {
    const [most, least] = this.range, floor = Math.min(1, least / most)
    const next = clamp(this.sharp * k, floor), by = next / this.sharp
    if (Math.abs(by - 1) < 0.01) return 1
    this.sharp = next
    this.dress()
    this.resize()
    return by
  }
  get pixels(): number {
    return this.renderer.getPixelRatio()
  }

  /** A canvas that changes size goes blank, and has to be drawn again at once. */
  blank = true

  /** `calm`: nobody would notice if this one took a moment longer. */
  render(_dt: number, calm = false): void {
    this.blank = false
    const { renderer, camera, scene } = this
    // the sun is in no hurry, unless somebody can see where it has not been. Whoever else asks for a new map gets it for the sun and the camera of now
    camera.updateMatrixWorld()
    const u = this.uniforms
    u.reflecting.value = surfaceUniforms.uWet.value > .8 && this.quality !== 'low' && !this.bare && camera.position.y > .14 ? 1 : 0
    if (u.reflecting.value) {
      u.uRoads.value = surfaceUniforms.uRoads.value
      u.roadGrain.value = surfaceUniforms.uGrain.value
      u.streetEye.value.copy(camera.position)
      u.worldFromClip.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
      u.streetUp.value.set(0, camera.position.y * 2 - .04, 0, 0).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
      u.streetUp.value.z -= camera.projectionMatrix.elements[14]
    }
    if (this.frame % this.detail.shadow.every === 0 || renderer.shadowMap.needsUpdate || SIGHT.lost(camera)) {
      // A cut already paid for a fresh map. Count from here even when it came early.
      this.frame = 0
      SIGHT.take(camera)
      renderer.shadowMap.needsUpdate = true
    }
    this.frame++
    renderer.getDrawingBufferSize(surfaceUniforms.uFrame.value)
    peep(surfaceUniforms.uPeep.value.z > 0)
    renderer.setRenderTarget(this.plain)
    const extra = calm && !this.rehearsal.over
    let drawn = false
    try {
      if (extra) this.rehearsal.enter()
      renderer.render(scene, camera)
      drawn = true
    } finally {
      // whatever happened, nobody stays behind in the town
      if (extra) this.rehearsal.leave(drawn)
    }
    this.soft.draw(renderer, this.plain, camera, scene.fog instanceof THREE.Fog ? Math.min(110, scene.fog.far * 0.7) : 110)
    // The player and a passer-by can both be fading during a turn.
    // Share one target unless the two silhouettes actually overlap in time.
    const opacity = this.opacity()
    u.reveal.value = opacity > 0 && opacity < 1 ? opacity : 0
    u.passing.value = this.passing()
    if (u.reveal.value || u.passing.value) {
      const mask = camera.layers.mask, auto = scene.matrixWorldAutoUpdate
      const paint = (layer: number, target: THREE.WebGLRenderTarget) => {
        target.setSize(this.plain.width, this.plain.height)
        renderer.setRenderTarget(target)
        camera.layers.set(layer)
        renderer.render(scene, camera)
      }
      scene.matrixWorldAutoUpdate = false
      try {
        if (u.reveal.value) {
          paint(LAYER.portrait, this.body)
          u.tBody.value = this.body.texture
          u.tBodyZ.value = this.body.depthTexture
        }
        if (u.passing.value) {
          const target = u.reveal.value ? this.people : this.body
          paint(LAYER.foreground, target)
          u.tPeople.value = target.texture
          u.tPeopleZ.value = target.depthTexture
        }
      } finally {
        scene.matrixWorldAutoUpdate = auto
        camera.layers.mask = mask
      }
    }
    renderer.setRenderTarget(null)
    this.last.render(renderer)
  }
}
