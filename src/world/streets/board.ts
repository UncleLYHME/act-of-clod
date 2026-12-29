import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'

const angle = .269
const OAK = 0xc28a53, PANEL = 0x283538, CHALK = '#fff0c8'

/** Folding chalkboard. Leave the top hinge in the middle and carry
 * both faces with the frame when somebody kicks a leg out. */
export function chalkboard(s: Site, lines: string[], x: number, z: number, yaw: number): void {
  const object = new THREE.Group()
  object.add(prototype('sandwich-board', b => {
    for (const e of [-1, 1]) {
      const slope = { rx: -angle * e }
      const dz = .176 * e
      b.box(.857, .956, .048, 0, .061, dz, PANEL, LOOK.matte, 0, slope)
        .box(.942, .07, .063, 0, .535, .046 * e, OAK, LOOK.wood, .008, slope)
        .box(.929, .088, .091, 0, -.412, .31 * e, OAK, LOOK.wood, .011, slope)
      for (const k of [-1, 1]) {
        b.box(.068, 1.296, .074, k * .432, -.014, dz + .023 * e, OAK, LOOK.wood, .009, slope)
      }
      b.box(.027, .026, .547, e * .433, -.298, 0, 0xe6b137, LOOK.metal, 0)
    }
    b.cyl(.047, .047, .966, 0, .601, 0, PANEL, LOOK.metal, 10, { rz: Math.PI / 2 })
  }))
  for (const e of [-1, 1]) {
    const face = sign(lines, .781, .864, { bg: '#183330', ink: CHALK, border: '#efbb61', res: 224 })
    face.position.set(0, .067, e * .204)
    face.rotation.set(-angle, e > 0 ? 0 : Math.PI, 0, 'YXZ')
    object.add(face)
  }
  s.add({ name: 'Chalkboard', nature: 'bolted', cover: 'street', at: [x, .663, z], ry: yaw,
    shapes: [-1, 1].map(e => ({ kind: 'box', half: [.464, .642, .041], at: [0, 0, .185 * e], rx: -angle * e })),
    mass: 4.6, friction: .76, grip: 12, value: 75, object,
    onKnock: t => s.sound.play('clatter', { at: t.home.p, k: .54 }) })
}
