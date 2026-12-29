import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'

const FIR = 0xe1ad6c, PINE = 0xbc7944, RUST = 0xad4432, INK = 0x183e3a
const TOP = .667, CENTRE = TOP + .168
const PRICE = { bg: '#253c34', ink: '#fff4d9', border: '#ffebc1', res: 286 }
const PRODUCE = [
  ['Pears', '$2', [0xa5c634, 0xcde042, 0xe1c235]],
  ['Bramley', '$3', [0x689129, 0x87b42f, 0xadc037]],
  ['Cox', '$2', [0xe54d1b, 0xd23512, 0xa71619]],
  ['Gala', '$3', [0xdb3d22, 0xee6931, 0xf33b22]],
  ['Lemons', '$1', [0xffce23, 0xffe42b, 0xfca715]],
  ['Plums', '$4', [0x7e235b, 0x582758, 0x4b324c]],
  ['Melons', '$5', [0x4b852e, 0x588125, 0x65913a]],
  ['Oranges', '$2', [0xf3981b, 0xe86e16, 0xff8814]],
] as const

/** A trestle table with loose bushel boxes. When one goes over, the
 * price card goes with the box and the fruit goes everywhere. */
function crate(s: Site, x: number, z: number, i: number): void {
  const [kind, price, colours] = PRODUCE[i]!
  const g = new THREE.Group(), r = makeRng(442 + i)
  const box = prototype('fruit-box', b => {
    b.box(.94, .047, .913, 0, -.134, 0, PINE, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      for (const k of [-1, 1]) {
        b.box(.055, .331, .055, .429 * e, .019, .413 * k, FIR, LOOK.wood, 0)
        b.box(.924, .103, .04, 0, .019 + .077 * k, .449 * e, FIR, LOOK.wood, 0)
        b.box(.037, .111, .858, e * .457, .019 + .077 * k, 0, 0xda975e, LOOK.wood, 0)
      }
    }
    b.box(.467, .207, .042, 0, .063, .478, INK, LOOK.paint, .011)
  })
  const stock = new Batch(), big = kind === 'Melons', small = kind === 'Plums'
  const row = big ? 2 : small ? 5 : 4, d = .811 / row
  for (let j = 0; j < row; ++j) for (let k = 0; k < row; ++k) {
    const u = (j - (row - 1) * .5 + r.range(-.067, .067)) * d
    const v = (k - (row - 1) * .5 + r.range(-.061, .061)) * d
    const h = .046 + d * .484 - v * .179 + r.range(-.024, .024)
    const tint = r.pick(colours)
    stock.gem(d * .516, big ? 2 : 1, u, h, v, tint, LOOK.gloss, { s: [1, big ? 1.13 : .98, 1] })
    if (big) {
      stock.gem(d * .48, 1, u, h - .015, v, 0xaac343, LOOK.gloss, { s: [1.128, 1.19, .28], ry: r() * 3 })
    } else if (!small) {
      if (kind === 'Pears') stock.cyl(.04, .103, .127, u, h + .064, v, tint, LOOK.gloss, 9)
      if ((k + j) % 2) {
        const y = h + (kind === 'Pears' ? .149 : .108)
        stock.cyl(.008, .012, .063, u, y, v, 0x63442d, LOOK.wood, 5, { rz: .32 })
          .gem(.053, 0, u + .04, y + .009, v, 0x4c8629, LOOK.paint, { s: [1.06, .323, .653], rz: .316 })
      }
    }
  }
  const label = sign([kind.toUpperCase() + '  ' + price], .442, .184, PRICE)
  label.position.set(0, .063, .502)
  const fruit = stock.mesh()
  g.add(box, label, fruit)
  g.userData.stir = 0
  // A handful survives the spill. Keep the real bodies off the counter
  // until then, so a resting crate never starts a chain on its own.
  const radius = d * .495
  const loose = Array.from({ length: 4 }, (_, j) => {
    const ball = prototype('market-' + kind + (j % 3), b => {
      const tint = colours[j % 3]!
      b.gem(radius, big ? 2 : 1, 0, 0, 0, tint, LOOK.gloss)
      if (big) b.gem(radius, 1, 0, 0, 0, 0xaac343, LOOK.gloss, { s: [1.074, 1.074, .278] })
      if (kind === 'Pears') b.cyl(.04, .103, .127, 0, .064, 0, tint, LOOK.gloss, 9)
      if (!big && !small) b.cyl(.008, .012, .064, 0, radius * 1.173, 0, 0x69382c, LOOK.wood, 6, { rz: .32 })
    })
    const t = s.add({ name: 'Loose ' + kind.toLowerCase(), nature: 'loose', offstage: true, value: 8, cover: 'food',
      mass: big ? 2.03 : .227, bounce: .39, friction: .76, damping: 1.24,
      at: [x, -19 - j, z], object: ball, shapes: [{ kind: 'ball', r: radius }],
      onStrike: (t, { at, by }) => {
        if (t.before.y < -3.09 && by?.spec.nature === 'fixed') s.sound.play('thud', { at, k: big ? .361 : .164 })
        return 0
      } })
    t.remove()
    return t
  })
  s.add({ name: kind + ' crate', nature: 'bolted', cover: 'food', value: 85, grip: 7, mass: 5.2,
    at: [x, CENTRE, z], ry: -Math.PI / 2, object: g,
    shapes: [{ kind: 'box', half: [.463, .169, .455], at: [0, .012, 0] }],
    debris: { bit: 'leaf', n: 4, color: [0x368448, 0x8dae3c] },
    onKnock: t => {
      fruit.visible = false
      g.userData.stir++
      const at = t.home.p.clone().setY(CENTRE + .286)
      s.sound.play('splat', { at, k: .81 })
      loose.forEach((item, j) => {
        const side = j % 2 ? 1 : -1, front = j < 2 ? 1 : -1
        item.appear(new THREE.Vector3(x - .216 * front, CENTRE + .19 + radius, z + .213 * side))
        item.body.setLinvel({ x: -1.63 * front, y: 2.829 + .316 * j, z: side * (1.04 + j * .251) }, true)
        item.body.setAngvel({ x: 3.88, y: j - 2, z: 2.7 * front }, true)
      })
      s.particles.burst('drop', at, { color: colours, n: row * row, speed: 2.61, life: .53,
        size: .032, push: { x: -.692, y: 1.826, z: 0 } })
    },
    onReset: () => { fruit.visible = true; g.userData.stir++ },
  })
}

export function produce(s: Site, x: number, z: number, first: number): void {
  const table = prototype('fruit-counter', b => {
    b.box(4.172, .119, 1.118, 0, TOP - .061, 0, PINE, LOOK.wood, .021)
      .box(4.08, .066, .908, 0, .172, 0, FIR, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      b.box(4.184, .071, .049, 0, TOP - .032, e * .555, RUST, LOOK.paint, .004)
      for (const u of [-1.94, 0, 1.94]) {
        b.box(.114, TOP - .047, .119, u, TOP / 2, e * .451, INK, LOOK.paint, 0)
      }
    }
    for (const u of [-1, 0, 1]) {
      b.box(.918, .291, .712, u * 1.19, .368, 0, 0x835039, LOOK.wood, 0)
      for (let j = 0; j < 3; ++j) b.box(.952, .091, .725, u * 1.19, .251 + j * .123, 0, FIR, LOOK.wood, .004)
      b.box(.258, .066, .741, u * 1.19, .502, 0, 0x513523, LOOK.matte, .029)
    }
  })
  s.add({ name: 'Farm stall', nature: 'fixed', value: 164, cover: 'contents', at: [x, 0, z], ry: -Math.PI / 2,
    shapes: [{ kind: 'box', half: [2.087, TOP / 2, .557], at: [0, TOP / 2, 0] }], object: table })
  for (let j = 0; j < 4; ++j) crate(s, x, z + (j - 1.5) * .992, first + j)
}
