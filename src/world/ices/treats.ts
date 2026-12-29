import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { CREAM, MINT, NAVY, ROSE, TOFFEE } from './cornet.ts'
import { TOP } from './table.ts'

const SUN = 0xffae2e, PINK = 0xfa9faf, PLUM = 0x84305d, CHERRY = 0xc51c35
const COLOURS = [MINT, ROSE, SUN, 0x597fc5, PLUM]
export type Treat = 'float' | 'picnic' | 'books' | 'party'

function float(b: Batch): void {
  b.cyl(.093, .083, .014, 0, .008, 0, MINT, LOOK.gloss, 12)
    .cyl(.031, .052, .081, 0, .054, 0, MINT, LOOK.gloss, 10)
    .spin([[.023, .06], [.11, .117], [.129, .182], [.141, .19], [.133, .202], [0, .202]],
      0, 0, 0, CREAM, LOOK.gloss, 14)
    .cyl(.134, .139, .022, 0, .201, 0, ROSE, LOOK.gloss, 14)
    .ball(.086, -.049, .227, 0, PINK, LOOK.paint)
    .ball(.088, .051, .219, .007, 0xffd87e, LOOK.paint)
    .ball(.068, 0, .307, 0, CREAM, LOOK.matte)
    .ball(.033, -.016, .382, .027, CHERRY, LOOK.gloss)
    .box(.079, .189, .018, .116, .329, -.041, 0xe5953c, LOOK.matte, .004, { rz: -.39 })
    .cyl(.008, .009, .236, -.143, .302, 0, NAVY, LOOK.metal, 7, { rz: .39 })
    .ball(.019, -.19, .413, 0, NAVY, LOOK.metal, { s: [1, 1.7, .6], rz: .39 })
}

function picnic(b: Batch): void {
  b.cyl(.194, .149, .023, 0, .015, 0, MINT, LOOK.gloss, 14)
    .cyl(.164, .162, .012, 0, .026, 0, CREAM, LOOK.gloss, 14)
    .cyl(.102, .096, .035, 0, .046, 0, 0xda8638, LOOK.paint, 12)
    .cyl(.111, .105, .027, 0, .076, 0, 0x68a034, LOOK.paint, 9)
    .cyl(.097, .103, .037, 0, .101, 0, 0x692d1e, LOOK.paint, 12)
    .box(.176, .017, .179, 0, .119, -.006, SUN, LOOK.paint, .006, { ry: .621 })
    .ball(.105, 0, .146, 0, 0xe09b50, LOOK.paint, { s: [1, .499, 1] })
    .cyl(.006, .006, .13, 0, .214, 0, TOFFEE, LOOK.wood, 5)
    .box(.094, .06, .008, .046, .265, 0, ROSE, LOOK.paint, 0)
  for (let i = 0; i < 7; i++) b.box(.041, .024, .143, (i > 3 ? 1 : -1) * .13,
    .054 + i * .004, .034 * Math.cos(i * 3), 0xffc757, LOOK.matte, .006, { ry: .32 * Math.sin(7 * i) })
}

function books(b: Batch): void {
  for (const [i, cover] of [PLUM, MINT, NAVY, ROSE].entries()) b.at(.011 * i, .031 + .057 * i, 0, Math.sin(i * 12.9) * .3, () => {
    b.box(.233, .041, .288, 0, 0, 0, CREAM, LOOK.matte, .003)
      .box(.023, .055, .299, -.111, 0, 0, cover, LOOK.paint, .009)
    for (const e of [-1, 1]) b.box(.246, .008, .298, 0, .024 * e, 0, cover, LOOK.paint, 0)
      .box(.009, .048, .014, -.124, 0, e * .115, SUN, LOOK.metal, 0)
    b.box(.159, .005, .063, .008, .028, -.056, SUN, LOOK.matte, 0)
      .box(.114, .005, .014, .021, .028, .101, CREAM, LOOK.matte, 0)
      .box(.045, .006, .082, .052, .013, .164, ROSE, LOOK.matte, 0)
  })
}

function party(b: Batch): void {
  b.cyl(.177, .145, .019, 0, .011, 0, ROSE, LOOK.gloss, 14)
  for (const e of [-1, 1]) b.at(.063 * e, 0, .015 * e, .518 * e, () => {
    b.cyl(.048, .037, .107, 0, .072, 0, e < 0 ? MINT : SUN, LOOK.matte, 12)
      .cyl(.05, .048, .011, 0, .124, 0, CREAM, LOOK.paint, 12)
      .cyl(.043, .043, .006, 0, .13, 0, PLUM, LOOK.gloss, 12)
      .cyl(.005, .005, .124, .027, .169, .012, e < 0 ? ROSE : CREAM, LOOK.gloss, 5, { rz: -.249 })
  })
}

/** Each setting is held by the table until it or the table takes a hit. */
export function setting(s: Site, host: Thing, kind: Treat, offset: number, spill: () => void): Thing {
  const [name, make, r, h] = ({
    float: ['Knickerbocker glory', float, .138, .373],
    picnic: ['Picnic lunch', picnic, .172, .194],
    party: ['Party punch', party, .144, .158],
    books: ['Library books', books, .162, .232],
  } as const)[kind]
  const paper = kind === 'books'
  const location = new THREE.Vector3(offset, 0, 0).applyQuaternion(host.home.q).add(host.home.p)
  const object = prototype('picnic ' + kind, b => b.at(0, -h / 2, 0, 0, () => make(b)))
  return s.add({ name, cover: paper ? 'contents' : 'food', value: paper ? 110 : 55,
    nature: 'bolted', object, at: [location.x, TOP + h * .5 + .002, location.z],
    ry: (host.spec.ry ?? 0) + offset * .134,
    mass: paper ? 1.8 : .71, grip: 3.6, bounce: .19, damping: .47,
    shapes: [paper ? { kind: 'box', half: [r, h * .5, r] } : { kind: 'post', r, h }],
    onKnock: t => {
      spill()
      const at = t.home.p
      s.sound.play(paper ? 'paper' : 'splat', { at, k: .68 })
      s.particles.burst(paper ? 'paper' : kind === 'picnic' ? 'crumb' : 'drop', at, {
        n: 18, speed: 2.36, size: paper ? .121 : .057, life: paper ? 2.23 : .83,
        color: paper ? [CREAM, 0xf1cf83] : [PINK, CREAM, TOFFEE, SUN],
        push: { x: 0, y: 2.2, z: 0 } })
    } })
}

function sponge(b: Batch) {
  b.cyl(.312, .278, .032, 0, -.168, 0, MINT, LOOK.gloss, 20)
  for (const [j, r] of [.265, .19].entries()) {
    const level = -.071 + .173 * j
    b.cyl(r, r, .156, 0, level, 0, j ? PINK : 0xffd57c, LOOK.matte, 22)
      .cyl(r + .004, r + .004, .031, 0, level, 0, ROSE, LOOK.gloss, 22)
      .cyl(r + .008, r + .007, .042, 0, level + .073, 0, CREAM, LOOK.matte, 22)
    for (let i = 0; i < 18; ++i) b.ball(.032, Math.sin(i * TAU / 18) * r, level + .079,
      Math.cos(i * TAU / 18) * r, i % 3 ? CREAM : CHERRY, LOOK.gloss)
  }
  for (const [i, c] of COLOURS.entries()) {
    const a = TAU * i / 5, u = Math.sin(a) * .115, v = Math.cos(a) * .115
    b.cyl(.017, .017, .172, u, .267, v, c, LOOK.paint, 8)
      .cyl(.005, .005, .041, u, .359, v, NAVY, LOOK.matte, 6)
    for (let j = 0; j < 3; j++) b.cyl(.0176, .0176, .017, u, .236 + .04 * j, v, CREAM, LOOK.matte, 8, { rz: -.19 })
  }
}

export function birthday(s: Site, host: Thing, celebrate: () => void) {
  const centre = new THREE.Vector3(-.921, 0, 0).applyQuaternion(host.home.q).add(host.home.p)
  const object = new THREE.Group()
  object.userData.stir = 0
  object.add(prototype('birthday sponge', sponge))
  const flames: THREE.Mesh[] = []
  for (let i = 0; i < COLOURS.length; ++i) {
    const flame = prototype('wick', b => {
      b.spin([[0, 0], [.013, .004], [.021, .019], [.016, .041], [0, .089]],
        0, 0, 0, 0xff7115, LOOK.glow, 9)
      b.ball(.013, -.006, .019, -.012, 0xffca58, LOOK.lamp, { s: [1, 1.586, 1] })
    })
    const a = i * TAU / COLOURS.length
    flame.position.set(.115 * Math.sin(a), .361, .115 * Math.cos(a))
    object.add(flame)
    flames.push(flame)
  }
  // The flame pivots at its wick. The stems keep their own phases.
  function flicker(time: number) {
    for (let i = 0; i < flames.length; ++i) {
      const flame = flames[i]!
      const gust = .67 * Math.sin(11.8 * time + .381 * i) + .33 * Math.sin(23.6 * time + 2.61 * i)
      flame.scale.y = 1 + .217 * gust
      flame.rotation.z = -.18 + .155 * gust
    }
    object.userData.stir++
  }
  function light(on: boolean) {
    for (const flame of flames) flame.visible = on
    object.userData.stir++
  }
  const cake = s.add({ name: 'Birthday cake', cover: 'food', value: 410, nature: 'bolted', object,
    at: [centre.x, TOP + .192, centre.z], grip: 7, mass: 2.3, bounce: .145,
    shapes: [{ kind: 'post', r: .274, h: .379 }],
    onSmack: t => {
      if (t.state !== 'home') return
      celebrate()
      s.events.shout('Surprise!', t.home.p.clone().setY(2.23))
    },
    onKnock: t => {
      light(false)
      const at = t.home.p.clone().setY(1.36)
      s.sound.play('splat', { at, k: .99 })
      s.particles.burst('crumb', at, { n: 28, speed: 3.14, size: .097, life: .86,
        color: [PINK, CREAM, CHERRY, SUN], push: { x: 0, y: 2.36, z: 0 } })
      s.particles.burst('paper', at, { n: 41, speed: 4.2, size: .089, life: 2.89,
        color: COLOURS, push: { x: 0, y: 3.61, z: 0 } })
    }, onReset: () => light(true) })
  return { cake, flicker }
}
