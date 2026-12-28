import * as THREE from 'three'
import { makeRng, TAU } from '../../core/math.ts'
import { surfaceUniforms } from '../../gfx/surface.ts'
import { CROWN, DRUM, IDLE, OVER, RADIUS, SIDE, type Cycle, type Visitor } from './cycle.ts'

/** Flexible strips rather than a solid cylinder. Thread successive rows
 * a little further round the spindle. Each row overlaps the next and
 * has a slightly different length and shade. All three share a draw. */
export function brushes() {
  const r = makeRng(14897), ends: number[] = [], strands: number[] = [], indices: number[] = []
  const dye: number[] = []
  const inks = [0x183394, 0x3157cc, 0x22c6cf, 0x93f9f3, 0xffc541].map(k => new THREE.Color(k))
  for (const axis of [-1, 1, 0]) {
    const rows = axis ? 23 : 32, around = axis ? 23 : 18
    for (let j = 0; j < rows; j++) {
      const band = Math.floor(j / 3) % 5, level = (j + .5) / rows
      for (let i = 0; i < around; i++) {
        const start = ends.length / 3, tip = r.range(.89, 1.01), phase = r.range(-.2, .2) + .43 * j + TAU * i / around
        const shade = r.range(.69, 1.17)
        const color = inks[band]!
        for (let k = 0; k <= 4; k++) {
          const radial = k / 4
          for (const e of [-1, 1]) {
            ends.push(axis, level + e * .647 / rows, radial)
            strands.push(phase + e * .056, tip, e)
            dye.push(color.r * shade, color.g * shade, color.b * shade)
          }
          if (k > 0) {
            const a = start + k * 2
            indices.push(a - 2, a - 1, a, a, a - 1, a + 1)
          }
        }
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(ends, 3))
  g.setAttribute('strand', new THREE.Float32BufferAttribute(strands, 3))
  g.setAttribute('ink', new THREE.Float32BufferAttribute(dye, 3))
  g.setIndex(indices)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.15, 0), 5.1)
  const motion = new THREE.Vector3(0, 0, IDLE)
  const occupant = new THREE.Vector4(12, 12, 0, 0), roof = { value: 0 }
  const material = new THREE.ShaderMaterial({
    fog: true, side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLit: surfaceUniforms.uLit,
      motion: { value: motion }, occupant: { value: occupant }, roof,
    },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute vec3 strand, ink;
      uniform vec3 motion;
      uniform vec4 occupant;
      uniform float roof, uLit;
      varying vec3 colour;
      void main() {
        float side = position.x, f = position.z, level = position.y;
        bool high = side == 0.;
        float turn = high ? 1. : side;
        float tip = f * f, speed = motion.y;
        float a = strand.x + turn * (motion.x - (.19 + .29 * speed) * tip);
        float flutter = speed * sin(2. * a + 4. * level + f * 3.);
        float len = mix(.132, strand.y * (high ? ${CROWN} : ${RADIUS}), f);
        vec2 ray = vec2(cos(a),sin(a)) * len * (.914 + speed * .086);
        float drop = tip * (.27 - .193 * speed - .043 * flutter);
        vec3 p;
        if (high) {
          p = vec3((level - .5) * 4.31, motion.z + ray.x - .43 * drop, ${OVER} + ray.y);
        } else {
          float y = .366 + 2.37 * level - drop;
          p = vec3(side * ${DRUM} + ray.x, y, ${SIDE} + ray.y);
        }
        // Each flexible tip slides along the wet side panel or roof
        // and uncoils on leaving the trailing edge.
        vec2 d = abs(p.xz - occupant.xy) - occupant.zw;
        if (high) {
          float lap = (1. - smoothstep(-.18,.23,d.y)) * (1. - smoothstep(-.08,.13,d.x));
          p.y += lap * max(0., roof + .035 - p.y);
        } else {
          float lap = (1. - smoothstep(-.14,.31,d.y)) * (1. - smoothstep(roof - .12, roof + .18, p.y));
          float spread = max(0., occupant.z + .022 - side * (p.x - occupant.x)) * lap;
          p.x += spread * side;
          p.z -= spread * .51;
          // Fold over the ends of the splash guard. The bristles
          // recoil against the inside of the panel, never through it.
          float folded = max(0., p.x * side - 2.576) * (1. - smoothstep(1.27,1.56,p.y));
          p.x -= side * folded * 1.11;
          p.z += folded * .72;
        }
        float rim = .55 + .49 * f + .074 * strand.z;
        float sun = high ? .82 + ray.x * .34 : .77 + ray.y * .22;
        colour = ink * (rim * sun + .055) * mix(1., .48, smoothstep(1.3, 2.8, uLit));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 colour;
      void main(){
        gl_FragColor = vec4(colour, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  const object = new THREE.Mesh(g, material)
  return { object, set(cycle: Cycle, visitor: Visitor | null): void {
    motion.set(cycle.angle, cycle.power, cycle.height)
    if (visitor) occupant.set(visitor.x, visitor.z, visitor.width, visitor.half)
    else occupant.set(12, 12, 0, 0)
    roof.value = visitor?.top ?? 0
  } }
}
