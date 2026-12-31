import { Group } from 'three'
import { prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'
import { bench } from '../props.ts'
import { markers, restStops } from './greenway.ts'
import { pad } from './outside.ts'
import { blazes, lookout } from './lookout.ts'
import { waypost } from './waypost.ts'

export function trailheads(s: Site) {
  lookout(s)
  blazes(s)
  for (const [x, z, heading] of restStops) {
    const yaw = heading * Math.PI / 2
    pad(s, x + Math.sin(yaw) * .54, z + Math.cos(yaw) * .54, 3.6, 1.96, 0xd8c19e, .002, undefined, yaw)
    bench(s, [x, z, yaw])
  }
  for (const [x, z, heading, left, right] of markers) {
    const g = new Group()
    const post = prototype('forest sign', waypost)
    post.position.y = -1.5
    g.add(post)
    for (const e of [-1, 1]) {
      const label = (text: string, y: number) => {
        const face = sign([text.toUpperCase()], 2.24, .355, { bg: '#1b4937', ink: '#fff1ce', res: 116 })
        face.position.set(0, y - 1.5, e * .151)
        if (e < 0) face.rotation.y = Math.PI
        g.add(face)
      }
      if (left === 'Clod Peak') {
        label(left, 2.61)
        label(e > 0 ? '↑ ' + right : '↓ East woods', 2.16)
      } else {
        label('← ' + (e > 0 ? left : right), 2.61)
        label((e > 0 ? right : left) + ' →', 2.16)
      }
    }
    s.add({
      name: 'Trail sign', at: [x, 1.5, z], ry: heading * Math.PI / 2,
      cover: 'street', nature: 'bolted', value: 170, mass: 32, grip: 120, object: g,
      shapes: [{ kind: 'post', r: .132, h: 3 }, { kind: 'box', half: [1.245, .44, .151], at: [0, .885, 0] }],
      debris: { bit: 'crumb', color: [0x7d5738, 0x1b4937], n: 8 },
    })
  }
}
