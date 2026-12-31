import * as THREE from 'three'
import type { TimeId, WeatherId } from '../rules/conditions.ts'
import { terrain } from '../world/city/terrain.ts'
import { surfaceUniforms } from './surface.ts'
import { LAYER } from './layers.ts'

/** Which way the studio lamp is. It moves with the time of day, so ask every time. */
export const SUN = new THREE.Vector3(-0.52, 0.56, 0.5).normalize()
const TOP = surfaceUniforms.uTop.value, MID = surfaceUniforms.uMid.value, HORIZON = surfaceUniforms.uHorizon.value, WARM = new THREE.Color()

/** Paint and lamps for one time of day. `beam` is the lamp, `above` and `below` the light that comes from everywhere, `lit` how much the windows glow. */
interface Hour { top: number; mid: number; horizon: number; warm: number; haze: number; sun: readonly [number, number, number]; beam: number; power: number; above: number; below: number; fill: number; lit: number; dim: number }
const HOURS: Record<TimeId, Hour> = {
  morning: { top: 0x5a9fdc, mid: 0xa9d6ea, horizon: 0xffe9cf, warm: 0xfff0c4, haze: 0xf3e2d4, sun: [0.76, 0.42, 0.26], beam: 0xfff0d2, power: 3.3, above: 0xdce8f6, below: 0xc9ab94, fill: 1.05, lit: 1, dim: 1 },
  day: { top: 0x216ac1, mid: 0x79c9ef, horizon: 0xffdfbe, warm: 0xffdfae, haze: 0xe4d6cb, sun: [-0.52, 0.56, 0.5], beam: 0xffe2b4, power: 3.85, above: 0xb9d6fa, below: 0xce9579, fill: 0.94, lit: 1, dim: 1 },
  sunset: { top: 0x3f4f9a, mid: 0xd97f86, horizon: 0xffa857, warm: 0xff9c4a, haze: 0xec9c80, sun: [-0.5, 0.3, -0.72], beam: 0xff9d57, power: 3.6, above: 0xc6a4c8, below: 0xb87860, fill: 1.15, lit: 1.5, dim: 0.75 },
  night: { top: 0x0b1236, mid: 0x1d2d66, horizon: 0x4c4384, warm: 0xc2d2ff, haze: 0x34346a, sun: [0.44, 0.6, -0.56], beam: 0xa9bdff, power: 1.15, above: 0x6474b8, below: 0x413a66, fill: 1, lit: 2.5, dim: 0.13 },
}
/** `wash` is what the paint is mixed with and `much` how thoroughly. */
interface Air { wash: number; much: number; beam: number; fill: number; near: number; far: number; wet: number; snow: number }
const AIR: Record<WeatherId, Air> = {
  clear: { wash: 0, much: 0, beam: 1, fill: 1, near: 95, far: 520, wet: 0, snow: 0 },
  rain: { wash: 0x8c9bab, much: 0.8, beam: 0.22, fill: 0.95, near: 45, far: 280, wet: 1, snow: 0 },
  snow: { wash: 0xd9e2ec, much: 0.7, beam: 0.5, fill: 1.2, near: 30, far: 210, wet: 0, snow: 1 },
  fog: { wash: 0xcfd5d6, much: 0.95, beam: 0.25, fill: 1.35, near: 5, far: 64, wet: 0.4, snow: 0 },
  storm: { wash: 0x47526a, much: 0.86, beam: 0.2, fill: 0.95, near: 40, far: 240, wet: 1, snow: 0 },
}

const DOME = /* glsl */ `
uniform vec3 top, mid, horizon, warm, sun, studio; varying vec3 dir; varying vec2 panel;
uniform float fogNear, fogFar;
vec3 sky(vec3 d) {
  float h = max(d.y, 0.); vec3 c = mix(horizon, mid, smoothstep(0., .26, h)); c = mix(c, top, smoothstep(.16, .8, h));
  float s = max(dot(d, sun), 0.); return c + warm * (pow(s, 6.) * .16 + pow(s, 60.) * .3);
}
float paintDetail(vec2 p) {
  vec2 seam = abs(fract(p) - .5);
  float joint = 1. - min(smoothstep(.004, .012, seam.x), smoothstep(.008, .02, seam.y));
  return (1. - .16 * joint) * (1. + .05 * sin(p.y * 63. + sin(p.x * 18.84956) * 2.));
}`

/** The light can follow the camera. The painted plaster stays on the wall. */
const paint = (extra: string, centre = new THREE.Vector3()): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, fog: true, uniforms: {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    top: { value: TOP }, mid: { value: MID }, horizon: { value: HORIZON }, warm: { value: WARM },
    sun: { value: SUN }, centre: { value: centre }, studio: { value: centre.clone() },
  },
  vertexShader: 'uniform vec3 centre; varying vec3 dir; varying vec2 panel; void main(){ dir = position - centre; panel = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `${DOME} uniform vec3 centre; void main(){ vec3 d = normalize(dir); vec3 c = sky(d); ${extra} gl_FragColor = vec4(c, 1.); }`,
})

/** Painted plaster, with seams and brush strokes if you look closely. */
export function skyDome(geometry: THREE.BufferGeometry, centre: THREE.Vector3): THREE.Mesh {
  const origin = centre.clone()
  const m = new THREE.Mesh(geometry, paint(`
    // Distant foothills on the part of the western wall above the
    // wooden terraces. World coordinates keep the paint fixed when
    // the eye pans around a chimney or the ferry comes into view.
    vec3 wall = dir + centre, plaster = wall - studio;
    float distanceToWall = distance(wall, cameraPosition);
    if (wall.x < 122. && wall.y < 53.) {
      float arc = wall.x < 0. ? atan(plaster.z, -wall.x) * 148. :
        sign(plaster.z) * (232.478 + wall.x);
      float fall = 28. * smoothstep(36.,122.,wall.x);
      float crag = 1. - abs(fract((arc + 31.) * .0081) * 2. - 1.);
      float rock = 23. + 23. * crag + sin(arc*.17) * 2.8 + sin(arc*.39) * 1.26
        + sin(arc*.81) * .65 - fall;
      float frost = 37. + 2.76 * sin(arc*.16) + sin(arc*.78) + cos(arc*1.66) - fall;
      float fold = sin(.095 * arc + .216 * wall.y) + .54 * sin(.31 * arc - .27 * wall.y);
      vec3 blue = mix(mid, horizon, .36) * vec3(.69,.77,.86);
      vec3 ridge = mix(blue * (.86 + .12*step(0.,fold)), horizon * 1.18, step(frost,wall.y));
      if (wall.y < 24. + 4.9 * sin(.09*arc) + 1.4 * cos(.54*arc) - fall)
        ridge = blue * vec3(.58,.68,.65);
      // Fade only the painted ridge. Fog over the whole dome would
      // reveal the much lower ceiling directly above the mountain.
      float visible = 1. - smoothstep(fogNear, fogFar, distanceToWall);
      c = mix(c, ridge, visible * (1. - smoothstep(rock-.12,rock+.12,wall.y)));
    }
    c += warm * smoothstep(.994, .996, dot(d, sun)) * 3.;
    if (distanceToWall < 46.) {
      // Lay the last sheets flat before the roof wedges meet. Only a
      // high fling should reveal the paint overhead from Clod Peak.
      float roof = smoothstep(63., 79., wall.y);
      float sides = (1. - roof) * (1. - smoothstep(18., 46., distanceToWall));
      float lid = roof * (1. - smoothstep(9., 18., distanceToWall));
      if (sides > 0.) c *= mix(1., paintDetail(panel), sides);
      if (lid > 0.) c *= mix(1., paintDetail(plaster.xz / vec2(16., 7.)), lid);
    }`, origin))
  m.name = 'Painted sky'
  // Retain the original sun target for the sling. Across the river,
  // centre the sky on the eye so the sun stays round high on the trail.
  m.onBeforeRender = (_r, _s, camera) => {
    origin.x = Math.max(0, camera.position.x - 96)
    origin.y = centre.y
    origin.z = centre.z + Math.sign(camera.position.z) * Math.max(0, Math.abs(camera.position.z) - 180)
    origin.lerp(camera.position, THREE.MathUtils.smoothstep(camera.position.x, 96, 340))
  }
  m.frustumCulled = false
  return m
}

/**
 * A shadow map that only knows how deep everything is. The one three makes has a colour picture as well, as big as the
 * rest of it and painted again with every redraw, and nobody ever looks at it.
 */
function depthOnly(renderer: THREE.WebGLRenderer, size: number): THREE.WebGLRenderTarget {
  const depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType)
  depthTexture.compareFunction = THREE.LessEqualCompare
  depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter
  // three insists on a colour to begin with: the smallest there is, in case it has to stay
  const map = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture }), gl = renderer.getContext() as WebGL2RenderingContext, was = renderer.getRenderTarget()
  renderer.setRenderTarget(map)
  const colour = gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) as WebGLTexture | null
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) gl.deleteTexture(colour)
  // a browser that will not draw without one gets it back
  else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0)
  renderer.resetState()
  renderer.setRenderTarget(was)
  return map
}

/** Sun and ambient light, all from the same few colours. */
export class Sky {
  readonly sun = new THREE.DirectionalLight()
  private readonly fill = new THREE.HemisphereLight()
  private readonly fog = new THREE.Fog(0)
  private air = AIR.clear
  private readonly scene: THREE.Scene
  private readonly renderer: THREE.WebGLRenderer
  private readonly pmrem: THREE.PMREMGenerator
  private readonly studio = new THREE.Scene()
  private reflections: THREE.WebGLRenderTarget | null = null
  /** Lamps at full strength, before anybody flicks the switch. */
  private power = 0
  private glow = 0
  private last = ''
  /** What the lamps have to make up for when nothing reflects anything. */
  private extra = 1

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene
    this.renderer = renderer
    this.pmrem = new THREE.PMREMGenerator(renderer)
    this.studio.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), paint('c = mix(horizon * vec3(.46, .44, .5), c, smoothstep(-.12, .02, d.y));')))
    scene.environmentIntensity = 0.45
    scene.fog = this.fog
    const { sun } = this
    for (const layer of [LAYER.portrait, LAYER.foreground]) {
      sun.layers.enable(layer)
      this.fill.layers.enable(layer)
    }
    sun.castShadow = true
    const cam = sun.shadow.camera
    cam.left = cam.bottom = -58
    cam.right = cam.top = 58
    cam.near = 1
    cam.far = 260
    // three only does this for a map it has made itself
    cam.updateProjectionMatrix()
    sun.shadow.bias = -0.0004
    sun.shadow.radius = 2.2
    scene.add(this.fill, sun, sun.target)
    this.set('day', 'clear')
  }

  /** Repaint the ceiling and move the lamps. */
  set(time: TimeId, weather: WeatherId): void {
    if (this.last === `${time} ${weather}`) return
    this.last = `${time} ${weather}`
    const h = HOURS[time], a = AIR[weather], wash = new THREE.Color(a.wash).multiplyScalar(h.dim)
    for (const [c, from] of [[TOP, h.top], [MID, h.mid], [HORIZON, h.horizon], [this.fog.color, h.haze]] as const) c.set(from).lerp(wash, a.much)
    WARM.set(h.warm).multiplyScalar(1 - a.much * 0.85)
    SUN.set(...h.sun).normalize()
    this.air = a
    this.fog.near = a.near
    this.fog.far = a.far
    this.sun.color.set(h.beam)
    this.fill.color.set(h.above)
    this.fill.groundColor.set(h.below)
    this.power = h.power * a.beam
    this.glow = h.fill * a.fill
    this.dim(1)
    const u = surfaceUniforms
    // a dark afternoon is reason enough to put the lights on
    u.uLit.value = Math.max(h.lit, 1 + a.much * (a.wet ? 0.5 : 0.2))
    u.uWet.value = a.wet
    u.uSnow.value = a.snow
    this.reflections?.dispose()
    this.reflections = null
    this.reflect()
  }
  /** Off until `shine` says otherwise: only Best has any, and working them out is a third of getting the town on the screen. */
  private shiny = false
  private reflect(): void {
    if (this.shiny) this.reflections ??= this.pmrem.fromScene(this.studio, 0.02)
    this.scene.environment = this.shiny && this.reflections ? this.reflections.texture : null
  }
  /** Reflections are a third of the work, and mostly look like more light. */
  shine(on: boolean): void {
    this.shiny = on
    this.extra = on ? 1 : 1.65
    this.reflect()
    this.dim(1)
  }
  /** All the lamps at once: 0 is a power cut, 1 is normal, more is lightning. */
  dim(k: number): void {
    this.sun.intensity = this.power * k
    this.fill.intensity = this.glow * this.extra * k
  }

  /** Shadow map size in pixels. */
  setShadows(want: number): void {
    const s = this.sun.shadow, size = Math.min(want, this.renderer.capabilities.maxTextureSize)
    // bigger squares have to stand further off, or walls get stripes
    s.normalBias = 0.06 * Math.max(1, 4096 / size)
    if (s.map?.width === size) return
    s.map?.dispose()
    s.mapSize.set(size, size)
    s.map = depthOnly(this.renderer, size)
    // empty, so everything would be in the dark
    this.renderer.shadowMap.needsUpdate = true
  }

  /** The work lights give a readable paint sample even at midnight.
   * Reuse the fill so entering the shop needs no new shader variants. */
  workshop(): () => void {
    const { fill } = this
    const colour = fill.color.clone(), intensity = fill.intensity
    fill.color.lerp(new THREE.Color(0xfff2df), .62)
    fill.intensity = Math.max(intensity, 1.56)
    return () => { fill.color.copy(colour); fill.intensity = intensity }
  }

  /** Keep the shadow map centred on the action, snapped so edges do not crawl. */
  update(focus: THREE.Vector3): void {
    const snap = 2
    const x = Math.round(focus.x / snap) * snap, z = Math.round(focus.z / snap) * snap
    const ground = terrain(focus.x, focus.z), y = Math.round(ground / snap) * snap
    this.sun.target.position.set(x, y, z)
    this.sun.position.set(x, y, z).addScaledVector(SUN, 130)
    // Above the valleys the city is visible in clear air. Rain and
    // fog keep the same short sight lines on the summit as in town.
    const lift = this.air === AIR.clear ? THREE.MathUtils.smoothstep(ground, 21, 55) : 0
    this.fog.near = this.air.near + 135 * lift
    this.fog.far = this.air.far + 482 * lift
  }
}
