import * as THREE from 'three'
import { damp, makeRng } from '../core/math.ts'
import type { Sky } from '../gfx/sky.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import { RAPIER } from '../physics/physics.ts'
import { WEATHER, type TimeId, type Weather, type WeatherId } from '../rules/conditions.ts'
import type { Site } from './context.ts'
import { ceiling, reach } from './edge.ts'
import { terrain } from './city/terrain.ts'
import type { Thing } from '../physics/thing.ts'
import { Glints } from './glints.ts'
import { Exhaust } from './cars/exhaust.ts'

/** Drops live in a box this big that goes wherever the camera goes. */
const BOX = new THREE.Vector3(46, 32, 46)
/** Strikes per fling. After that the sky has made its point. */
const STRIKES = 7
const V = new THREE.Vector3(), M = new THREE.Matrix4(), GONE = new THREE.Matrix4().makeScale(0, 0, 0)

const drops = (points: boolean): string => /* glsl */ `
uniform float uTime, fall, size; uniform vec3 box, eye; uniform vec2 drift; attribute float tail; varying float fade;
uniform mat4 toCanopy;
uniform float span;
void main() {
  vec3 p = position * box; float own = .8 + fract(position.x * 57.3) * .4; vec3 go = vec3(drift.x, -fall * own, drift.y); p += go * uTime;
  ${points ? 'p.xz += vec2(sin(uTime * 1.3 + position.y * 40.), cos(uTime * 1.1 + position.x * 40.)) * .7;' : ''}
  p = mod(p - eye + box * .5, box) - box * .5; fade = 1. - smoothstep(.34, .5, max(abs(p.x) / box.x, abs(p.z) / box.z));
  p += eye;
  vec3 back = -normalize(go);
  float reach = tail * size;
  if (span > 0.) {
    vec3 q = (toCanopy * vec4(p, 1.)).xyz;
    vec3 rise = mat3(toCanopy) * back;
    if (rise.y > .125 && q.y < -.02) {
      float d = max(0., (-.239 - q.y) / rise.y);
      vec2 hit = q.xz + rise.xz * d;
      // Clip the leading end of a streak at the cloth. Once the
      // trailing end catches up, both vertices coincide.
      if (dot(hit, hit) < span * span) {
        ${points ? 'fade = 0.;' : 'reach = max(reach, d);'}
      }
    }
  }
  p += back * reach;
  vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
  ${points ? 'gl_PointSize = clamp(size * 900. / -m.z, 1.5, 26.);' : ''} fade *= smoothstep(.6, 2.5, -m.z);
}`
const falling = (points: boolean, o: { fall: number; size: number; color: number; opacity: number }): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: {
    toCanopy: { value: new THREE.Matrix4() }, span: { value: 0 },
    uTime: surfaceUniforms.uTime, box: { value: BOX }, eye: { value: new THREE.Vector3() }, drift: { value: new THREE.Vector2() }, fall: { value: o.fall }, size: { value: o.size }, color: { value: new THREE.Color(o.color) }, opacity: { value: o.opacity }, show: { value: 1 } },
  vertexShader: drops(points),
  fragmentShader: `uniform vec3 color; uniform float opacity, show; varying float fade; void main(){ float a = 1.; ${points ? 'a = 1. - smoothstep(.3, .5, length(gl_PointCoord - .5));' : ''} gl_FragColor = vec4(color, a * fade * opacity * show); }`,
})
const cloud = (n: number, ends: number): THREE.BufferGeometry => {
  const r = makeRng(8), p: number[] = [], tail: number[] = []
  for (let i = 0; i < n; i++) {
    const at = [r(), r(), r()]
    for (let e = 0; e < ends; e++) {
      p.push(...at)
      tail.push(e)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('tail', new THREE.Float32BufferAttribute(tail, 1))
  return g
}
/** Forty metres of bad luck, pointing up. */
function bolt(seed: number): THREE.Mesh {
  const r = makeRng(seed), pts = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(i ? r.range(-1.7, 1.7) : 0, i * 3.7, i ? r.range(-1.7, 1.7) : 0))
  const path = new THREE.CurvePath<THREE.Vector3>()
  pts.slice(1).forEach((p, i) => path.add(new THREE.LineCurve3(pts[i] ?? p, p)))
  const m = new THREE.Mesh(new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 66, 0.16, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.4, 3.4), fog: false, toneMapped: false }))
  m.visible = false
  m.frustumCulled = false
  return m
}

/** Weather, as far as a studio can manage it: sprinklers, paper snow, a fan and somebody on the roof with a car battery. */
export class Climate {
  private readonly site: Site
  private readonly sky: Sky
  private readonly rain = new THREE.LineSegments(cloud(1500, 2), falling(false, { fall: 27, size: 0.85, color: 0xdceaf5, opacity: 0.42 }))
  private readonly snow = new THREE.Points(cloud(2600, 1), falling(true, { fall: 2.6, size: 0.075, color: 0xffffff, opacity: 0.95 }))
  private readonly bolts = [bolt(3), bolt(4), bolt(9)] as const
  private readonly glints: Glints
  private readonly exhaust: Exhaust
  private cold = 0
  private readonly cars: readonly Thing[]
  private pools?: THREE.InstancedMesh
  private weather: Weather = WEATHER.clear
  private night = false
  private dim = false
  private wait = 0
  private left = STRIKES
  calm = false
  private flash = 0
  private shelter = 0
  private readonly rng = makeRng(Date.now() & 0xffff)

  constructor(site: Site, sky: Sky, cars: readonly Thing[]) {
    this.glints = new Glints(site)
    this.exhaust = new Exhaust(site)
    this.cars = cars
    this.site = site
    this.sky = sky
    for (const m of [this.rain, this.snow]) {
      m.frustumCulled = false
      m.visible = false
    }
    site.scene.add(this.rain, this.snow, ...this.bolts)
  }

  // The town installs all its lamps after the climate is constructed.
  // Size the batch on the first night frame, once every district is built.
  private lightPools() {
    const pool = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 at; void main(){ at = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 at; void main(){ float k = max(0., 1. - length(at) * 2.); gl_FragColor = vec4(vec3(1., .66, .3) * k * k * .29, 1.); }',
    })
    const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(6.2, 28).rotateX(-Math.PI / 2), pool, this.site.lamps.length)
    pools.frustumCulled = false
    this.site.scene.add(pools)
    return pools
  }

  set(time: TimeId, weather: WeatherId): void {
    this.sky.set(time, weather)
    this.weather = WEATHER[weather]
    this.night = time === 'night'
    this.dim = this.night || time === 'sunset' || weather !== 'clear'
    this.cold = weather === 'snow' ? 1 : weather === 'fog' && (time === 'morning' || this.night) ? .52 : 0
    this.rain.visible = weather === 'rain' || weather === 'storm'
    this.snow.visible = weather === 'snow'
    if (this.pools) this.pools.visible = this.night
    this.reset()
  }
  reset(): void {
    this.exhaust.reset(this.cars)
    this.left = STRIKES
    this.wait = this.weather.lightning * 0.6
    this.flash = 0
    this.sky.dim(1)
    for (const b of this.bolts) b.visible = false
  }
  /** How loud the rain is, from 0 to 1. */
  get noise(): number {
    return this.rain.visible ? (this.weather.wind ? 1 : 0.7) * (1 - this.shelter * 0.65) : 0
  }

  /** Which way the wind blows, and how hard. It changes its mind slowly and its strength quickly. */
  private wind(out: THREE.Vector3): THREE.Vector3 {
    const t = this.site.time, a = Math.sin(t * 0.13) * 1.6 + t * 0.05
    return out.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(this.weather.wind * (0.65 + 0.35 * Math.sin(t * 0.9)))
  }

  step(h: number): void {
    this.exhaust.step(h, this.cold)
    const { weather: w, site: s } = this
    if (!w.wind && !w.lightning) return
    const who = s.events.claimant()
    if (!who) return
    if (w.wind) s.events.blow(this.wind(V).multiplyScalar(h))
    if (!w.lightning || this.left <= 0 || (this.wait -= h) > 0) return
    this.wait = w.lightning * this.rng.range(0.6, 1.4)
    // close enough to be personal
    const a = this.rng.range(0, Math.PI * 2), far = this.rng.range(6, 24), x = who.x + Math.sin(a) * far, z = who.z + Math.cos(a) * far
    if (reach(x, z) > 0.86) return
    this.left--
    this.strike(x, z)
  }
  private strike(x: number, z: number): void {
    // Start above the slope but below the curved studio roof.
    const { site: s } = this, up = Math.min(terrain(x, z) + 44, ceiling(x, z) - 4)
    const hit = s.physics.world.castRay(new RAPIER.Ray({ x, y: up, z }, { x: 0, y: -1, z: 0 }), up, true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS)
    const at = new THREE.Vector3(x, up - (hit?.timeOfImpact ?? up), z), b = this.bolts[this.left % this.bolts.length]
    if (b) {
      b.position.copy(at)
      b.rotation.y = this.rng.range(0, 6)
      b.visible = true
    }
    this.flash = 1
    s.sound.play('fizz', { at })
    s.sound.play('rumble', { at })
    s.events.explode(at.setY(at.y + 0.3), 0.42)
  }

  /** Set after the final doll pose, so the rain stops at the same
   * moving rim that keeps the jumper underneath dry. */
  cover(umbrella?: { readonly shade?: THREE.Mesh; readonly span: number }): void {
    const mesh = umbrella?.shade
    for (const m of [this.rain, this.snow]) if (m.visible) {
      const { span, toCanopy } = m.material.uniforms
      if (span) span.value = mesh ? umbrella.span : 0
      if (mesh && toCanopy) {
        mesh.updateWorldMatrix(true, false)
        toCanopy.value.copy(mesh.matrixWorld).invert()
      }
    }
  }

  /** Once a frame. `eye` is the camera; nobody gets rained on indoors. */
  draw(dt: number, eye: THREE.Vector3, indoors: boolean): void {
    this.shelter = damp(this.shelter, indoors ? 1 : 0, 7, dt)
    this.wind(this.site.breeze)
    for (const m of [this.rain, this.snow]) if (m.visible) {
      const u = m.material.uniforms
      if (u.eye) u.eye.value.copy(eye)
      if (u.show) u.show.value = 1 - this.shelter
      if (u.drift) u.drift.value.set(this.weather.wind ? 5 : 1, this.weather.wind ? 2.5 : 0.4)
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 3.4)
      this.sky.dim(this.calm ? 1 : 1 + this.flash * 5 * (this.flash > 0.55 && this.flash < 0.7 ? 0.2 : 1))
      if (this.flash < 0.45) for (const b of this.bolts) b.visible = false
    }
    this.glints.draw(eye, this.site.lamps, this.cars, this.night, this.rain.visible, this.dim)
    this.exhaust.draw()
    if (!this.night) return
    const pools = this.pools ??= this.lightPools()
    this.site.lamps.forEach((l, i) => {
      const p = l.home.p
      pools.setMatrixAt(i, l.state === 'home' ? M.makeTranslation(p.x, p.y - 2.36, p.z) : GONE)
    })
    pools.instanceMatrix.needsUpdate = true
  }
}
