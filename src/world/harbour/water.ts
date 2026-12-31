import * as THREE from 'three'
import { surfaceUniforms } from '../../gfx/surface.ts'
import { SUN } from '../../gfx/sky.ts'
import type { Site } from '../context.ts'
import { COAST, EAST, NORTH, SOUTH, TIDE, shallows } from './chart.ts'
import { RIVER } from '../city/avenues.ts'
import { DEPTH } from '../city/extent.ts'
import { STUDIO } from '../layout.ts'
import { Reflection } from './reflection.ts'

const WAVES = 9

/** Wakes, footprints and a low, crosswise wind disturb the same surface.
 * The low-tide floor is at y=0. The two sides of the waterline are solid
 * so the lens can get wet too, without looking through to the lawn. */
export class Water {
  readonly surface: THREE.Mesh
  readonly river: THREE.Mesh
  readonly reflection = new Reflection()
  readonly ferry = new THREE.Vector2(-300, 0)
  private readonly waves = Array.from({ length: WAVES }, () => new THREE.Vector4(0, 0, -15, 0))
  private readonly clock = { value: 0 }
  private next = 0
  private immersed = false
  private readonly site: Site

  constructor(s: Site) {
    this.site = s
    const { uTop, uMid, uHorizon, uWet, uGrain } = surfaceUniforms
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTop, uMid, uHorizon, uWet, uGrain,
        time: this.clock, sun: { value: SUN }, mirror: this.reflection.map, reflected: { value: 0 },
        wave: { value: this.waves }, ferry: { value: this.ferry },
      },
      fog: true,
      vertexShader: `#include <fog_pars_vertex>
        varying vec3 p;
        varying vec4 clipSpace;
        void main() {
          p = (modelMatrix * vec4(position, 1.)).xyz;
          vec4 mvPosition = viewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mvPosition;
          clipSpace = gl_Position;
          #include <fog_vertex>
        }`,
      fragmentShader: `#include <fog_pars_fragment>
        varying vec3 p;
        varying vec4 clipSpace;
        uniform float time, uWet, reflected;
        uniform vec3 sun, uTop, uMid, uHorizon;
        uniform vec2 ferry;
        uniform vec4 wave[${WAVES}];
        uniform sampler2D uGrain, mirror;
        ${COAST}
        void main() {
          vec3 v = normalize(cameraPosition - p);
          vec2 q = p.xz, wind = vec2(.027, .042) * time;
          float range = distance(cameraPosition, p);
          float close = 1. - smoothstep(21., 76., range);
          float day = clamp(dot(uMid, vec3(.4, 1.4, .2)), .097, 1.);
          vec4 a = texture2D(uGrain, q * vec2(.037, .082) + wind);
          vec4 b = texture2D(uGrain, q * vec2(.118, .205) + a.ga * .057 - wind.yx);
          vec4 c = texture2D(uGrain, q * vec2(.245, .615) - wind + b.ra * .095);
          vec2 ripple = a.rg * .11 + b.ab * .17 - .14 + (c.br - .5) * (.135 + uWet * .15) * close;
          float froth = 0.;
          if (close > 0.) for (int i = 0; i < ${WAVES}; i++) {
            vec4 w = wave[i];
            float age = time - w.z;
            if (age < 0. || age > 1.42) continue;
            vec2 d = q - w.xy;
            float r = length(d), x = r - age * (1.25 + w.w * .65);
            float k = (1. - smoothstep(.27, 1.42, age)) * w.w;
            float ring = k * (1. - smoothstep(.02, .36, abs(x)));
            ripple += d * (cos(x * 23.) * ring * .36 / max(.11, r));
            froth += ring * smoothstep(.35, .65, c.r) + k * max(0., 1. - r * 2.1 - age * 2.);
          }
          // Two bow waves converge at the stem and break at the stern.
          vec2 wash = vec2(abs(q.x), (q.y - ferry.x) * sign(ferry.y));
          float running = smoothstep(.14, 2.5, abs(ferry.y));
          float aft = 2.52 - wash.y;
          float wake = (1. - smoothstep(0., .4 + max(0., aft) * .097,
            abs(wash.x - 1.39 - aft * .37 + (b.r - .5) * .39))) * smoothstep(-.45, .76, aft);
          wake += (1. - smoothstep(1., 1.87, wash.x)) * smoothstep(4., 5.5, aft) * .75;
          froth += wake * running * (1. - smoothstep(4., 12., aft)) * (.73 + c.r - b.b * .5);
          float edge = coast(q);
          float foam = edge + (a.r - .5) * .17 + (b.g - .5) * .12;
          froth += (1. - smoothstep(.02, .28, abs(.081 - foam))) * (.14 + .41 * c.g);
          vec3 normal = normalize(vec3(ripple.x, 1., ripple.y));
          vec3 ray = reflect(-v, normal);
          float fresnel = pow(1. - max(0., dot(normal, v)), 3.);
          vec3 sky = mix(uHorizon, uMid, smoothstep(.0, .31, ray.y));
          sky = mix(sky, uTop, smoothstep(.21, 1., ray.y));
          vec2 uv = clipSpace.xy / clipSpace.w * .5 + .5;
          vec2 jitter = ripple * vec2(.102, .256) * (.34 + .66 * close);
          vec2 border = min(uv, 1. - uv);
          vec4 imageAt = texture2D(mirror, uv + jitter * smoothstep(vec2(0.), vec2(.035), border));
          sky = mix(sky, imageAt.rgb + sky * (1. - imageAt.a), reflected);
          float caustic = 1. - smoothstep(.007, .069, abs(a.a + b.b - .9 + (c.b - .5) * .37));
          vec3 deep = vec3(.008, .092, .147), shallows = vec3(.041, .325, .316);
          vec3 water = mix(deep, shallows, smoothstep(.19, 1.04, a.g + .36 * b.a - .375 * fresnel));
          water += vec3(.037, .061, .076) * caustic * close;
          water *= day * (.54 + .46 * smoothstep(.0, .87, edge));
          vec3 colour = mix(water, sky, .238 + .46 * fresnel + imageAt.a * reflected * .162);
          float dotSun = max(0., dot(ray, sun));
          float glint = pow(dotSun, 310.) * 1.65 + pow(dotSun, 34.) * .23;
          colour += vec3(1., .869, .62) * glint * (1. - .86 * uWet) * (.9 * day + .1);
          colour = mix(colour, vec3(.73, .969, 1.) * (.84 * day + .13), clamp(froth, 0., .83));
          gl_FragColor = vec4(colour, 1.);
          #include <fog_fragment>
        }`,
    })
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2 * EAST + .04, SOUTH - NORTH + .04).rotateX(-Math.PI / 2), material)
    this.surface = water
    water.position.set(0, TIDE, (NORTH + SOUTH) / 2)
    water.renderOrder = 1
    water.onBeforeRender = (renderer, _scene, camera) => {
      this.clock.value = s.time
      const mix = 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(water.position), 58, 98)
      material.uniforms.reflected!.value = mix
      if (mix && camera instanceof THREE.PerspectiveCamera) this.reflection.draw(renderer, camera)
    }
    // Use the same wakes and waterline all along the river, without
    // rendering the ferry reflection a second time on the other shore.
    const current = new THREE.ShaderMaterial({
      uniforms: { ...material.uniforms, reflected: { value: 0 } }, side: material.side,
      vertexShader: material.vertexShader, fragmentShader: material.fragmentShader, fog: true,
    })
    const river = new THREE.Mesh(new THREE.PlaneGeometry(2 * RIVER.half, DEPTH * 2 + 4).rotateX(-Math.PI / 2), current)
    this.river = river
    river.position.set(RIVER.x, TIDE, STUDIO.z)
    river.onBeforeRender = () => { this.clock.value = s.time }
    s.scene.add(water, river)
  }

  reset(): void {
    this.immersed = false
    for (const w of this.waves) w.z = -15
  }

  /** Footsteps and tyres disturb the surface themselves. A body hitting
   * the water after a dive makes one larger splash on entry. */
  plunge(): void {
    const { events, sound } = this.site
    const p = events.pedestrian() ? null : events.claimant()
    const wet = !!p && p.y < TIDE + (this.immersed ? .51 : .27) && shallows(p.x, p.z)
    if (wet && !this.immersed && p) {
      this.splash(p.x, p.z, 2.05)
      sound.play('splash', { at: p })
    }
    this.immersed = wet
  }

  splash(x: number, z: number, force: number): void {
    this.waves[this.next++ % WAVES]!.set(x, z, this.site.time, force)
    this.site.particles.burst('drop', { x, y: TIDE + .017, z }, {
      n: Math.ceil(8 * force), speed: 1.26 * force, size: .029, life: .43,
      color: [0x87e1ee, 0xacdbea, 0xe7ffff], spread: .21, push: { x: 0, y: 1.16 * force, z: 0 },
    })
  }

  wade(at: THREE.Vector3, force: number): boolean {
    if (at.y > TIDE || !shallows(at.x, at.z)) return false
    this.splash(at.x, at.z, force)
    return true
  }
}
