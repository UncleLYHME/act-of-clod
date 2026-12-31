import type { Vector3 } from 'three'
import { TAU } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { bench, bin } from '../props.ts'
import { lamp } from '../streetlight.ts'
import { GARDEN, LANE } from './avenues.ts'
import { bandstand } from './bandstand.ts'
import { furnishing } from './contents.ts'
import { DuckPond } from './duckpond.ts'
import { Machine } from './machine.ts'
import { bikes, disc, pad, path, picnic, roses, tree } from './outside.ts'
import { zebra } from './surfacing.ts'
import { Waterworks } from './waterworks.ts'

const { PI, sin, cos } = Math
export const BAND = { x: 881, z: -24 }

function onStage(s: Site) {
  const { x, z } = BAND, b = new Batch()
  const shapes = bandstand(b)
  s.add({ name: 'Pine Park bandstand', nature: 'fixed', value: 1700, cover: 'building', at: [x, 0, z], object: b.mesh(), shapes })
  const drums = furnishing(s, 'drums', [x + 1.78, .073, z - .54], -.68, 1)
  const m = new Machine(s, drums, 'Drum kit', 'Play', [-.344, .86, .361])
  const stands = m.part('cymbal stands', b => {
    for (const e of [-1, 1]) {
      b.cyl(.019, .028, .856, e * .585, .44, -.2, 0x686573, LOOK.metal, 7)
        .cyl(.048, .119, .045, e * .585, .023, -.2, 0x312c34, LOOK.metal, 7)
        .cyl(.189, .189, .015, e * .45, .812, .1, 0xffeedc, LOOK.matte, 15)
        .cyl(.018, .021, .61, e * .45, .309, .1, 0x686573, LOOK.metal, 7)
    }
  }, 0, .055, 0)
  m.resetWith(() => stands.show())
  const sticks = [-1, 1].map(side => m.part('drumstick', b => {
    b.cyl(.017, .013, .39, 0, 0, 0, 0xe4bd75, LOOK.wood, 6, { rx: PI / 2 })
    b.ball(.032, 0, 0, -.198, 0xfdf3c6, LOOK.matte)
  }, side * .45, .893, .24))
  m.resetWith(() => sticks.forEach((p, i) => p.pose(i ? .45 : -.45, .893, .24).show()))
  m.use = () => {
    m.play('drums')
    m.run(t => {
      for (const [i, stick] of sticks.entries()) {
        const hit = Math.max(0, 1 - Math.abs(t - (i ? .13 : 0)) * 9, 1 - Math.abs(t - (i ? .46 : .26)) * 9)
        const lift = Math.min(1, Math.max(0, (.89 - t) * 3.4)) * (1 - hit)
        stick.pose(i ? .45 : -.45, .893 + .082 * lift, .24, 0, .78 * lift)
      }
      if (t > .9) m.stop('Play')
    })
  }
  const piano = furnishing(s, 'upright', [x - 2, .073, z - .65], .78, 0)
  const keys = new Machine(s, piano, 'Upright piano', 'Play', [0, .794, .268])
  keys.use = () => {
    keys.play('piano')
    keys.run(t => { if (t > .91) keys.stop('Play') })
  }
  for (const e of [-1, 1]) {
    furnishing(s, 'speaker', [x + e * 1.91, .073, z + 2.34], .36 * e)
    for (const row of [0, 1]) {
      bench(s, [x + e * (1.84 + row * 1.27), z + 7.45 + row * 3, PI + e * .3])
    }
  }
}

function schoolyard(s: Site) {
  for (const z of [-48, -80]) zebra(s.scenery, 904, z, true, LANE)
  for (const e of [-1, 1]) {
    const x = 904 + e * 23.89
    pad(s, x, -64, 4, 20, 0xccb792)
    for (const dz of [-1, 1]) bikes(s, x, -64 + dz * 6.5, e * PI / 2)
    bench(s, [x, -64, -e * PI / 2])
    tree(s, { x: 904 + e * 23.34, z: -89 }, 'cherry', e)
    tree(s, { x: 904 + e * 23.68, z: -103.73 }, 'maple', -e)
    bench(s, [904 + e * 22.29, -97, -e * PI / 2])
    for (const i of [0, 1]) bench(s, [904 + e * (4.8 + i * 3.5), -85.94, PI])
    bin(s, [904 + e * 11.76, -86])
  }
  path(s, 2.44, [[904, -85.15], [904, -86.99]])
}

function roseCircle(s: Site) {
  const { x, z } = GARDEN
  disc(s, x, z, 17.72, 17.72, 0x829e59, -.009, LOOK.grass)
  disc(s, x, z, 7.49, 7.49, 0xe2c9a4, .001, LOOK.setts)
  for (let i = 0; i < 8; i++) {
    const a = PI / 4 * i
    path(s, 2.53, [[x + sin(a) * 6.35, z + cos(a) * 6.35], [x + sin(a) * 17.12, z + cos(a) * 17.12]])
    const mid = a + PI / 8
    const at = (r: number) => ({ x: x + r * sin(mid), z: z + r * cos(mid) })
    const p = at(8.44)
    bench(s, [p.x, p.z, mid + PI])
    tree(s, at(14.78), i % 2 ? 'cherry' : 'plane', i * 1.72)
    const a1 = mid + .227
    lamp(s, [x + 14.32 * sin(a1), z + 14.32 * cos(a1), a1], 0)
    const bed = at(11.53)
    roses(s, bed.x, bed.z, mid, i)
  }
}

function grounds(s: Site) {
  pad(s, 904, -17, 182, 51.6, 0x8ba85d, -.014, LOOK.grass)
  // A continuous circuit, with room under the trees either side of
  // the path and no obstacles between the two school crossings.
  path(s, 2.9, [[819, -16], [819, -29], [826, -36], [981, -36], [989, -28], [989, -5], [982, 2],
    [825, 2], [819, -4], [819, -16], [813, -16]])
  path(s, 3.7, [[904, -42.5], [904, 7.52]])
  path(s, 2.49, [[881, -36], [881, 2]])
  path(s, 2.49, [[867, 2], [869, -9], [869, -27], [865, -36]])
  path(s, 2.49, [[926, 2], [931, -16], [926, -36]])
  path(s, 2.49, [[969, 2], [964, -16], [969, -36]])
  path(s, 2.12, [[949, -36], [949, -27]])
  path(s, 2.12, [[949, -7], [949, 2]])
  path(s, 2.71, [[843.75, -5.56], [843.75, 2]])
  for (const [x, z] of [[822, -18], [837, -33], [857, -33], [873, -33], [890, -33], [918, -33], [936, -33],
    [962, -33], [980, -33], [986, -18], [964, -.55], [942, -.55], [921, -.55], [894, -.55], [866, -.55], [837, -.55]] as const) {
    lamp(s, [x, z], 0)
  }
  for (const [x, z, yaw] of [[832, -5, PI], [860, -4.4, PI], [842, -30, 0], [852, -30, 0], [935, -16, PI / 2],
    [961.87, -16, -PI / 2], [950.75, -4, PI], [948.21, -30, 0]] as const) bench(s, [x, z, yaw])
  for (const [x, z] of [[825, -1], [865, -33], [888, -16], [898, -5], [917, -6], [961, -7], [982, -12]] as const) bin(s, [x, z])
  for (const x of [875, 887, 914, 925, 968]) bikes(s, x, -39.5)
  for (const x of [893, 914, 922, 974, 982]) for (const z of [-27, -18, -9]) {
    disc(s, x, z, 2.3, 2.46, 0xc4b78a, .002, LOOK.setts)
    picnic(s, x, z, ((x + z) % 5) * .201)
  }
  for (const e of [-1, 1]) {
    for (let i = 0; i < 3; i++) roses(s, 904 + 3.7 * e, -31 + 6 * i, PI / 2, i)
  }
  // The cherries mark the broad avenue, the shade trees follow the
  // pond and play area, the firs cluster against the corners.
  for (let i = 0; i < 18; i++) {
    const x = 824 + i * 9.4
    if (Math.abs(x - 904) > 6) tree(s, { x, z: 5.83 + .44 * cos(i) }, i % 4 ? 'plane' : 'fir', i * 1.31)
    if (Math.abs(x - 904) > 11 && (x < 871 || x > 929 && Math.abs(x - 968) > 4)) {
      tree(s, { x, z: -39.86 + .39 * sin(i) }, i % 3 ? 'maple' : 'fir', i)
    }
  }
  let index = 0
  for (const x of [899.85, 908.15]) for (const z of [-39.6, -12, -5, 5.52]) tree(s, { x, z }, 'cherry', ++index)
  for (const x of [815.63, 992.87]) for (const z of [-36, -26, -8, .6]) tree(s, { x, z }, 'fir', ++index)
  for (const [x, z] of [[824, -21], [826, -11], [834, -30], [861, -29], [865, -6], [855, -3], [873, -27], [888, -26],
    [887, -8], [894, -32], [897, -22], [892, -13], [910, -32], [919, -22], [917, -14], [924, -5], [936, -10],
    [937, -27], [956, -5], [959, -29], [975, -31], [978, -14], [985, -5], [982, -22]] as const) {
    tree(s, { x, z }, index++ % 3 ? 'maple' : 'plane', index * TAU / 7, index % 2 ? 1.18 : 1)
  }
}

export class Parks {
  readonly lake: DuckPond
  readonly water: Waterworks
  constructor(s: Site) {
    grounds(s)
    onStage(s)
    roseCircle(s)
    schoolyard(s)
    this.lake = new DuckPond(s)
    this.water = new Waterworks(s)
  }
  step(h: number) {
    this.lake.step(h)
    this.water.step()
  }
  wade(at: Vector3, k: number) { return this.lake.wade(at, k) || this.water.wade(at, k) }
  covered(p: Vector3) { return p.y < 3.4 && Math.hypot(p.x - BAND.x, p.z - BAND.z) < 4.82 }
}
