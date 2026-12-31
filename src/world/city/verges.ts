import type { Site } from '../context.ts'
import { bench } from '../props.ts'
import { lampStandard, wasteBin } from './avenuekit.ts'
import { BRIDGES, RIVER } from './avenues.ts'
import { streetLights, type Post } from './boulevards.ts'
import { skin } from './contents.ts'
import { plantings } from './greenway.ts'
import { conifer, thickets } from './hillside.ts'
import { highlands } from './terrain.ts'
import { promenades } from './paths.ts'
import { pad, path, tree } from './outside.ts'
import { trailheads } from './trailheads.ts'
import { cascades, understory } from './woodland.ts'

/** Match the height of the old wired lamps. The bulb and the pool of
 * light on the pavement follow the same night and damage rules. */
function install(s: Site, { x, z, ry, lamp, bin }: Post, recycle = false) {
  const at = [x, 2.41, z] as const
  const id = s.goods.of('bank-lamp' + lamp, b => lampStandard(b, false, lamp), at, ry, b => lampStandard(b, true, lamp), 'street')
  const post = s.add({
    name: 'Lamp post', cover: 'street', value: 320, nature: 'bolted', at, ry, mass: 60, grip: 210,
    shapes: [{ kind: 'post', r: .11, h: 4.8 }, { kind: 'ball', r: .34, at: [0, 2.5, 0] }],
    debris: { bit: 'shard', color: [0xffe0a0], n: 10 }, skin: skin(s, id),
  })
  s.lamps.push(post)
  if (!bin) return
  const style = recycle ? 1 : 0
  const p = [bin.x, .53, bin.z] as const
  const binId = s.goods.of('bank-bin' + style, b => b.at(0, -.52, 0, 0, () => wasteBin(b, false, style)),
    p, ry, b => b.at(0, -.52, 0, 0, () => wasteBin(b, true, style)), 'street')
  s.add({
    name: recycle ? 'Recycling bin' : 'Litter bin', nature: 'bolted', cover: 'street', value: 95,
    at: p, ry, mass: 31, grip: 24, shapes: [{ kind: 'post', h: 1.04, r: .39 }],
    debris: { bit: 'crumb', color: [0x2a5852, 0x326a8e], n: 8 }, skin: skin(s, binId),
  })
}

function banks(s: Site) {
  for (const e of [-1, 1]) {
    const east = e === 1, x = RIVER.x + e * 33.13, ry = -e * Math.PI / 2
    for (let i = 0; i < 34; i++) {
      const z = -270 + 16 * i
      if (BRIDGES.some(b => Math.abs(z - b) < 13) || Math.abs(z + 67) < 12) continue
      if (east ? z > 132 && z < 211 || Math.abs(z + 220) < 6 || Math.abs(z - 236) < 6 : Math.abs(z + 8) < 18) continue
      if (i % 2) install(s, { x, z, ry, lamp: 0 })
      else {
        pad(s, x, z, 1.5, 2.77, 0xc8b7a3)
        bench(s, [x, z, ry])
      }
      if (!east) {
        tree(s, { x: x - 3.44, z }, i % 3 ? 'maple' : 'plane', i)
        tree(s, { x: x - 6.04, z: z + 6.44 }, i % 3 ? 'cherry' : 'fir', .7 * i)
      }
    }
  }
}

export function* verges(s: Site) {
  for (const route of promenades) path(s, 3.1, route)
  cascades(s.scenery)
  banks(s)
  trailheads(s)
  for (const [i, post] of streetLights().entries()) {
    install(s, post, !!(i % 2))
    if (i % 80 === 0) yield
  }
  const plans = plantings()
  for (const [i, p] of plans.entries()) {
    if (highlands(p.x, p.z)) conifer(s, p)
    else {
      if (p.x > 1089 || p.z < -317 || p.z > 286) understory(s, p, i)
      tree(s, p, p.kind, p.angle, p.size)
    }
    if (i % 100 === 0) yield
  }
  yield* thickets(s, plans)
}
