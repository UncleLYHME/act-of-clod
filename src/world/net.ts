import * as THREE from 'three'
import { surfaceUniforms } from '../gfx/surface.ts'

/** One piece of white knotted cord over the supports. Fine line coverage
 * is analytic so a distant net needn't turn into a sheet of ink. */
export class Net {
  readonly mesh: THREE.Mesh
  private readonly strike = new THREE.Vector3(0, 0, 9)

  constructor(w: number, h: number, d: number) {
    const pos: number[] = [], uv: number[] = [], index: number[] = []
    const panel = (cols: number, rows: number, at: (u: number, v: number) => number[]) => {
      const start = pos.length / 3
      for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
        const n = start + y * (cols + 1) + x
        pos.push(...at(x / cols, y / rows))
        uv.push(x, y)
        if (x < cols && y < rows) index.push(n, n + 1, n + cols + 1, n + 1, n + cols + 2, n + cols + 1)
      }
    }
    panel(32, 15, (u, v) => [(u - .5) * w, (v - .5) * h, -d])
    panel(32, 10, (u, v) => [(u - .5) * w, h / 2, -d * v])
    for (const e of [-1, 1]) panel(10, 15, (u, v) => [e * w / 2, (v - .5) * h, -d * u])
    const mesh = new THREE.BufferGeometry()
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    mesh.setIndex(index)
    const cords = new THREE.ShaderMaterial({
      uniforms: { hit: { value: this.strike }, halfSize: { value: new THREE.Vector3(w / 2, h / 2, d) }, light: surfaceUniforms.uLit },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: /* glsl */ `
        uniform vec3 hit, halfSize;
        varying vec2 cord;
        varying float fade;
        void main() {
          cord = uv;
          vec3 p = position, edge = abs(p / halfSize);
          float slack = (1. - edge.x * edge.x) * edge.z;
          p.y -= .147 * slack * (1. - edge.z);
          vec2 offset = p.xy - hit.xy;
          float ripple = sin(max(0., hit.z * 26. - 2.4 * length(offset))) * exp(-6.1 * hit.z);
          p.z -= (.124 + 1.04 * ripple * exp(-dot(offset, offset))) * slack * (1. - edge.y * edge.y);
          vec4 eye = modelViewMatrix * vec4(p, 1.);
          fade = 1. - smoothstep(31., 75., -eye.z);
          gl_Position = projectionMatrix * eye;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float light;
        varying vec2 cord;
        varying float fade;
        void main() {
          vec2 footprint = max(fwidth(cord), vec2(.0001));
          vec2 gap = abs(fract(cord + .5) - .5);
          vec2 coverage = (1. - smoothstep(.35, .6, gap / max(vec2(.054), footprint)))
                        * min(vec2(1.), .054 / footprint);
          float a = max(coverage.x, coverage.y);
          gl_FragColor = vec4(mix(vec3(.92,.895,.758), vec3(.19,.235,.32),
            smoothstep(1.35,2.65,light)), a * .88 * fade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
    this.mesh = new THREE.Mesh(mesh, cords)
  }

  ripple(x: number, y: number, time: number): void { this.strike.set(x, y, time) }
  clear(): void { this.strike.z = 9 }
}
