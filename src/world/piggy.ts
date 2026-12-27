import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'
import { board } from './signage.ts'

/** The bank's promotional pig. A broken one discharges the cash and then the security dye. */
export function piggy(s: Site): void {
  const x = 13.2, z = -54.6, blush = 0xf58089, pink = 0xf8adb0
  const sign = board(s, { name: 'Savings guarantee', lines: ['SAFE AS HOUSES'], at: [x, KERB + 0.72, z + 1.53], w: 4.1, h: 0.8, bg: '#173e4a', ink: '#ffdc79', legs: 0.32 })
  const object = prototype('piggy', b => {
    b.ball(1.68, 0, 0, 0, blush, LOOK.gloss, { s: [1.14, 0.92, 1] })
    for (const e of [-1, 1]) {
      b.cyl(0.04, 0.48, 0.94, e * 0.9, 1.44, 0.32, blush, LOOK.gloss, 8, { rz: -e * 0.36 })
      b.ball(0.22, e * 0.72, 0.36, 1.5, 0x241f37, LOOK.gloss)
      b.ball(0.06, e * 0.72 - 0.05, 0.44, 1.7, 0xfff7ea, LOOK.glow)
      for (const back of [-1, 1]) b.cyl(0.36, 0.27, 0.78, e * 0.93, -1.34, back * 0.75, pink, LOOK.gloss, 10)
      b.ball(0.11, e * 0.23, -0.12, 1.99, 0xa63d57, LOOK.matte)
    }
    b.ball(0.55, 0, -0.12, 1.69, pink, LOOK.gloss, { s: [1.17, 0.73, 0.62] })
    b.cyl(0.74, 0.74, 0.2, 0, 1.76, -0.3, 0xffbe28, LOOK.metal, 24, { rx: Math.PI / 2 })
    b.ring(0.59, 0.045, 0, 1.76, -0.18, 0xffe67c, LOOK.glow)
    b.ring(0.3, 0.075, 0, 0.42, -1.78, pink, LOOK.gloss, { ry: Math.PI / 2 })
  })
  s.add({
    name: 'The entire savings bank', at: [x, KERB + 1.73, z], cover: 'street', nature: 'bolted', grip: 95, mass: 75, value: 2400, object,
    shapes: [{ kind: 'ball', r: 1.65 }, { kind: 'ball', r: 0.52, at: [0, 1.96, -0.3] }],
    debris: { bit: 'crumb', color: [pink, blush], n: 24 },
    onKnock(t) {
      const at = new THREE.Vector3(...t.spec.at)
      t.remove()
      s.events.news('Savings evaporate. Bank blames inflation.')
      s.sound.play('crunch', { at })
      for (const half of sign) if (half.state === 'home') {
        half.loosen()
        half.body.setLinvel({ x: (half.home.p.x - x) * 3, y: 5, z: 4 }, true)
      }
      s.particles.burst('cash', at, { n: 56, speed: 8, size: 0.17, life: 4, color: [0x739951, 0xbadd8e], push: { x: 0, y: 6, z: 0 } })
      s.later(0.5, () => {
        s.particles.burst('puff', at, { n: 16, speed: 6, size: 0.62, life: 1.6, color: [0x6756d4, 0xbb65b7] })
        s.events.explode(at, 0.68)
      })
    },
  })
}
