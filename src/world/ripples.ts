import * as THREE from 'three'
import { surfaceUniforms } from '../gfx/surface.ts'
import { BASIN_Z, WATER } from './basin.ts'

const FOOTPRINTS = 10

/** The jets and footprints disturb the same surface. The spray shader
 * supplies each drop's flight path, including the opening of the valves.
 * Only a new footfall or a reset needs to send anything to the GPU. */
export class Ripples {
  readonly mesh: THREE.Mesh
  private readonly at: THREE.InstancedBufferAttribute
  private next = 0

  constructor(time: THREE.IUniform<number>, peal: THREE.IUniform<THREE.Vector2>, streams: number[], trajectory: string) {
    const jets = new Array<number>(FOOTPRINTS * 4).fill(-10)
    for (let i = 0; i < streams.length; i += 4) {
      const life = (streams[i + 3] ?? 0) + .84, n = Math.ceil(life * 6)
      for (let j = 0; j < n; j++) jets.push(streams[i]!, streams[i + 1]!, (j + (i * .136) % 1) / n, life)
    }
    const plane = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry()
    g.setIndex(plane.index)
    g.setAttribute('position', plane.getAttribute('position'))
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(jets), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aJet', this.at)
    g.instanceCount = this.at.count
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, WATER, 0), 4.22)
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: time, uPeal: peal, dim: surfaceUniforms.uLit },
      vertexShader: /* glsl */ `${trajectory}
        #include <fog_pars_vertex>
        varying vec2 uvRing, pool;
        varying float age, force;
        void main() {
          vec2 centre;
          if (aJet.x < 0.) {
            age = (uT - aJet.w) * .93;
            centre = aJet.yz;
            force = -aJet.x;
          } else {
            // Rewind along the horizontal velocity to the instant the
            // drop met the water, even as the end of the jet moves.
            float t = fract(uT / aJet.w + aJet.z) * aJet.w;
            float width; vec3 v;
            vec3 q = fly(t, vec3(0.), v, width);
            float impact = contact(t, q, v);
            age = (t - impact) * 1.27;
            centre = q.xz - v.xz * (t - impact);
            force = clamp(width * 13. + (9. * impact - v.y - t * 9.) * .042, .28, 1.36);
          }
          if (age < 0. || age >= 1. || dot(centre, centre) > 16.7) {
            gl_Position = vec4(2., 2., 2., 1.);
            return;
          }
          uvRing = position.xy;
          pool = centre + vec2(position.x, -position.y) * (.125 + (.37 + .51 * force) * age);
          vec4 mvPosition = modelViewMatrix * vec4(pool.x, ${WATER + .005}, pool.y, 1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `#include <fog_pars_fragment>
        varying vec2 uvRing, pool;
        varying float age, force;
        uniform float dim;
        void main() {
          float r = length(uvRing) + .042 * sin(19. * pool.x - age * 6.) * cos(25. * pool.y - age * 5.);
          float aa = min(.24, fwidth(r) * .6);
          if (r > 1. || dot(pool,pool) > 16.85) discard;
          float white = 1. - smoothstep(.016, .069 + aa, abs(r - .78));
          float belly = 1. - smoothstep(.036, .12 + aa, abs(r - .64));
          float lace = sin(pool.x * 52. + pool.y * 91.) * sin(pool.y * 81. - age * 13.);
          float foam = (1. - smoothstep(.19,.85, r + .15 * lace)) * (1. - smoothstep(.02, .45, age));
          float side = uvRing.x * .29 + uvRing.y * .28;
          float light = mix(1., .185, smoothstep(1.5,2.5,dim));
          float fade = (1. - age * age) * smoothstep(0., .047, age) * (1. - smoothstep(.73, 1., age));
          float amount = max(foam * .84, (white * (.31 + side) + belly * .22) * (.73 + .33 * lace));
          vec3 tint = mix(vec3(.027, .21, .22), vec3(.84, 1.16, 1.24), smoothstep(.05, .67, white + foam));
          gl_FragColor = vec4(tint * light, min(.88, amount * fade * force));
          #include <fog_fragment>
        }`,
    })
    this.mesh = new THREE.Mesh(g, material)
    this.mesh.position.z = BASIN_Z
  }

  disturb(x: number, z: number, now: number, force: number): void {
    this.at.setXYZW(this.next, -force, x, z - BASIN_Z, now)
    this.next = (this.next + 1) % FOOTPRINTS
    this.send()
  }

  reset(): void {
    for (let i = 0; i < FOOTPRINTS; i++) this.at.setW(i, -10)
    this.next = 0
    this.send()
  }

  private send(): void {
    this.at.clearUpdateRanges()
    this.at.addUpdateRange(0, FOOTPRINTS * 4)
    this.at.needsUpdate = true
  }
}
