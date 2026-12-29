import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch, fine } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import { froth, hopper, loadBasket } from './chute.ts'

const BLACK = 0x32313a, RUST = 0x9d3427, BRASS = 0xe5a43b, OAK = 0x965334, PINE = 0xd69450
const flat = { rx: Math.PI / 2 }

function stand(): THREE.Mesh {
  const b = new Batch()
  for (const e of [-1, 1]) {
    b.box(.229, 2.297, .257, .718 * e, 1.158, 0, OAK, LOOK.wood, .025)
      .box(.326, .171, 1.185, .718 * e, .094, 0, OAK, LOOK.wood, .021)
      .box(.323, .214, .357, .718 * e, .172, 0, BLACK, LOOK.metal, .027)
      .box(.15, .117, .762, .718 * e, .432, -.266, OAK, LOOK.wood, .011, { rx: -.995 })
      .box(.29, .173, .397, .718 * e, 2.187, 0, BLACK, LOOK.metal, .021)
    for (const y of [.149, .673, 2.176]) {
      b.cyl(.061, .061, .473, .718 * e, y, 0, BRASS, LOOK.metal, 6, flat)
    }
  }
  b.box(1.892, .229, .352, 0, 2.184, 0, RUST, LOOK.wood, .023)
    .box(1.747, .212, .416, 0, .674, 0, OAK, LOOK.wood, .013)
    .cyl(.607, .623, .119, 0, .764, 0, BLACK, LOOK.metal, 28)
    .cyl(.535, .537, .296, 0, .949, 0, OAK, LOOK.wood, 24)
  // Separated staves let the juice run into the circular catch pan.
  for (let j = 0; j < 22; ++j) {
    const a = TAU * j / 22, x = .513 * Math.sin(a), z = .513 * Math.cos(a)
    b.box(.129, .413, .053, x, 1.023, z, j % 3 ? PINE : 0xba7843, LOOK.wood, .005, { ry: a })
    if (j % 2) {
      for (const y of [.911, 1.161]) b.gem(.021, 0, x * 1.097, y, z * 1.097, BRASS, LOOK.metal)
    }
  }
  for (const y of [.911, 1.161]) b.spin([[.551, -.029], [.56, -.026], [.56, .026], [.551, .029]],
    0, y, 0, BLACK, LOOK.metal, 32)
  b.box(.171, .066, .446, 0, .701, .704, BRASS, LOOK.metal, .005, { rx: .227 })
  for (const e of [-1, 1]) b.box(.037, .128, .451, e * .076, .742, .719, BRASS, LOOK.metal, .006, { rx: .227 })
  b.cyl(.062, .056, .112, 0, .613, .877, BRASS, LOOK.metal, 12)
    .spin([[0, .026], [.21, .026], [.274, .411], [.251, .426], [.19, .073], [0, .073]],
      0, 0, .887, 0x86a2a1, LOOK.metal, 24)
    .ring(.263, .018, 0, .421, .887, BLACK, LOOK.metal, flat, 24)
    .pipe([[-.245, .373, .887], [-.218, .19, 1.113], [0, .154, 1.157],
      [.218, .19, 1.113], [.245, .373, .887]], .014, BLACK, LOOK.metal, 13)
    .cyl(.016, .019, .221, 0, .153, 1.156, OAK, LOOK.wood, 8, { rz: Math.PI / 2 })
  hopper(b)
  const g = b.mesh()
  const label = sign(['WINDFALL'], .958, .184, { bg: '#872322', ink: '#fff4bf', border: '#ffd05a', res: 364 })
  label.position.set(0, 2.184, .181)
  g.add(label)
  return g
}

function spindle(): THREE.Mesh {
  const b = new Batch()
  b.cyl(.079, .079, 1.584, 0, 2.477, 0, BLACK, LOOK.metal, 18)
    .cyl(.159, .191, .107, 0, 1.758, 0, BLACK, LOOK.metal, 16)
    .cyl(.451, .461, .108, 0, 1.653, 0, OAK, LOOK.wood, 28)
    .cyl(.456, .468, .062, 0, 1.596, 0, BRASS, LOOK.metal, 28)
    .cyl(.107, .11, .066, 0, 3.288, 0, RUST, LOOK.gloss, 14)
  const points: [number, number, number][] = []
  for (let i = 0; i <= 176; ++i) {
    const a = TAU * i / 11
    points.push([.079 * Math.sin(a), 1.797 + i * .008, .079 * Math.cos(a)])
  }
  return b.pipe(points, .016, 0xbf9554, LOOK.metal, 180).mesh()
}

function wheel(): THREE.Mesh {
  const b = new Batch()
  b.cyl(.198, .204, .147, 0, 2.359, 0, BRASS, LOOK.metal, 22)
    .ring(.596, .057, 0, 2.384, 0, RUST, LOOK.gloss, flat, 32)
    .cyl(.049, .061, .163, .592, 2.479, 0, BRASS, LOOK.gloss, 10)
    .ball(.071, .592, 2.591, 0, BLACK, LOOK.gloss)
  for (let i = 0; i < 3; ++i) {
    b.box(1.168, .084, .066, 0, 2.383, 0, RUST, LOOK.paint, .015, { ry: i * Math.PI / 3 })
  }
  return b.mesh()
}

export function basket() {
  return fine(() => {
    const root = new THREE.Group(), ram = spindle(), nut = wheel(), crop = loadBasket()
    const flow = new Batch().spin([[.036, -1], [.019, -.729], [.023, -.19], [.042, 0]],
      0, 0, 0, 0xf38315, LOOK.gloss, 11).mesh()
    const sluice = new Batch().box(.111, .037, .396, 0, .757, .707, 0xf68719, LOOK.gloss, .008, { rx: .227 }).mesh()
    const bubbles = froth()
    const juice = new Batch().cyl(1, 1, .02, 0, 0, 0, 0xf38412, LOOK.gloss, 23)
      .ring(.929, .016, 0, .01, 0, 0xffd94c, LOOK.gloss, flat).mesh()
    flow.position.set(0, .561, .88)
    juice.position.z = bubbles.position.z = .887
    root.add(stand(), ram, nut, crop.basket, flow, juice, sluice, bubbles)
    root.userData.stir = 0
    return { root, ram, nut, crop, flow, juice, sluice, bubbles }
  })
}
