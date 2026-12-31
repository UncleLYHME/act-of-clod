import { MathUtils } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { PARTS } from '../../rules/claim.ts'
import { condition, stageOf } from '../../rules/wear.ts'
import type { Site } from '../context.ts'
import type { Footprint } from './blocks.ts'
import type { furnish } from './contents.ts'
import { fit } from './fittings.ts'
import { Machine } from './machine.ts'
import { fernStand, pottingBench } from './nursery.ts'
import { checkup, pharmacyRack } from './pharmacy.ts'

const turn = Math.PI / 2, ease = MathUtils.smoothstep
type Stock = ReturnType<typeof furnish>

export function pharmacist(s: Site, room: Footprint, put: Stock) {
  const kiosk = fit(s, room, -1.88, 1.49, 0, { name: 'Health check', model: checkup, size: [1.19, 1.77, .77], mass: 48 })
  const m = new Machine(s, kiosk, 'Health check', 'Check', [0, .93, .38])
  m.eyeLevel = 1.35
  const arm = m.part('injury gauge', b => {
    b.box(.021, .24, .013, 0, .113, 0, 0x203245, LOOK.gloss, .005)
      .cyl(.038, .038, .021, 0, 0, .008, 0xc58343, LOOK.metal, 14, { rx: turn })
  }, 0, 1.36, .391)
  let start = 0
  m.resetWith(() => {
    start = 0
    arm.pose(0, 1.36, .391).show()
  })
  m.use = guest => {
    const injured = PARTS.reduce((n, p) => n + stageOf(guest.wear[p]), 0)
    const end = 1.16 - 2.32 * Math.min(injured / 26, 1)
    m.play('beep')
    m.run(t => {
      const travel = start + (-1.16 - start) * ease(t, 0, .51)
      arm.pose(0, 1.36, .391, 0, 0, travel + (end - travel) * ease(t, .58, 1.42))
      if (t >= 1.42) {
        start = end
        m.play(injured > 17 ? 'denied' : 'ding', .32)
        if (s.eye.distanceToSquared(m.at) < 12 ** 2) guest.say(condition(guest.wear))
        m.stop('Check')
      }
    })
  }
  put('counter', -3.71, 1.44)
  for (const e of [-1, 1]) {
    for (const z of (e > 0 ? [-3.14, -.58, 1.98] : [-3.14, -.58])) {
      fit(s, room, e * 5.281, z, -e * turn, { name: 'Pharmacy shelf', model: pharmacyRack, size: [2.2, 1.84, .56] })
    }
    fit(s, room, e * 2.196, -1.939, -e * turn, { name: 'Pharmacy shelf', model: pharmacyRack, size: [2.2, 1.84, .56] })
    put('cabinet', e * 4.49, -5.221)
    put('counter', e * 1.084, -4.955)
  }
  put('sofa', 2.896, 3.425, Math.PI)
  put('cooler', -4.8, 3.461, turn)
  put('monstera', 1.359, 3.431)
  return m
}

function daisy(b: Batch, color: number) {
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    b.ball(.075, .11 * Math.cos(a), .11 * Math.sin(a), .002 * (i % 2), color, LOOK.matte,
      { rz: a, s: [1.18, .46, .37] })
  }
  b.ball(.073, 0, 0, .024, 0xf8b630, LOOK.matte, { s: [1, 1, .56] })
    .ball(.052, 0, 0, -.025, 0x3c8543, LOOK.matte)
}

/** Hide the growth below the soil until it clears the rim. The whole
 * plant stays with the worktop when it is carried away. */
export function potting(s: Site, room: Footprint, x: number, z: number, index: number) {
  const bench = fit(s, room, x, z, 0, { name: 'Potting bench', model: pottingBench, size: [2.92, 1.68, 1.08], mass: 63 })
  const m = new Machine(s, bench, 'Potting bench', 'Water', [-.42, .94, .498])
  m.eyeLevel = 1.317
  const drops = m.part('sprinkle', b => {
    for (const x of [-.019, 0, .019]) b.cyl(.009, .012, .453, x / 2, 0, x, 0x86d9ea, LOOK.gloss, 6, { rz: x * 2 })
  }, -.18, 1.275, .205)
  const leaves = [-1, 1, -1, 1].map((e, i) => m.part('leaf' + e, b => {
    b.ball(.107, e * .084, .033, 0, e < 0 ? 0x58ac4b : 0x3e8732, LOOK.matte, { rz: .42 * e, s: [1.15, .315, .526] })
    b.box(.167, .009, .01, e * .074, .043, .02, 0x93db55, LOOK.matte, .003, { rz: .4 * e })
  }, 0, 1.07 + i * .099, .205))
  const stalk = Array.from({ length: 6 }, () => m.part('stalk', b => b.cyl(.017, .019, .115, 0, 0, 0, 0x347f42, LOOK.matte, 7)))
  const flowers = [0xff745a, 0xffe9b3, 0xed5997, 0x9d82f8].map(c => m.part('daisy' + c, b => daisy(b, c)))
  m.power(drops)
  let n = index
  m.resetWith(() => { n = index })
  m.use = () => {
    if (m.verb === 'Prune') {
      m.play('snap')
      for (const part of m.parts) part.show(false)
      m.stop('Water')
      return
    }
    const flower = flowers[n++ % flowers.length]!
    m.play('trickle')
    m.run(t => {
      drops.show(t < 1.21)
      const growth = .61 * ease(t, .36, 2.15)
      for (const [i, piece] of stalk.entries()) {
        const y = Math.min(.11 * i + .055, growth - .055)
        piece.pose(0, 1.04 + y, .205).show(y > .11 * i - .055)
      }
      for (const [i, leaf] of leaves.entries()) {
        const a = ease(growth, .1 + i * .099, .26 + i * .099)
        leaf.pose(0, 1.13 + i * .099, .205, i < 2 ? .19 : -.55, 0, (i % 2 ? 1 : -1) * (1 - a)).show(a > 0)
      }
      flower.pose(0, growth + 1.04, .209, 0, (1 - ease(t, 1.51, 2.36)) * -turn, .08 * Math.sin(t * 8)).show(t >= 1.5)
      if (t >= 2.36) {
        m.play('ding', .3)
        m.stop('Prune')
      }
    })
  }
  return m
}

export function florist(s: Site, room: Footprint, put: Stock, index: number) {
  const m = potting(s, room, -2.686, -.884, index)
  for (const e of [-1, 1]) {
    for (const z of [-3.346, -.771, 1.804]) {
      fit(s, room, e * 5.08, z, -e * turn, { name: 'Fern stand', model: fernStand, size: [2.27, 2.1, 1.05] })
    }
    put('flowers', e * 3.569, -5.152)
    put('monstera', e * 1.324, -4.994)
    put('flowers', e * 2.746, 3.032)
    put('cactus', e * 4.822, 3.838)
  }
  put('flowers', 2.276, -.863, -turn)
  put('armchair', 2.859, -2.941, -.67)
  return m
}
