import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { COUNTER } from './arcade.ts'
import { STOCK } from './fish.ts'

const OAK = 0xa46032, LIGHT = 0xd39658, WHITE = 0xfff4db, POT = 0x244952
export const ICE = [0xeaf9fc, 0xa9ccdd, 0x98cccc, 0xc7e5ec]
const chalk = { bg: '#133944', ink: '#fff4c7', border: '#da992f', res: 176 }
const TICKET = [['LOIN', '$6.50'], ['CUTLETS', '$4.25'], ['SMOKED', '$5.95']] as const
// Tip the tickets up towards the customer. Keep them either side of
// the target lot, inside the space between the seller and the bell.
const PRICE = { x: .507, y: 1.307, z: -.374, rx: -.28 }

function lemon(b: Batch, x: number, h: number): void {
  const rx = .39, y = h + .093
  b.cyl(.084, .084, .037, x, y, -.01, 0xf8ac19, LOOK.gloss, 12, { rx })
  const layer = (lift: number): [number, number] => [y + lift * Math.cos(rx), -.01 + lift * Math.sin(rx)]
  b.cyl(.077, .077, .006, x, ...layer(.02), 0xfff4b2, LOOK.matte, 12, { rx })
  b.cyl(.069, .069, .005, x, ...layer(.024), 0xffd136, LOOK.gloss, 12, { rx })
  for (let i = 0; i < 4; i++) {
    b.box(.005, .003, .141, x, ...layer(.027), 0xfff9c4, LOOK.matte, 0, { rx, ry: i * Math.PI / 4 })
  }
}

/** Split lemons and steaks cut across the grain, bedded into ice.
 * Leave the front row clear for the three loose fish. */
function produce(b: Batch, i: number): void {
  const r = makeRng(61 + i), kind = STOCK[i]!
  b.box(3.475, .07, 1.02, 0, .997, 0, 0xb6d6e2, LOOK.gloss, 0)
  for (let j = 0; j < 98; j++) {
    const x = r.range(-1.65, 1.65), z = r.range(-.46, .46)
    const c = ICE[j % ICE.length]!, y = z > .143 ? 1.023 : 1.049
    b.gem(r.range(.047, .094), 0, x, y, z, c, LOOK.gloss, { s: [1.19, .71, .91], ry: r() * 6 })
  }
  for (const side of [-1, 1]) for (let j = 0; j < 5; j++) {
    const x = (.487 + j * .243) * side, h = 1.107 + r() * .02
    b.at(x, h, -.2 + r() * .052, side * .377 + r() * .245, () => {
      b.gem(.155, 1, 0, 0, 0, kind.skin, LOOK.gloss, { s: [.813, .399, 1.919] })
      b.gem(.147, 1, 0, .031, 0, kind.flesh, LOOK.gloss, { s: [.778, .318, 1.863] })
      for (const e of [-1, 1]) b.box(.125, .009, .019, 0, .075, e * .074, WHITE, LOOK.gloss, 0)
    })
    if (j % 2) lemon(b, x, h)
  }
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) {
    b.gem(.074 + r() * .039, 0, e * (1.576 + r() * .11), 1.102, i * .099 - .38, i % 3 ? 0x4c9136 : 0x78a93e, LOOK.matte)
  }
}

export function counter(s: Site, x: number, i: number): void {
  const object = new THREE.Group(), kind = STOCK[i]!
  object.add(prototype('ice' + i, b => produce(b, i)), prototype('table' + i, b => {
    b.box(3.44, .819, 1.049, 0, .493, 0, POT, LOOK.paint, .023)
    for (let j = -8; j <= 8; j++) b.box(.193, .85, .071, j * .201, .494, .534, j % 2 ? LIGHT : 0xbe7b42, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      b.box(.105, 1.036, 1.093, e * 1.73, .518, 0, OAK, LOOK.wood, 0)
      b.box(3.52, .092, .074, 0, .517 + .397 * e, .556, POT, LOOK.paint, 0)
      b.box(3.566, .112, .059, 0, .988, e * .526, kind.bar, LOOK.gloss, 0)
      b.box(.021, .266, .019, PRICE.x * e, 1.169, PRICE.z, LIGHT, LOOK.wood, 0)
      b.box(.356, .205, .018, PRICE.x * e, PRICE.y, PRICE.z, WHITE, LOOK.matte, .005, { rx: PRICE.rx })
    }
    b.box(1.812, .545, .065, 0, .517, .578, kind.bar, LOOK.paint, .023)
    b.box(1.612, .44, .078, 0, .517, .581, WHITE, LOOK.paint, .031)
  }))
  const name = sign([kind.name], 1.567, .376, chalk)
  name.position.set(0, .517, .627)
  object.add(name)
  for (const e of [-1, 1]) {
    const tag = sign(e < 0 ? TICKET[i]! : ['WHOLE', ['$12.50', '$8.75', '$10.25'][i]!], .343, .192,
      { font: 'form', bg: '#fff3d7', ink: '#721718', border: '#bd3832', res: 424 })
    tag.rotation.x = PRICE.rx
    tag.position.set(PRICE.x * e, PRICE.y - .013 * Math.sin(PRICE.rx), PRICE.z + .013 * Math.cos(PRICE.rx))
    object.add(tag)
  }
  s.add({ name: 'Catch of the day', nature: 'fixed', cover: 'contents', value: 185, at: [x, 0, COUNTER], object,
    shapes: [{ kind: 'box', half: [1.782, .52, .576], at: [0, .52, 0] },
      { kind: 'box', half: [1.567, .061, .299], at: [0, 1.096, -.171] }],
    onSmack: (_, { at }) => {
      s.sound.play('cubes', { at, k: .55 })
      s.particles.burst('cube', at, { color: ICE, n: 7, size: .047, speed: 2.34, life: .62 })
    } })
}

export const BOX = { z: -216.61, x: 1.127, depth: .855, rim: .796 }
export function hamper(s: Site, x: number, i: number): (lit: boolean) => void {
  const { rim, x: width, depth, z } = BOX, shapes: Shape[] = []
  const b = new Batch(), base = rim / 2
  b.box(2 * width, .18, 2 * depth, 0, .098, 0, OAK, LOOK.wood, .024)
  shapes.push({ kind: 'box', half: [width, .09, depth], at: [0, .098, 0] })
  for (const e of [-1, 1]) {
    b.at(0, 0, 0, e < 0 ? Math.PI : 0, () => {
      for (let j = 0; j < 4; j++) {
        const c = j % 2 ? LIGHT : 0xd79b54, y = .223 + j * .151
        b.box(2 * width + .118, .139, .098, 0, y, depth + .049, c, LOOK.wood, 0)
        b.box(.098, .139, 2 * depth, width + .049, y, 0, c, LOOK.wood, 0)
      }
      for (const u of [-1, 1]) b.box(.14, rim, .136, u * (width + .051), base, depth + .043, POT, LOOK.paint, 0)
      b.box(2 * width + .25, .063, .158, 0, rim - .03, depth + .042, 0xfbd455, LOOK.paint, 0)
      b.box(.158, .063, 2 * depth, width + .042, rim - .03, 0, 0xfbd455, LOOK.paint, 0)
    })
    shapes.push({ kind: 'box', half: [width + .108, base, .056], at: [0, base, e * (depth + .056)] },
      { kind: 'box', half: [.056, base, depth], at: [e * (width + .056), base, 0] })
  }
  const object = b.mesh()
  // A target hung above the back rim, beyond the fall of the fish.
  const badge = new Batch(), back = -depth - .135
  badge.box(.082, 1.596, .082, 0, .996, back, POT, LOOK.paint, 0)
  badge.cyl(.489, .489, .12, 0, 1.639, back, POT, LOOK.gloss, 22, { rx: Math.PI / 2 })
  const arrow = (c: number, glow: boolean) => {
    const a = new Batch(), look = glow ? LOOK.glow : LOOK.paint
    a.cyl(.443, .443, .033, 0, 0, 0, c, look, 22, { rx: Math.PI / 2 })
    a.box(.113, .46, .03, 0, .061, .019, WHITE, look, 0)
    for (const e of [-1, 1]) a.box(.324, .106, .03, e * .103, -.14, .022, WHITE, look, 0, { rz: .785 * e })
    const face = a.mesh()
    face.position.set(0, 1.639, back + .083)
    object.add(face)
    return face
  }
  const off = arrow(0xce3d29, false), on = arrow(0x38ba63, true)
  const name = sign(['LOT ' + i], .9, .337, chalk)
  name.position.set(0, .436, depth + .106)
  object.add(badge.mesh(), name)
  object.userData.stir = 0
  shapes.push({ kind: 'post', axis: 'z', r: .489, h: .14, at: [0, 1.639, back] })
  s.add({ name: 'Fish crate', at: [x, 0, z], nature: 'fixed', cover: 'contents', value: 146, object, shapes })
  return lit => {
    on.visible = lit
    off.visible = !lit
    object.userData.stir++
  }
}
