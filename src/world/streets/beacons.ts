import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { keepWithParent } from '../../gfx/pool.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { LOOP } from '../layout.ts'
import { ZEBRAS } from './plan.ts'

const BLACK = 0x243045, CREAM = 0xfff1da, AMBER = 0xffb127

/** Unsignalised crossings have no call button. The two lamps flash
 * together, just behind the dropped kerb. A broken post goes dark. */
export function beacons(s: Site): () => void {
  const pairs = ZEBRAS.flatMap(({ x, z, across }, i) => [-1, 1].map(e => {
    const root = new THREE.Group(), side = e * (LOOP.half + .52), along = -e * 1.62
    const upright = prototype('belisha', b => {
      b.cyl(.097, .153, .32, 0, -1.184, 0, BLACK, LOOK.metal, 10)
      for (let j = 0; j < 9; j++) b.cyl(.063, .063, .244, 0, -.91 + j * .244, 0, j % 2 ? BLACK : CREAM, LOOK.paint, 10)
      b.cyl(.124, .082, .178, 0, 1.169, 0, BLACK, LOOK.gloss, 10)
        .cyl(.088, .122, .064, 0, 1.594, 0, BLACK, LOOK.gloss, 10)
    })
    const off = keepWithParent(prototype('belisha-off', b => b.ball(.192, 0, 1.411, 0, 0xe78a21, LOOK.gloss)))
    const on = keepWithParent(prototype('belisha-on', b => b.ball(.192, 0, 1.411, 0, AMBER, LOOK.lamp)))
    root.add(upright, off, on)
    root.userData.stir = 0
    on.visible = false
    const thing = s.add({
      name: 'Zebra beacon', nature: 'bolted', cover: 'street', value: 155, mass: 26, grip: 86,
      at: [x + (across ? along : side), 1.36, z + (across ? -side : along)], object: root,
      shapes: [{ kind: 'post', r: .088, h: 2.62, at: [0, -.047, 0] },
        { kind: 'ball', r: .192, at: [0, 1.411, 0] }],
      debris: { bit: 'shard', color: [AMBER, CREAM], n: 8 },
      onSmack: (_, hit) => s.sound.play('ding', { at: hit.at, k: .63 }),
      onKnock: t => s.sound.play('snap', { at: t.body.translation() }),
    })
    return { thing, root, off, on, phase: i * .413 }
  }))
  return () => {
    for (const { thing, root, off, on, phase } of pairs) {
      const lit = thing.state === 'home' && (s.time + phase) % 1.24 < .62
      if (lit === on.visible) continue
      on.visible = lit
      off.visible = !lit
      root.userData.stir++
    }
  }
}
