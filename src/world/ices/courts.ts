import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { planter } from '../planter.ts'
import { chalkboard } from '../streets/board.ts'
import type { Yards } from '../streets/yards.ts'
import { CREAM, MINT, NAVY, ROSE } from './cornet.ts'

const GOLD = 0xffb621, STEEL = 0x35404a, OAK = 0xb16e3c
const LANTERNS = [ROSE, GOLD, 0x468edf, MINT]

/** A double string of lights hangs from the beam, so the whole
 * arch can fall without leaving wire suspended over the road. */
function lights(s: Site, x: number, z: number, yaw: number, party: boolean): void {
  const object = prototype('festoon ' + party, b => {
    const iron = party ? NAVY : STEEL
    for (const e of [-1, 1]) {
      b.box(.137, 3.65, .137, e * 4, .085, 0, OAK, LOOK.wood, 0)
        .cyl(.153, .219, .52, e * 4, -1.474, 0, iron, LOOK.metal, 12)
        .cyl(.137, .14, .061, e * 4, 1.803, 0, iron, LOOK.metal, 10)
        .ball(.112, e * 4, 1.917, 0, GOLD, LOOK.gloss)
        .box(1.03, .097, .109, e * 3.57, 1.274, 0, OAK, LOOK.wood, 0, { rz: -.744 * e })
      b.pipe([[e * 3.993, 1.594, 0], [e * 3, 1.283, 0], [e * 2, 1.165, 0],
        [e, 1.283, 0], [0, 1.594, 0]], .022, iron, LOOK.rubber, 14)
      for (let j = 1; j <= 7; j++) {
        const u = j * .5, v = 1.159 + .109 * (u - 2) ** 2
        const c = party ? LANTERNS[(j + e) % 4]! : CREAM
        b.cyl(.049, .053, .11, e * u, v - .036, 0, iron, LOOK.rubber, 8)
          .ball(party ? .121 : .074, e * u, v - .151, 0, c, LOOK.lamp, { s: [1, 1.21, 1] })
        if (party) b.cyl(.042, .051, .051, e * u, v - .302, 0, GOLD, LOOK.metal, 8)
      }
    }
    b.box(8.39, .138, .118, 0, 1.631, 0, OAK, LOOK.wood, 0)
      .box(.114, .129, .148, 0, 1.571, 0, iron, LOOK.metal, 0)
  })
  s.add({ name: party ? 'Party lanterns' : 'Fairy lights', at: [x, 1.755, z], ry: yaw, nature: 'bolted',
    cover: 'street', mass: 39, value: 240, grip: 104, object,
    shapes: [{ kind: 'box', half: [4.189, .082, .083], at: [0, 1.623, 0] },
      { kind: 'post', r: .106, h: 3.638, at: [-4, .088, 0] }, { kind: 'post', r: .106, h: 3.638, at: [4, .088, 0] }],
    debris: { bit: 'shard', color: LANTERNS, n: 12 },
    onKnock: t => s.sound.play('clink', { at: t.home.p }) })
}

export function courts(s: Site, y: Yards): void {
  // The quay has a timber deck, picked up again at the two ends.
  y.flags(61.9, -168.29, 13.42, 8.61, 0x734432, LOOK.wood, .011)
  for (let i = 0; i < 36; ++i) {
    const z = -172.48 + .239 * i
    const x = 61.9 + 2.72 * Math.sin(i * 4.016)
    for (const e of [-1, 1]) {
      const length = 6.704 - (x - 61.9) * e
      s.scenery.box(length - .011, .015, .228, x + e * length / 2, .019, z,
        [0xc48d63, 0xd19f71, 0xb48051, 0xd09b6a][(i + e + 2) % 4]!, LOOK.wood, 0)
    }
  }
  lights(s, 61.89, -171.99, 0, false)
  chalkboard(s, ['SUNDAES', '2 SCOOPS', '$3'], 57.92, -164.87, .39)
  planter(s, 55.96, -164.83, 0)
  planter(s, 67.74, -164.86, 1)

  // Leave the running track and the cross paths through the trees open.
  y.walk(true, 36.43, 93.28, 99.64, 2.03)
  y.flags(104.31, 39.078, 9.37, 12.71, 0xc6ac88, LOOK.setts)
  chalkboard(s, ['PARK', 'DRAUGHTS', 'OPEN'], 99.83, 34.82, -1.227)
  planter(s, 100.37, 43.98, 0)
  planter(s, 107.98, 33.57, 2)
  y.walk(true, 61.48, -93.29, -99.06, 2.073)
  y.flags(-103.28, 61.42, 8.46, 7.16, 0xbd9c7a, LOOK.cobbles)
  chalkboard(s, ['BOOK', 'SWAP', 'TODAY'], -99.68, 63.36, 2.13)
  planter(s, -99.74, 58.65, 1)
  planter(s, -106.75, 64.2, 2)

  y.flags(48.45, 128.55, 13.52, 9.54, 0xdbb58f, LOOK.paving, .018)
  lights(s, 48.46, 132.86, 0, true)
  chalkboard(s, ['PRIVATE', 'PARTY', 'SHH!'], 51.33, 124.91, 3.464)
  planter(s, 42.54, 124.54, 1)
  planter(s, 54.28, 124.69, 0)
}
