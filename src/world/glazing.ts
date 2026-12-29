import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import { place, type Site } from './context.ts'

const BAR = 1.06, SILL = .145, TOP = 2.263
const IRON = 0xdce4ce, TRIM = 0x66958b
const rows = [[SILL, BAR - .027], [BAR + .027, TOP]] as const

/** A blow goes through one light. It takes considerably more momentum
 * to pull the surrounding glazing bars away from their sill and lintel. */
export function sash(s: Site, centre: readonly [number, number, number], ry: number, width: number, count: number, value: number): void {
  const at = place(centre[0], centre[2], ry)
  const pitch = width / count, panes: Thing[] = []
  const shapes: Shape[] = [{ kind: 'box', half: [width / 2, .027, .0435] }]
  const middle = (TOP + SILL) * .5 - BAR, height = TOP - SILL
  for (let i = 0; i < count; ++i) {
    const x = (i - count / 2) * pitch
    if (i) shapes.push({ kind: 'box', half: [.024, height / 2, .038], at: [x, middle, 0] })
    for (const [lo, hi] of rows) {
      panes.push(s.pane({
        name: 'Greenhouse', solid: true, depth: .016, value, ry,
        w: pitch - .041, h: hi - lo, at: at(x + pitch / 2, (lo + hi) / 2, 0),
      }))
    }
  }
  s.add({
    name: 'Glazing bars', nature: 'bolted', cover: 'building', value: 115, mass: 4 + count * 2,
    grip: 175, at: at(0, BAR, 0), ry, shapes,
    debris: { bit: 'crumb', n: 10, color: [IRON, TRIM] },
    object: prototype('sash/' + count + '/' + width, b => {
      b.box(width, .054, .087, 0, 0, 0, IRON, LOOK.paint, 0)
      for (let i = 1; i < count; i++) {
        const x = (i - count / 2) * pitch
        b.box(.048, height, .076, x, middle, 0, IRON, LOOK.paint, 0)
        for (const e of [-1, 1]) {
          b.box(.068, .074, .009, x, 0, e * .045, TRIM, LOOK.metal, 0)
          b.cyl(.012, .012, .008, x, 0, e * .051, IRON, LOOK.metal, 6, { rx: Math.PI / 2 })
        }
      }
    }),
    onKnock: frame => {
      if (frame.state === 'home') { frame.knocked = false; return }
      s.sound.play('snap', { at: frame.home.p })
      let shattered = false
      for (const pane of panes) {
        if (pane.state === 'gone') continue
        pane.remove()
        s.events.smashed(pane, pane.home.p)
        s.particles.burst('shard', pane.home.p, { n: 7, speed: 2.6, size: .1, life: .86, color: pane.spec.debris!.color })
        shattered = true
      }
      if (shattered) s.sound.play('glass', { at: frame.home.p })
    },
  })
}
