import type { Vector3 } from 'three'
import { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import { place, type Site } from '../context.ts'
import { TIDE } from '../harbour/chart.ts'
import type { Bank, Crossing } from '../harbour/crossing.ts'
import { bench, bin } from '../props.ts'
import { lamp } from '../streetlight.ts'
import { RIVER } from './avenues.ts'
import { fit } from './fittings.ts'
import { ferryButton, landingShelter } from './landingkit.ts'
import { Machine } from './machine.ts'
import { bikes, outside, pad, path, picnic, roses, tree } from './outside.ts'

export const DECK = TIDE + .39, SHORE = 21, PIER = -67
const shelter = 38.64, offset = 5.23, teal = 0x195159, ochre = 0xe5a633
const { PI } = Math

export function underShelter(p: Vector3) {
  return Math.abs(Math.abs(p.x - RIVER.x) - shelter) < 3.6 && Math.abs(p.z - PIER + offset) < 1.75 && p.y < 3.16
}

/** Local positive z points inland. The ramp passes through a break in
 * the parapet, with no step where the slope meets the boarding pier. */
function pier(s: Site, e: Bank) {
  const x = RIVER.x + SHORE * e, ry = PI / 2 * e, run = 5.47
  const b = new Batch(), shapes: Shape[] = []
  const d = RIVER.half - SHORE, radius = 1.734, mid = (d - radius) / 2, len = d + radius
  const rise = DECK + .045, slope = Math.atan2(rise, run), incline = Math.hypot(run, rise)
  const y = DECK - rise / 2 - .09 / Math.cos(slope)
  b.box(2.46, .27, len, 0, DECK - .188, mid, 0x724735, LOOK.wood, 0)
  b.box(2.46, .18, incline, 0, y, d + run / 2, 0xc19c73, LOOK.wood, 0, { rx: slope })
  for (let i = 0; i < 26; i++)
    b.box(2.47, .061, len / 26 - .012, 0, DECK - .03, mid + len * ((i + .5) / 26 - .5),
      i % 3 === 0 ? 0xd89a60 : 0xbe8352, LOOK.wood, .006)
  shapes.push({ kind: 'box', half: [1.235, .159, len / 2], at: [0, DECK - .159, mid] },
    { kind: 'box', half: [1.23, .09, incline / 2], at: [0, y, d + run / 2], rx: slope })
  const gap = e * 1.168
  b.box(.181, .017, 1.83, gap, DECK + .009, 0, ochre, LOOK.enamel, 0)
  for (const side of [-1, 1]) {
    const u = 1.171 * side
    for (const a of [-1.53, 1.44, 4.21, 6.92]) {
      b.cyl(.083, .106, DECK + 1, u, (DECK + 1) / 2, a, teal, LOOK.paint, 9)
        .cyl(.118, .121, .117, u, DECK + 1, a, 0xffe4af, LOOK.enamel, 9)
      shapes.push({ kind: 'post', r: .11, h: DECK + 1, at: [u, (DECK + 1) / 2, a] })
    }
    const start = side === e ? 1.44 : -1.53, span = d - start
    for (const height of [.47, .925]) {
      b.box(.081, .075, span, u, DECK + height, (d + start) / 2, teal, LOOK.metal, 0)
        .box(.081, .075, incline, u, DECK + height - rise / 2, d + run / 2, teal, LOOK.metal, 0, { rx: slope })
    }
    shapes.push({ kind: 'box', half: [.054, .5, span / 2], at: [u, DECK + .47, (d + start) / 2] },
      { kind: 'box', half: [.054, .5, incline / 2], at: [u, DECK + .45 - rise / 2, d + run / 2], rx: slope })
    for (const t of [.475, .963]) b.cyl(.069, .076, .98, u, DECK + .488 - t * rise, d + run * t, teal, LOOK.paint, 9)
    b.cyl(.113, .113, 1.88, u, DECK + 1.993, -1.53, teal, LOOK.metal, 9)
    shapes.push({ kind: 'post', r: .113, h: 1.88, at: [u, DECK + 1.993, -1.53] })
  }
  b.box(2.39, .09, .074, 0, DECK + .92, -1.53, teal, LOOK.metal, 0)
  shapes.push({ kind: 'box', half: [1.19, .47, .055], at: [0, DECK + .46, -1.53] })
  b.box(2.75, .635, .139, 0, DECK + 2.75, -1.53, teal, LOOK.enamel, .02)
  shapes.push({ kind: 'box', half: [1.38, .32, .074], at: [0, DECK + 2.75, -1.53] })
  const title = sign([e > 0 ? 'WEST BANK' : 'EAST MARKET'], 2.61, .52, { bg: '#194b52', ink: '#fff1d4', border: '#dfad4e', res: 104 })
  title.rotation.y = ry
  title.position.set(...place(x, PIER, ry)(0, DECK + 2.75, -1.454))
  s.scene.add(title)
  s.add({ name: 'Water taxi pier', nature: 'fixed', cover: 'street', at: [x, 0, PIER], ry, value: 2670, shapes, object: b.mesh() })
}

function waitingRoom(s: Site, e: Bank, boat: Thing, route: Crossing) {
  const x = RIVER.x + e * shelter, z = PIER - offset
  const at = [x, 0, z] as const
  s.goods.of('shelter', b => landingShelter(b, false), at, 0, b => landingShelter(b, true))
  const shapes: Shape[] = [{ kind: 'box', half: [3.6, .19, 1.75], at: [0, 3.03, 0] }]
  for (const side of [-1, 1]) {
    for (const d of [-1, 1]) shapes.push({ kind: 'post', h: 3.03, r: .126, at: [side * 3.26, 1.51, d * 1.39] })
    bench(s, [x + 1.452 * side, z - .39])
  }
  s.add({ name: 'Landing shelter', nature: 'fixed', at, value: 950, cover: 'building', shapes })
  bin(s, [x + 4.625 * e, z])
  const phone = fit(s, outside, x - e * 3.77, PIER - 1.76, e * PI / 2, {
    name: 'Water taxi call box', size: [.57, 1.42, .5], model: ferryButton, mass: 39,
  })
  const m = new Machine(s, phone, 'Water taxi', 'Call', [0, 1.057, .259])
  const light = m.part('taxi signal', b => b.cyl(.083, .083, .124, 0, 0, 0, 0xffe59e, LOOK.lamp, 10), 0, 1.425, 0)
  m.available = () => boat.state === 'home' && (route.moving || route.bank !== e)
  m.power(light)
  m.use = guest => {
    route.call(e)
    m.play('ding')
    guest.say('Water taxi on its way')
    m.run(t => {
      light.show(t % .87 < .57)
      if (boat.state !== 'home' || !route.moving && route.bank === e) {
        light.show(false)
        m.stop('Call')
      }
    })
  }
}

export function landings(s: Site, boat: Thing, route: Crossing) {
  for (const e of [-1, 1] as const) {
    pier(s, e)
    waitingRoom(s, e, boat, route)
    const x = RIVER.x + 39.49 * e
    pad(s, x, PIER - .4, 12.84, 14.16, 0xd4bd9d)
    bikes(s, x + e * .78, PIER + 4.91)
    for (const side of [-1, 1]) {
      lamp(s, [x + 5.35 * e, PIER + 3.13 * side], 0)
      if (side > 0) tree(s, { x: x - 4.26 * e, z: PIER + 4.52 }, 'cherry', e)
    }
  }
  path(s, 3.17, [[87, PIER], [123, PIER]])
  for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
    tree(s, { x: 99 + 5.6 * i, z: PIER + 3.89 * side }, i % 4 ? 'maple' : 'plane', i)
    if (i % 2) lamp(s, [96.23 + 5.6 * i, PIER + 2.48 * side], 0)
  }
  path(s, 3.29, [[209, PIER], [226, PIER]])
  path(s, 3.29, [[217, PIER], [217, -35.25], [226.34, -35.25]])
  path(s, 2.58, [[217, -35.25], [217, -21.8]])
  for (const d of [-1, 1]) {
    for (const zz of [-57, -45, -29]) {
      const x = 215 + d * 7.49
      pad(s, x, zz, 6.1, 4.93, 0xccae89)
      picnic(s, x, zz, d * .083)
      lamp(s, [x + d * 2.01, zz - 2.05], 0)
    }
    for (const zz of [-73, -62, -51, -40, -24]) tree(s, { x: 218 + 4.21 * d, z: zz }, 'plane', d + zz)
    for (const zz of [-57, -46, -39]) roses(s, 217 + 2.66 * d, zz, PI / 2, Math.abs(zz % 3))
  }
}
