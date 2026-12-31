import { makeRng } from '../../core/math.ts'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { alpine } from './alpine.ts'
import { kerb, STREETS } from './avenues.ts'
import { lots, point } from './blocks.ts'
import { bracken } from './bracken.ts'
import { skin } from './contents.ts'
import { reach } from './extent.ts'
import type { Plant } from './greenway.ts'
import { longWalk } from './paths.ts'
import { ascent, fromPath, highlands, terrain } from './terrain.ts'
import { weeds } from './volunteers.ts'

/** Root a tree below the downhill side of a slope. The trunk can still
 * break free and roll downhill without taking any ground cover with it. */
export function conifer(s: Site, p: Plant) {
  const { x, z, angle } = p, y = terrain(x, z)
  const style = y > 21 + 4 * Math.cos(x * .27 + z * .07) ? 2 : angle > 3.86 ? 1 : 0
  const size = p.size < 1 ? .83 : p.size > 1.3 ? 1.13 : 1
  const model = (d: boolean) => (b: Batch) => b.at(0, 0, 0, 0, () => alpine(b, d, style), size)
  const at = [x, y, z] as const
  const id = s.goods.of('alpine-' + style + '-' + size, model(false), at, angle, model(true), 'street')
  const mid = [6.6, 8.1, 4.7][style]! * size
  s.add({
    name: ['Douglas fir', 'Western hemlock', 'Ridge pine'][style]!,
    at, ry: angle, nature: 'bolted', cover: 'street', value: 410,
    mass: 64 * mid, grip: 418 * size, skin: skin(s, id),
    shapes: [
      { kind: 'post', r: .292 * size, h: mid + .45, at: [0, (mid - .45) / 2, 0] },
      { kind: 'ball', r: 1.38 * size, at: [0, 4.15 * size, 0] },
      { kind: 'post', r: .69 * size, h: mid * .85, at: [style === 2 ? .43 : 0, mid * 1.16, 0] },
    ],
    debris: { bit: 'crumb', n: 21, color: [0x684533, 0x245240, 0x477951] },
  })
}

function scrub(s: Site, x: number, z: number, style: number, yaw: number, herb = false, floor?: number) {
  const y = floor ?? terrain(x, z) - (herb ? .003 : .029)
  const plant = herb ? weeds : bracken
  s.goods.of((herb ? 'weeds' : 'bracken') + style,
    b => plant(b, false, style), [x, y, z], yaw, b => plant(b, true, style), 'ground')
}

function outcrop(s: Site, x: number, z: number, size: number, yaw: number) {
  const at = [x, terrain(x, z) - .12 * size, z] as const
  const rock = (b: Batch, d: boolean) => b.at(0, 0, 0, 0, () => {
    b.gem(1.14, 0, 0, 0, 0, 0x706d72, LOOK.matte, { s: [1.04, 1, .85], rx: .42, rz: .35 })
    b.gem(.75, 0, .71, -.02, .29, 0x938582, LOOK.matte, { s: [.93, .87, 1], rz: .45 })
    if (d) return
    b.gem(.38, 0, .25, .13, -.77, 0x645f67, LOOK.matte)
    for (let i = 0; i < 8; i++) {
      const u = Math.sin(i * 5) * .22
      b.gem(.105, 0, -.14 + u, .908 + u * .3, -.004 + .27 * Math.cos(i * 5),
        i % 3 ? 0xaba962 : 0xa39571, LOOK.matte, { s: [1.67, .45, 1] })
    }
  }, size)
  const id = s.goods.of('outcrop' + size, b => rock(b, false), at, yaw, b => rock(b, true), 'street')
  s.add({ name: 'Basalt', cover: 'street', value: 35, nature: 'fixed', at, ry: yaw, skin: skin(s, id),
    shapes: [{ kind: 'ball', r: size }, { kind: 'ball', r: .65 * size, at: [.71 * size, 0, .29 * size] }],
    debris: { bit: 'crumb', n: 4, color: [0x716a6b] },
  })
}

export function* thickets(s: Site, plans: Plant[]) {
  const r = makeRng(4727), turn = () => r.range(0, 2 * Math.PI)
  for (const [i, p] of plans.entries()) {
    if (highlands(p.x, p.z)) {
      const a = turn()
      for (let j = 0; j < (i % 3); j++) {
        const x = p.x + (j ? -1.44 : .96) * Math.cos(a), z = p.z + (j ? -1.44 : .96) * Math.sin(a)
        if (terrain(x, z) < 25 && fromPath(x, z) > 2.3) scrub(s, x, z, i % 3, turn())
      }
    }
    if (i % 340 === 0) yield
  }
  for (let i = 0; i < 2970; i++) {
    const x = r.range(209, 1325), z = r.range(-477, 439)
    if (reach(x, z) >= .976 || !highlands(x, z) || fromPath(x, z) < 5) continue
    const y = terrain(x, z)
    if (y < 8 || y > 49 || plans.some(p => Math.abs(x - p.x) < 2.7 && Math.abs(z - p.z) < 2.7)) continue
    if (y < 21 && !r.chance(.28)) continue
    outcrop(s, x, z, r.pick([.76, 1.2, 1.8]), turn())
    if (i % 5 === 0) yield
  }
  // Tuck islands of ferns between the trees along both walks. Grow
  // the narrower grasses along the contour, to keep their roots buried.
  for (const walk of [longWalk, ascent]) {
    for (let i = 1; i < walk.length; i++) {
      const [x, z] = walk[i - 1]!, [u, v] = walk[i]!
      const n = Math.hypot(u - x, v - z), dx = (u - x) / n, dz = (v - z) / n
      for (let d = 2; d < n - 1; d += r.range(1.42, 4.48)) {
        const t = (r.chance(.5) ? 1 : -1) * r.range(2.06, 3.66)
        const a = x + d * dx - t * dz, b = z + d * dz + t * dx
        if (a < 204 || fromPath(a, b) < 1.94 || terrain(a, b) > 32) continue
        const style = r.pick([0, 0, 1, 2])
        scrub(s, a, b, style, turn())
        const theta = highlands(a, b) ? Math.atan2(terrain(a + .5, b) - terrain(a - .5, b),
          terrain(a, b + .5) - terrain(a, b - .5)) : Math.atan2(-dz, dx)
        scrub(s, a + dx * .72, b + dz * .72, style, theta, true)
      }
    }
    yield
  }
  // Worn kerb joints and sheltered, sunny corners against house walls.
  for (const [i, road] of STREETS.entries()) {
    const { x, z, dx, dz, half } = road
    for (let d = 7; d < road.length - 6; d += r.range(12, 41)) {
      const t = (half + .306) * (r.chance(.5) ? 1 : -1)
      const a = x + d * dx - t * dz, b = z + d * dz + t * dx
      if (kerb(a, b) > .295)
        scrub(s, a, b, r.pick([0, 0, 1, 2]), Math.atan2(-dz, dx), true, .016)
    }
    if (i % 32 === 0) yield
  }
  for (const lot of lots) {
    if (r.chance(.44)) continue
    const p = point(lot, (lot.w / 2 - .93) * (r.chance(.5) ? 1 : -1), lot.d / 2 + .27)
    scrub(s, p.x, p.z, r.pick([0, 1, 2]), lot.ry, true, .011)
  }
}
