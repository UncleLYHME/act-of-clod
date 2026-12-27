import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { notice } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { place, type Site } from './context.ts'
import type { Shop } from './specs.ts'

export interface Board {
  name: string
  lines: readonly string[]
  w: number
  h: number
  bg: string
  ink: string
  trade?: Shop['goods']
  at: readonly [number, number, number]
  ry?: number
  value?: number
  /** Two legs of this length underneath, for signs that stand on their own. */
  legs?: number
}

let boards = 1

/** A sign in two halves. Hit one and it snaps off, tips and falls; the other thinks about it, then follows. */
export function board(s: Site, o: Board): Thing[] {
  const ry = o.ry ?? 0, { face, write } = notice(o.lines, o.w, o.h, o), legs = o.legs ?? 0
  const halves: Thing[] = [], id = boards++
  // single letters mean what they say
  if (o.lines.join('').length > 1) s.board(o.name, o.lines, o.at, write)
  for (const e of [-1, 1] as const) {
    const w = o.w / 2, g = new THREE.Group()
    for (const side of [1, -1]) {
      // each half shows its own half of the lettering, on both sides
      const right = e * side > 0, m = face(right ? 0.5 : 0, right ? 1 : 0.5)
      m.position.z = side * 0.075
      if (side < 0) m.rotation.y = Math.PI
      g.add(m)
    }
    const back = new Batch().box(w + 0.06, o.h + 0.14, 0.12, e * 0.03, 0, 0, 0xe9dfc8, LOOK.paint, 0.03)
    if (legs) back.cyl(0.06, 0.06, legs + o.h, e * w * 0.35, -legs / 2, -0.1, 0x8a5227, LOOK.wood, 8)
    g.add(back.mesh())
    const x = (e * w) / 2
    halves.push(s.add({
      name: o.name, cover: 'street', value: o.value ?? 320, nature: 'bolted', tally: { what: 'signs', id }, at: place(o.at[0], o.at[2], ry)(x, o.at[1], 0), ry, mass: 24, grip: 55, object: g, friction: 0.6, bounce: 0.15,
      shapes: [{ kind: 'box', half: [w / 2, o.h / 2, 0.08] }, ...(legs ? [{ kind: 'post' as const, r: 0.07, h: legs, at: [e * w * 0.35, -legs / 2 - o.h / 2, -0.1] as const }] : [])],
      debris: { bit: 'crumb', color: [0xe9dfc8, 0xb87a44], n: 14 },
      onKnock: (t) => {
        // still up, so nothing has snapped, and the next blow counts as the first
        if (t.state === 'home') {
          t.knocked = false
          return
        }
        s.sound.play('snap', { at: t.home.p })
        const other = halves.find((x2) => x2 !== t)
        if (other?.state === 'home') s.later(0.45, () => {
          if (other.state !== 'home') return
          other.loosen()
          other.body.setAngvel({ x: 1.6 * Math.cos(ry), y: 0, z: e * 1.8 }, true)
          s.sound.play('creak', { at: other.home.p })
        })
      },
    }))
  }
  return halves
}
