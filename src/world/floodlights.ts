import * as THREE from 'three'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK, surfaceUniforms } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { FIELD } from './football.ts'
import { flag } from './flag.ts'

/** The turf catches a broad pool from each standing floodlight. A struck
 * light goes out at the head as well as on the field below it. */
export function floodlights(s: Site): () => void {
  const corners = new THREE.Vector4()
  const towers: Thing[] = []
  const { z, length, width } = FIELD
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const corner = new THREE.Group()
    const pennant = flag(.57, .365, side < 0 ? 0xd73b28 : 0x3268bc, side * 7 + end * 4, .95)
    pennant.position.set(.017, .535, 0)
    pennant.rotation.y = -.37
    corner.add(prototype('corner-pole', b => {
      b.cyl(.022, .026, 1.5, 0, 0, 0, 0xfff4cc, LOOK.gloss, 8)
      b.cyl(.052, .08, .16, 0, -.67, 0, 0x956339, LOOK.rubber, 8)
      b.ball(.037, 0, .749, 0, 0xffd63b, LOOK.gloss)
    }), pennant)
    s.add({ name: 'Corner flag', nature: 'bolted', cover: 'street', value: 160, mass: 3, grip: 8,
      at: [side * (length + .086), .75, z + end * (width + .086)], object: corner,
      shapes: [{ kind: 'post', r: .034, h: 1.5 }], onKnock: t => s.sound.play('snap', { at: t.home.p }) })
    const g = new THREE.Group(), x = side * 20.7, dz = end * 10.48
    const beam = new Batch(), lamps = new Batch()
    beam.cyl(.11, .162, 8.41, 0, 0, 0, 0x777b87, LOOK.metal, 10)
    beam.cyl(.21, .235, .63, 0, -3.875, 0, 0x464857, LOOK.metal, 10)
    for (const y of [-2.83, .8, 3.47]) beam.cyl(.175, .175, .16, 0, y, 0, 0xe4dbcd, LOOK.paint, 10)
    const head = new THREE.Group()
    const back = new Batch().box(2.23, 1.18, .285, 0, 0, 0, 0x393e54, LOOK.metal, .07)
    for (let i = 0; i < 4; i++) for (const row of [-1, 1]) {
      const dx = (i - 1.5) * .534, y = row * .269
      back.cyl(.241, .2, .19, dx, y, .189, 0xa59e91, LOOK.metal, 12, { rx: Math.PI / 2 })
      lamps.cyl(.208, .208, .016, dx, y, .284, 0xfff5cc, LOOK.lamp, 12, { rx: Math.PI / 2 })
    }
    const face = lamps.mesh(false)
    head.add(back.mesh(), face)
    head.rotation.x = .5
    head.position.y = 4.3
    g.add(beam.mesh(), head)
    towers.push(s.add({ name: 'Floodlights', nature: 'bolted', cover: 'street', value: 670, mass: 75, grip: 270,
      at: [x, 4.21, z + dz], ry: Math.atan2(-x, -dz), object: g,
      shapes: [{ kind: 'post', r: .147, h: 8.42 }, { kind: 'box', half: [1.12, .59, .218], at: [0, 4.3, 0], rx: .5 }],
      onKnock: t => { face.visible = false; s.sound.play('fizz', { at: t.home.p }) },
      onReset: () => { face.visible = true },
    }))
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 20.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { corners: { value: corners } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 turf;
      void main() {
        turf = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec4 corners;
      varying vec2 turf;
      float lamp(vec2 p) {
        vec2 d = (p - vec2(10., 4.7)) / vec2(17., 10.);
        return pow(max(0., 1. - dot(d,d)), 1.65);
      }
      void main() {
        vec4 pools = vec4(lamp(-turf), lamp(vec2(-turf.x, turf.y)), lamp(vec2(turf.x, -turf.y)), lamp(turf));
        float edge = 1. - smoothstep(.82, 1., max(abs(turf.x) / 20., abs(turf.y) / 10.1));
        gl_FragColor = vec4(vec3(.109, .177, .079) * dot(corners, pools) * edge, 1.);
      }`,
  }))
  ground.position.set(0, .022, z)
  ground.visible = false
  s.scene.add(ground)
  return () => {
    const night = THREE.MathUtils.smoothstep(surfaceUniforms.uLit.value, 1.54, 2.65)
    ground.visible = !!night
    if (night) towers.forEach((t, i) => corners.setComponent(i, t.state === 'home' && !t.knocked ? night : 0))
  }
}
