import * as THREE from 'three'
import { clamp, makeRng, TAU } from '../../core/math.ts'
import { surfaceUniforms } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'

const ease = THREE.MathUtils.smoothstep
const BLEED = 2.781, BURST = 6.23
const FLIGHT = 2.75

/** A small fan from under the brass relief bonnet or, once sheared
 * off, a full-bore jet from the open socket. Each parcel of water
 * keeps its launch speed while the pressure is falling. */
function plume(state: THREE.Vector4, blocked: THREE.Vector4, wind: THREE.Vector3, drops: boolean): THREE.Mesh {
  const flat = new THREE.PlaneGeometry(2, 1, 1, drops ? 1 : 74)
  const g = new THREE.InstancedBufferGeometry(), rng = makeRng(819)
  g.setIndex(flat.index)
  g.setAttribute('position', flat.getAttribute('position'))
  g.setAttribute('uv', flat.getAttribute('uv'))
  const data = []
  for (let i = 0; i < 14; ++i) {
    const a = TAU * i / 14, load = rng.range(.68, 1)
    for (let j = 0; j < (drops ? 34 : 1); j++) data.push(a, load, rng(), rng() - .5)
  }
  g.instanceCount = data.length / 4
  g.setAttribute('jet', new THREE.InstancedBufferAttribute(new Float32Array(data), 4))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.2, 0), 7.4)
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: true,
    defines: drops ? { DROPS: 1 } : {},
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), state: { value: state },
      wind: { value: wind }, dim: surfaceUniforms.uLit, blocked: { value: blocked } },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform vec4 state;
      uniform vec4 blocked;
      uniform vec3 wind;
      attribute vec4 jet;
      varying vec4 water;
      void main() {
        float flow = state.y;
        float span = mix(1.63, 2.75, flow);
        #ifdef DROPS
          float age = mod(state.x + jet.z * span, span);
          float drift = jet.w;
        #else
          float age = span * uv.y;
          float drift = 0.;
        #endif
        float t = state.x - age;
        float valve = smoothstep(0.,.14,t) * (1. - smoothstep(state.z - .62, state.z, t));
        float a = jet.x + .12 * sin(6. * t + 2. * jet.x) + drift * .46;
        vec2 around = vec2(sin(a), cos(a));
        float lift = mix(4.79,11.46,flow) * (jet.y + drift * .29 + .047 * sin(t * 22. + jet.x)) * valve;
        float outwards = mix(1.24,.71,flow) * (.87 + .26 * sin(t * 8. + jet.x) + drift * 1.48);
        // A car above the open socket fans the rising water out along
        // the ground. Check the position at emission, not at landing.
        bool trapped = (t >= blocked.x && t <= blocked.y) || (t >= blocked.z && t <= blocked.w);
        if (trapped) {
          #ifdef DROPS
            lift = valve * (.87 + .48 * jet.y + .47 * drift);
            outwards = 7.2 * (jet.y + .58 * drift);
          #else
            // Fade the connected ribbon in place. Moving its vertices
            // would stretch a triangle from high in the air to the road.
            valve = 0.;
          #endif
        }
        vec3 v = vec3(around.x * outwards, lift, around.y * outwards);
        vec3 p = vec3(around.x, 0., around.y) * mix(.205,.062,flow);
        p.y = mix(1.016,.107,flow);
        vec3 acceleration = vec3(.034 * wind.x, -9.81, .034 * wind.z);
        p += age * (v + .5 * acceleration * age);
        v += acceleration * age;
        vec4 mvPosition = modelViewMatrix * vec4(p,1.);
        vec2 velocity = (modelViewMatrix * vec4(v,0.)).xy;
        vec2 tangent = velocity / max(.076, length(velocity));
        float rip = t * 29. + jet.x * 3.;
        float width = mix(.038,.088,flow) * (.93 + .12 * sin(rip));
        #ifdef DROPS
          width *= .24 + .29 * jet.z;
          if (trapped) width *= .83;
          mvPosition.xy += tangent * position.y * width * (2. + length(velocity) * .41);
          valve *= smoothstep(.012,.18,age);
        #else
          width *= 1. - .67 * uv.y;
        #endif
        mvPosition.xy += vec2(tangent.y,-tangent.x) * (width * position.x);
        water = vec4(position.x,uv.y,rip,valve * smoothstep(-.035,.017,p.y));
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float dim;
      varying vec4 water;
      void main() {
        float light = mix(1.,.33,smoothstep(1.5,2.5,dim));
        #ifdef DROPS
          float e = length(vec2(water.x,2. * water.y - 1.));
          vec3 c = vec3(1.04,1.34,1.43);
          float a = .84 * (1. - smoothstep(.57,1.,e));
        #else
          float e = abs(water.x);
          vec3 c = mix(vec3(.081,.47,.61),vec3(.75,1.08,1.19),e);
          c += .98 * (1. - smoothstep(.015,.28,abs(water.x + .41 + .25 * sin(water.z))));
          float a = (.74 + .25 * e) * (1. - smoothstep(.72,1.,e));
          a *= 1. - smoothstep(.11,.62,water.y) * (.79 + .2 * sin(water.z));
        #endif
        gl_FragColor = vec4(c * light,a * water.w);
        #include <fog_fragment>
      }`,
  })
  mat.forceSinglePass = true
  return new THREE.Mesh(g, mat)
}

/** Thin, irregular sheet on top of the paving. Rings die down when
 * the last spray has landed. Damp stone stays dark a while longer. */
function film(state: THREE.Vector4, blocked: THREE.Vector4): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), state: { value: state },
      blocked: { value: blocked }, dim: surfaceUniforms.uLit },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 place;
      varying vec3 eye;
      void main() {
        place = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        eye = cameraPosition - (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec2 place;
      varying vec3 eye;
      uniform vec4 state;
      uniform vec4 blocked;
      uniform float dim;
      void main() {
        vec2 p = place;
        float d = length(p);
        float t = state.x, a = atan(p.y,p.x + .0001);
        float edge = d + .31 * sin(5. * a) * sin(3. * d) + .12 * cos(11. * a + .71) + .059 * cos(25. * a - 1.4 * d);
        float cover = smoothstep(edge-.05,edge+.038,state.w);
        if (cover < .01) discard;
        float glow = pow(1. - clamp(normalize(eye).y,0.,1.),3.);
        float spray = 1. - smoothstep(state.z,state.z + 2.1,t);
        float lip = min(d, 1.) * (.044 * sin(6. * a + t) + .036 * cos(a * 17. - 2.6 * t));
        float chop = sin((d + lip) * 29. - 16. * t) + .28 * cos(24. * (p.x + p.y) + t * 11.);
        float wave = smoothstep(.89,1.28,chop) * spray;
        float pressure = 1. - smoothstep(.03,.73,t - min(blocked.y,state.z));
        float swirl = sin((d + .7 * lip) * 22. - t * 29.) + sin(a * 19. - t * 2. - d * 3.);
        float foam = pressure * (.43 + .44 * smoothstep(.38,1.7,swirl)) * (1. - smoothstep(1.61,2.93,d));
        float rim = 1. - smoothstep(0.,.06,abs(edge - state.w + .037));
        vec3 highlight = vec3(.62,.87,1.13) * (.74 * glow + .48 * wave + .74 * rim + foam);
        vec3 tint = (vec3(.046,.144,.22) + highlight) * mix(1.,.38,smoothstep(1.5,2.5,dim));
        gl_FragColor = vec4(tint,cover * (.54 + .16 * glow) * smoothstep(.05,1.1,state.w));
        #include <fog_fragment>
      }`,
  })
  const puddle = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4), mat)
  puddle.rotation.x = -Math.PI / 2
  puddle.position.y = .031
  return puddle
}

export class Spray {
  readonly root = new THREE.Group()
  private readonly state = new THREE.Vector4()
  private readonly blocked = new THREE.Vector4(-1, -1, -1, -1)
  private readonly pool = film(this.state, this.blocked)
  private readonly jets = new THREE.Group()
  private held = 0

  constructor(x: number, z: number, wind: THREE.Vector3) {
    this.jets.add(plume(this.state, this.blocked, wind, false), plume(this.state, this.blocked, wind, true))
    this.root.add(this.pool, this.jets)
    this.root.position.set(x, 0, z)
    this.reset()
  }

  get age(): number { return this.state.x }
  get until(): number { return this.state.z }
  get flowing(): boolean { return this.age < this.until - .62 }
  get cut(): boolean { return !!this.state.y }
  get live(): boolean { return this.root.visible && this.age <= this.state.z + (this.cut ? 2.5 : 1.33) }

  start(cut: boolean): void {
    this.blocked.set(-1, -1, -1, -1)
    this.held = this.state.w
    this.state.set(0, +cut, cut ? BURST : BLEED, this.held)
    this.root.visible = true
    this.step(0)
  }

  shut(): boolean {
    if (!this.flowing) return false
    this.state.z = this.age + .62
    return true
  }

  /** Use the rotated footprint, including the back of a van. A car
   * close to the outlet can still be splashed without blocking it. */
  vehicle(car: Thing, h: number): number {
    const p = car.body.translation()
    const x = this.root.position.x - p.x, z = this.root.position.z - p.z
    if (x * x + z * z > 25 || p.y > 1.42 || !car.spec.axles) return 0
    const q = car.body.rotation(), { truck } = car.spec.axles
    const sin = 2 * (q.x * q.z + q.w * q.y), cos = 1 - 2 * (q.x * q.x + q.y * q.y)
    const side = Math.max(0, Math.abs(cos * x - sin * z) - (truck ? 1.06 : .93))
    const nose = Math.max(0, Math.abs(sin * x + cos * z) - (truck ? 2.04 : 1.85))
    if (!this.cut || side || nose) return this.pressure(Math.hypot(side, nose))
    const b = this.blocked
    if (b.y < this.age - h - .001) b.set(this.age - h, this.age, b.x, b.y)
    else b.y = this.age
    this.held = Math.max(this.held, 2.43 * ease(Math.min(this.age, this.until) - b.x, .04, .57))
    return this.pressure(0)
  }

  step(h: number): void {
    if (!this.root.visible) return
    const t = this.state.x += h, full = this.cut ? 2.93 : 2.05, off = this.state.z
    // Shutting the valve limits the water still to come. It must
    // never change how quickly the puddle spread in the past.
    const growth = ease(Math.min(t, off), .16, (this.cut ? BURST : BLEED) * .73)
    this.state.w = Math.max(this.held, full * growth) * (1 - ease(t, off + 2.5, off + 13.44))
    this.jets.visible = t < off + FLIGHT
    this.pool.visible = this.state.w > .01
    this.root.visible = this.jets.visible || this.pool.visible
  }

  /** Pressure at the visitor, allowing for the time the first spray
   * takes to reach them and for spray above the car to fall back down. */
  wet(p: THREE.Vector3): number {
    if (!this.live || p.y > (this.cut ? 6.9 : 2.67)) return 0
    const at = this.root.position
    return this.pressure(Math.hypot(p.x - at.x, p.z - at.z))
  }

  private pressure(d: number): number {
    const landing = d / (this.cut ? .98 : 1.54)
    const t = this.age - landing, reach = this.cut ? 2.39 : 1.78
    return clamp((reach - d) * 1.9) * ease(t, 0, .17) * (1 - ease(t, this.state.z - .39, this.state.z + .27))
  }

  pooled(at: THREE.Vector3): boolean {
    if (this.state.w < .42) return false
    const d = Math.hypot(at.x - this.root.position.x, at.z - this.root.position.z)
    return d < this.state.w - .16
  }

  reset(): void {
    this.root.visible = false
    this.held = 0
    this.state.set(0, 0, 0, 0)
    this.blocked.set(-1, -1, -1, -1)
  }
}
