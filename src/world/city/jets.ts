import * as THREE from 'three'
import { makeRng, TAU } from '../../core/math.ts'
import { surfaceUniforms } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'

type Point = readonly [number, number, number]

/** One instance per bead. Each follows its own ballistic arc from a
 * fitting to a spot on the ground, then rebounds as a smaller drop. */
export class Jets {
  private readonly start: number[] = []
  private readonly end: number[] = []
  private readonly rate: number[] = []
  private readonly rng = makeRng(1916)

  pour(from: Point, to: Point, up: number, width: number, scatter: number, count: number) {
    const r = this.rng
    for (let i = 0; i < count; i++) {
      const a = r() * TAU, spread = Math.sqrt(r()) * scatter, speed = up + r.range(-.13, .13)
      const time = (speed + Math.sqrt(speed * speed + 19.62 * (from[1] - to[1]))) / 9.81
      this.start.push(...from, speed)
      this.end.push(to[0] + Math.sin(a) * spread, to[1], to[2] + Math.cos(a) * spread, time)
      this.rate.push((i + r()) / count, width * r.range(.56, 1.25), a)
    }
  }

  build(s: Site, x: number, z: number) {
    const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2)
    g.setIndex(plane.index)
    g.setAttribute('position', plane.getAttribute('position'))
    g.setAttribute('origin', new THREE.InstancedBufferAttribute(new Float32Array(this.start), 4))
    g.setAttribute('target', new THREE.InstancedBufferAttribute(new Float32Array(this.end), 4))
    g.setAttribute('phase', new THREE.InstancedBufferAttribute(new Float32Array(this.rate), 3))
    g.instanceCount = this.rate.length / 3
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 12)
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: surfaceUniforms.uTime, dim: surfaceUniforms.uLit },
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        attribute vec4 origin, target;
        attribute vec3 phase;
        uniform float time;
        varying vec2 local;
        varying float sparkle;
        void main(){
          float life = target.w + .31;
          float age = fract(time / life + phase.x) * life;
          vec3 v = vec3((target.x - origin.x) / target.w, origin.w, (target.z - origin.z) / target.w);
          vec3 p = origin.xyz + age * v;
          p.y -= 4.905 * age * age;
          v.y -= 9.81 * age;
          float radius = phase.y;
          if (age > target.w) {
            float t = age - target.w;
            v = vec3(sin(phase.z), 1.52, cos(phase.z));
            p = target.xyz + t * v;
            p.y -= 4.905 * t * t;
            radius *= .78 * (1. - smoothstep(.11, .31, t));
            v.y -= 9.81 * t;
          }
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
          vec2 dir = (modelViewMatrix * vec4(v, 0.)).xy;
          vec2 along = normalize(dir + vec2(.0001, .0001));
          local = position.xy;
          mvPosition.xy += radius * (local.x * vec2(along.y,-along.x) + local.y * along * (1. + length(dir) * .28));
          sparkle = sin(5. * phase.z + 17. * time);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        uniform float dim;
        varying vec2 local;
        varying float sparkle;
        void main(){
          float a = 1. - smoothstep(.47, 1., length(local));
          vec3 colour = mix(vec3(.19,.72,.86), vec3(1.,1.1,1.18), .45 + .39 * sparkle);
          gl_FragColor = vec4(colour * mix(1., .31, smoothstep(1.5, 2.5, dim)), .77 * a);
          #include <fog_fragment>
        }`,
    })
    const mesh = new THREE.Mesh(g, mat)
    mesh.position.set(x, 0, z)
    s.scene.add(mesh)
    return mesh
  }
}
