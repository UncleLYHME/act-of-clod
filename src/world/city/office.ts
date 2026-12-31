import { MathUtils, Vector3 } from 'three'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { ItemKey } from '../rooms/items.ts'
import type { Lot } from './blocks.ts'
import type { furnish } from './contents.ts'
import { readingChair } from './fittings.ts'
import { Machine } from './machine.ts'

const work: readonly ItemKey[] = ['planning', 'mail', 'safe', 'typists', 'servers', 'redtape']
const right = Math.PI / 2
const paper = [0xffedcf, 0xcceaea, 0xfdcab5, 0xdde7ef, 0xf8e1e5, 0xf5efe0]

/** The copier has a working scanner, but the feed is still broken.
 * A stack accumulates until somebody pulls it free. */
export function copier(s: Site, thing: Thing, v: number) {
  const m = new Machine(s, thing, 'Photocopier', 'Copy', [.2, .83, .385])
  m.eyeLevel = .859
  const lamp = m.part('scan', b => b.box(.047, .017, .703, 0, 0, 0, 0x6af2ff, LOOK.lamp, 0))
  m.power(lamp)
  const copies = Array.from({ length: 6 }, () => m.part('papers' + v, b => {
    b.box(.293, .013, .326, 0, 0, 0, paper[v]!, LOOK.matte, 0)
      .box(.119, .004, .041, -.04, .008, -.077, 0x405979, LOOK.matte, 0)
    for (let i = 0; i < 5; i++) b.box(.201, .005, .01, -.003, .008, -.022 + i * .029, 0x353644, LOOK.matte, 0)
  }))
  m.use = () => {
    if (m.verb === 'Unjam') {
      const at = copies.at(-1)!.position(new Vector3())
      for (const page of copies) page.show(false)
      m.play('paper')
      s.particles.burst('paper', at, { n: 6, color: paper[v]!, push: { x: 0, y: 2.02, z: 0 }, size: .249, speed: 1.93, life: 3.32 })
      m.stop('Copy')
      return
    }
    m.play('typewriter', .59)
    let sheets = 0
    m.run(t => {
      lamp.pose(-.458 + .82 * MathUtils.smoothstep(t, 0, .95), .981, 0).show(t < .96)
      for (const [i, sheet] of copies.entries()) {
        const u = MathUtils.smoothstep(t, .477 + i * .234, .736 + i * .234)
        if (!u) break
        if (sheets <= i) {
          sheets++
          m.play('paper', .33)
        }
        sheet.pose(.222 + .322 * u, .719 - u * .074 + i * .019, 0, (i % 3 - 1) * .117, 0, -.242).show()
      }
      if (t >= 1.96) {
        m.play('denied', .44)
        m.stop('Unjam')
      }
    })
  }
  return m
}

export function office(s: Site, l: Lot, put: ReturnType<typeof furnish>) {
  const v = l.variant
  put('desk', 0, -2.801)
  put(work[v]!, -3.665, -4.958)
  put(v === 2 ? 'bigstamp' : 'whiteboard', -.057, -5.106)
  put('cabinet', -5.226, -5.154)
  put('cabinet', -6.023, -5.154)
  put('cooler', -5.853, -.44)
  put('boardroom', -3.566, -1.856)
  for (const e of [-1, 1]) {
    readingChair(s, l, -3.586 + e * .57, -.49, Math.PI)
    put('sofa', e * 4.584, 2.368, -e * right)
    put('monstera', e * 5.389, 4.698)
  }
  put('coffee', 5.892, -4.389, -right)
  put(v === 4 ? 'phonebank' : 'mail', 3.621, -5.037)
  put('vending', 6.066, -.93, -right)
  return copier(s, put('copier', 2.844, -.664), v)
}
