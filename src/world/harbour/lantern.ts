import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK, surfaceUniforms } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import { RISE, radial } from './spiral.ts'

const INK = 0x1f3441, TRIM = 0xa43527, BRASS = 0xcc873d
const GLINT = 0xffdc84, WHITE = 0xfff2d6
const Y = RISE + 3.38

/** Fade the edge of the beam with the silhouette of the cone. No hard
 * end cap, no projected texture sliding up the side of the railings. */
function beam(): THREE.Mesh {
  const cone = new THREE.CylinderGeometry(5.2, .44, 86, 24, 1, true).translate(0, 43, 0).rotateX(Math.PI / 2)
  const material = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { light: surfaceUniforms.uLit, rain: surfaceUniforms.uWet },
    vertexShader: `
      varying float distanceAlong;
      varying vec3 normalAt, sight;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        distanceAlong = position.z / 86.;
        sight = -p.xyz;
        normalAt = normalMatrix * normal;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying float distanceAlong;
      varying vec3 normalAt, sight;
      uniform float light, rain;
      void main() {
        float rim = max(dot(normalize(sight), normalize(normalAt)), 0.);
        float k = pow(rim, 2.4) * pow(1. - clamp(distanceAlong, 0., 1.), 2.);
        k *= .018 + smoothstep(1.2, 3., light) * .151 + .03 * rain;
        gl_FragColor = vec4(1., .732, .37, k);
      }`,
  })
  const mesh = new THREE.Mesh(cone, material)
  mesh.raycast = () => {} // Scattered light has no solid surface.
  mesh.position.set(0, Y, 1.26)
  return mesh
}

/** A ribbed bull's-eye lens rotates inside the stationary lantern room. */
export function lantern(b: Batch, shapes: Shape[]): THREE.Group {
  b.cyl(1.35, 1.42, 2.1, 0, RISE + 1.05, 0, 0xe8dac1, LOOK.plaster, 24)
  b.cyl(1.42, 1.44, .23, 0, RISE + .11, 0, INK, LOOK.metal, 24)
  b.cyl(1.92, 1.34, .55, 0, RISE + 2.06, 0, TRIM, LOOK.metal, 24)
  b.cyl(1.93, 1.93, .18, 0, RISE + 2.39, 0, INK, LOOK.paint, 24)
  b.cyl(1.71, 1.71, .068, 0, RISE + 2.505, 0, BRASS, LOOK.metal, 24)
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12
    b.cyl(.061, .061, 1.995, ...radial(a, Y, 1.583), INK, LOOK.metal, 7)
    b.at(0, RISE, 0, a, () => {
      b.box(.1, .386, .126, 0, 1.973, 1.51, 0x93281d, LOOK.paint, 0)
      b.box(.122, .73, .126, 0, 1.89, 1.584, TRIM, LOOK.paint, .012, { rx: .75 })
    })
  }
  b.cyl(1.954, 1.93, .24, 0, RISE + 4.35, 0, INK, LOOK.metal, 24)
  b.spin([[1.92, 0], [2.037, .081], [1.72, .24], [1.58, .594], [1.263, .971], [.67, 1.23], [.27, 1.26]],
    0, RISE + 4.45, 0, TRIM, LOOK.paint, 32)
  b.cyl(.26, .31, .43, 0, RISE + 5.756, 0, BRASS, LOOK.metal, 14)
  b.cyl(.025, .057, 1.74, 0, RISE + 6.49, 0, INK, LOOK.metal, 8)
  b.ball(.172, 0, RISE + 6.01, 0, GLINT, LOOK.metal)
  b.ball(.065, 0, RISE + 7.35, 0, 0xff461b, LOOK.lamp)
  shapes.push({ kind: 'post', r: 1.412, h: 2.29, at: [0, RISE + 1.145, 0] },
    { kind: 'post', r: 1.72, h: 2.28, at: [0, Y, 0] },
    { kind: 'post', r: 1.28, h: 1.17, at: [0, RISE + 5.03, 0] })
  const rotor = new THREE.Group(), lens = new Batch()
  lens.cyl(.63, .63, 1.58, 0, Y, 0, INK, LOOK.metal, 18)
  for (let i = -5; i <= 5; i++) {
    const r = .917 - .008 * i * i
    lens.cyl(r, r - .056, .123, 0, Y + i * .137, 0, i % 2 ? 0xf0a53c : 0xf9c759, LOOK.glow, 24)
  }
  lens.cyl(.773, .776, .473, 0, Y, .831, BRASS, LOOK.metal, 24, { rx: Math.PI / 2 })
  lens.ball(.724, 0, Y, 1.113, WHITE, LOOK.lamp, { s: [1, 1, .34] })
  for (let i = 1; i <= 6; i++) lens.ring(.109 * i, .023, 0, Y, 1.38 - i * i * .0049, GLINT, LOOK.lamp, {}, 26)
  rotor.add(lens.mesh(false), beam())
  return rotor
}
