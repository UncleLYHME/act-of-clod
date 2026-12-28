import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { notice, sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { COURT } from './balance.ts'
import { MILK, NAVY, RED, SEA, SUN } from './teeter.ts'

const { x, z, goal, rim, radius } = COURT
const { PI, sin, cos } = Math
const flat = { rx: PI / 2 }

function netting(): THREE.Mesh {
  const b = new Batch()
  for (const side of [-1, 1]) for (let j = 0; j < 12; j++) {
    const path: [number, number, number][] = []
    for (let k = 0; k <= 4; k++) {
      const r = radius - .241 * sin(PI * k / 8), a = (2 * j + side * k) * PI / 12
      path.push([sin(a) * r, -.168 * k, cos(a) * r])
    }
    b.pipe(path, .0122, MILK, LOOK.glow, 7)
  }
  b.ring(.31, .019, 0, -.666, 0, MILK, LOOK.glow, flat, 20)
  return b.mesh()
}

/** The lip of the goal is a real ring of short tangential boxes.
 * The broad net below it funnels the toy back into the return. */
export function basket(s: Site) {
  const g = new THREE.Group(), b = new Batch(), shapes: Shape[] = [
    { kind: 'box', half: [1.454, .89, .078], at: [0, rim + .548, -.876] },
    { kind: 'box', half: [.134, 1.842, .138], at: [0, 1.841, -1.323] },
    { kind: 'post', r: .677, h: .398, at: [0, 1.794, 0] },
    { kind: 'box', half: [.313, .132, 1.155], at: [0, 1.513, 1.449], rx: .097 },
  ]
  b.box(.274, 3.72, .269, 0, 1.86, -1.323, NAVY, LOOK.metal, .028)
  b.cyl(.259, .33, .274, 0, .13, -1.323, SEA, LOOK.metal, 11)
  b.box(.55, 1.168, .544, 0, .761, -1.323, SEA, LOOK.gloss, .106)
  b.box(.256, .21, .475, 0, rim + .352, -1.128, NAVY, LOOK.gloss)
  b.box(2.912, 1.781, .156, 0, rim + .548, -.877, SEA, LOOK.gloss, .064)
  b.box(2.782, 1.66, .045, 0, rim + .541, -.79, MILK, LOOK.matte, .028)
  b.box(1.198, .81, .035, 0, rim + .404, -.758, RED, LOOK.paint, 0)
  b.box(1.088, .701, .038, 0, rim + .402, -.746, MILK, LOOK.paint, 0)
  const title = sign(['SLAM DUCK'], 2.362, .368,
    { bg: '#fff3d3', ink: '#193855', res: 136 })
  title.position.set(0, rim + 1.086, -.752)
  const score = notice(['00'], .776, .472, { bg: '#122338', ink: '#ffbf35', backlit: true, res: 160 })
  const digits = score.face()
  digits.position.set(0, rim + .428, -.705)
  b.box(.328, .152, .312, 0, rim - .043, -.657, RED, LOOK.gloss)
  b.ring(radius, .04, 0, rim, 0, 0xf1421a, LOOK.gloss, flat, 32)
  for (let i = 0; i < 16; i++) {
    const a = i * PI / 8
    shapes.push({ kind: 'box', half: [.112, .039, .038], at: [sin(a) * radius, rim, cos(a) * radius], ry: a })
  }
  const net = netting()
  net.position.y = rim
  // The north entrance faces the back of the board.
  const back = title.clone()
  back.position.z = -.966
  back.rotation.y = PI
  g.add(net, digits, title, back)
  // Enamel hopper, then two steel rails leading down to the scoop.
  const gap = .705
  const wall = [[.431, 1.552], [.515, 1.552], [.707, 1.958], [.719, 2.048],
    [.647, 2.05], [.453, 1.662], [.431, 1.552]].map(([r, y]) => new THREE.Vector2(r, y))
  b.put(new THREE.LatheGeometry(wall, 24, gap, 2 * (PI - gap)), SEA, LOOK.gloss)
  const lip: [number, number, number][] = []
  for (let i = 0; i <= 20; i++) {
    const a = gap + (PI - gap) * i / 10
    lip.push([.681 * sin(a), 2.043, .681 * cos(a)])
  }
  b.pipe(lip, .042, SUN, LOOK.gloss, 32)
  b.cyl(.472, .514, .103, 0, 1.606, 0, NAVY, LOOK.gloss, 20)
  b.box(.564, .163, .934, 0, 1.693, -.833, NAVY, LOOK.metal, .027)
  b.box(.598, .216, 2.365, 0, 1.516, 1.451, NAVY, LOOK.gloss, .033, { rx: .097 })
  for (const e of [-1, 1]) {
    b.box(.116, .105, 1.263, e * .355, 1.877, -.701, NAVY, LOOK.metal, .028, { ry: -.39 * e })
    b.pipe([[.323 * e, 1.627, .309], [.409 * e, 1.915, .485], [.445 * e, 2.039, .517],
      [.372 * e, 1.961, .805], [.301 * e, 1.81, 1.051], [.29 * e, 1.608, 2.479],
      [.252 * e, 1.462, 2.568]], .042, SUN, LOOK.gloss, 19)
    b.cyl(.044, .044, 2.142, .184 * e, 1.633, 1.57, 0xa9babe, LOOK.metal, 9, { rx: 1.668 })
    b.cyl(.055, .062, 1.451, .208 * e, .724, 2.365, SEA, LOOK.metal, 9)
    b.cyl(.109, .131, .111, .208 * e, .052, 2.365, NAVY, LOOK.metal, 9)
    shapes.push({ kind: 'post', r: .059, h: 1.387, at: [.208 * e, .689, 2.365] })
    for (const j of [-1, 0, 1]) b.gem(.055, 1, e * 1.192, rim + .299 + j * .255, -.767, 0xffc237, LOOK.lamp)
  }
  g.add(b.mesh())
  g.userData.stir = 0
  const frame = s.add({ name: 'Duck basket', cover: 'street', value: 220, nature: 'fixed', at: [x, 0, z - goal],
    object: g, shapes, bounce: .31 })
  return { score, net, frame, group: g }
}
