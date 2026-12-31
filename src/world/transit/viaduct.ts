import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { AVENUE, crown, kerb } from '../city/avenues.ts'
import { gap, lots } from '../city/blocks.ts'
import { laybys, streetLights } from '../city/boulevards.ts'
import { pullIns } from '../city/calls.ts'
import { depots } from '../fuel/locations.ts'
import { workshops } from '../garage/locations.ts'
import { lines, shafts, yaw, type Line } from './lines.ts'

const STONE = 0xc3bcb0, TEAL = 0x225e63, STEEL = 0x444752
export const BASE = 1.34
const pavement = AVENUE + .39

type Pier = { x: number; z: number; turn: number; span: number; floor: number; y: number }
function supports() {
  const lights = streetLights().flatMap(p => p.bin ? [p, p.bin] : [p])
  const drives = [...depots, ...workshops]
  const doors = lots.map(l => ({ x: l.x + (l.path + 1.72) * l.sin, z: l.z + (l.path + 1.72) * l.cos,
    half: l.use === 'shed' ? 3.23 : 1.45 }))
  const out: Pier[] = []
  const place = (line: Line, along: number, side: number, span = pavement) => {
    const cross = line.axis + side * span
    const x = line.across ? along : cross, z = line.across ? cross : along
    const turn = line.across ? (side === 1 ? Math.PI : 0) : -side * Math.PI / 2
    const bridge = line.across && along < 226
    if (!bridge) {
      // Keep a clear sightline around dropped crossings, leave space
      // for the same bends in the pavement as pedestrians take.
      for (const delta of [-2, 0, 2])
        if (kerb(x + (line.across ? delta : 0), z + (line.across ? 0 : delta)) < .35) return false
      if (pullIns.some(p => gap(p, x, z) < 1.2) || shafts.some(p => gap(p, x, z) < 3.12) || laybys.some(p => gap(p, x, z) < 3.54) ||
        drives.some(p => Math.abs(x - p.x) < 4 && Math.abs(z - p.z) < (p.drive ?? 18) + 1) ||
        doors.some(p => Math.abs(x - p.x) < p.half && Math.abs(z - p.z) < p.half) ||
        lights.some(p => (x - p.x) ** 2 + (z - p.z) ** 2 < 1.56 ** 2)) return false
    }
    out.push({ x, z, turn, span, floor: line.floor, y: bridge ? crown(along) : 0 })
    return true
  }
  for (const l of lines) {
    const start = l.across ? 232 : l.start + 5
    if (l.across) {
      // Share the suspension bridge. These sit over the parapet,
      // leaving both raised footways and the river channel open.
      for (const t of [92, 110, 136, 167, 198, 224])
        place(l, t, t === 92 ? -1 : 1, t < 110 ? pavement : 6.31)
    }
    const count = Math.ceil((l.end - start) / 23)
    for (let i = 0; i < count; i++) {
      const t = start + (i + .5) * (l.end - start) / count
      for (const shift of [0, 3, -3, 5, -5, 7, -7, 9, -9]) {
        const side = i % 2 ? 1 : -1
        if (place(l, t + shift, side) || place(l, t + shift, -side)) break
      }
    }
  }
  return out
}
export const piers = supports()

function pillar(b: Batch, top: number, reach: number, draft: boolean) {
  b.box(.71, top, .55, 0, top * .5, 0, STONE, LOOK.plaster, 0)
  b.box(1.04, .49, reach + 1.73, 0, top - .245, (reach + .94) / 2, TEAL, LOOK.metal, 0)
  b.box(.57, .36, 2.66, 0, top - 1.08, .98, STONE, LOOK.plaster, 0, { rx: -.61 })
  if (!draft) {
    b.box(.79, .66, .64, 0, .33, 0, TEAL, LOOK.metal, .048)
    b.box(.77, .109, .61, 0, .73, 0, 0xeb9a30, LOOK.enamel, .014)
    b.box(.81, .14, .65, 0, top - .519, 0, 0xecab57, LOOK.enamel, .021)
    b.box(.37, .076, 1.9, 0, top - .504, reach, 0xfbeaca, LOOK.lamp, .01)
  }
}

function track(b: Batch, length: number, draft: boolean) {
  b.box(2.44, .46, length, 0, -1.11, 0, STONE, LOOK.plaster, 0)
  for (const e of [-1, 1]) {
    b.box(.123, .43, length, e * 1.19, -.98, 0, TEAL, LOOK.metal, 0)
    b.box(.109, .14, length, e * .765, -.75, 0, STEEL, LOOK.metal, 0)
    if (!draft) b.box(.135, .027, length, e * .765, -.695, 0, 0xb9c3c1, LOOK.metal, 0)
  }
  if (draft) return
  const count = Math.round(length / .74)
  for (let i = 0; i < count; ++i)
    b.box(2.11, .08, .26, 0, -.841, length * ((i + .5) / count - .5), 0x76645c, LOOK.matte, 0)
}

export function viaduct(s: Site) {
  for (const p of piers) {
    const h = p.floor - BASE - p.y
    const at = [p.x, p.y, p.z] as const
    s.goods.of('skyrail-pier-' + [p.span, h], b => pillar(b, h, p.span, false), at, p.turn,
      b => pillar(b, h, p.span, true))
    s.add({ name: 'Railway pier', at, ry: p.turn, nature: 'fixed', value: 0, cover: 'street', shapes: [
      { kind: 'box', half: [.394, h / 2, .32], at: [0, h / 2, 0] },
      { kind: 'box', half: [.52, .245, (p.span + 1.73) / 2], at: [0, h - .245, (p.span + .94) / 2] },
    ] })
  }

  for (const line of lines) {
    const { start, end, floor, axis, across } = line
    // Short repeated sections are culled with the houses. A continuous
    // collider keeps a walker on the tracks from tripping on each joint.
    const pieces = Math.ceil((end - start) / 13), length = (end - start) / pieces
    const at = (t: number) => [across ? t : axis, floor, across ? axis : t] as const
    for (let k = 0; k < pieces; k++)
      s.goods.of('skyrail-' + line.name, b => track(b, length, false), at(start + length * (k + .5)), yaw(line), b => track(b, length, true))
    s.add({ name: line.name + ' viaduct', nature: 'fixed', at: at((start + end) / 2), ry: yaw(line), cover: 'street',
      value: 0, shapes: [{ kind: 'box', half: [1.251, .33, (end - start) / 2], at: [0, -1.01, 0] }] })
    for (const t of [start, end]) {
      const point = at(t)
      s.scenery.at(...point, yaw(line), () => {
        s.scenery.box(2.26, .43, .37, 0, .12, 0, 0xb23e2a, LOOK.metal, .034)
        for (const e of [-1, 1]) {
          s.scenery.box(.16, .842, .24, e * .77, -.298, 0, STEEL, LOOK.metal, .016)
          s.scenery.box(.35, .28, .39, e * .77, .116, 0, 0xf9d369, LOOK.enamel, .02)
        }
      })
      s.add({ name: 'Buffer stop', nature: 'fixed', at: point, ry: yaw(line), cover: 'street', value: 0,
        shapes: [{ kind: 'box', half: [1.13, .51, .17], at: [0, -.171, 0] }] })
    }
  }
}
