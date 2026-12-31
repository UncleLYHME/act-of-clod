import { MathUtils } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Machine } from './machine.ts'

const cream = 0xffedcd, slate = 0x23424b, brass = 0xd89d45
const ease = MathUtils.smoothstep

function cup(b: Batch, full: boolean) {
  b.spin([[0, .002], [.057, .002], [.075, .041], [.088, .129], [.081, .132], [.074, .034], [0, .025]],
    0, 0, 0, cream, LOOK.gloss, 16)
    .cyl(.083, .082, .025, 0, .075, 0, 0x1e8176, LOOK.enamel, 16)
    .ring(.039, .009, -.102, .075, 0, cream, LOOK.gloss, undefined, 10)
  if (full) {
    b.cyl(.081, .079, .012, 0, .114, 0, 0x744128, LOOK.matte, 14)
    for (const e of [-1, 1]) b.ball(.023, e * .014, .121, 0, cream, LOOK.matte, { s: [.7, .066, 1.36], ry: .56 * e })
  }
}

export function barista(s: Site, thing: Thing) {
  const m = new Machine(s, thing, 'Espresso', 'Brew', [.24, 1.34, .5])
  m.eyeLevel = 1.099
  const empty = m.part('demitasse', b => cup(b, false), 0, .975, .47)
  const full = m.part('latte', b => cup(b, true), 0, .975, .47)
  const stream = m.part('coffee', b => b.cyl(.011, .009, .218, 0, 0, 0, 0x5e341c, LOOK.gloss, 6), 0, 1.144, .47)
  const surface = m.part('crema', b => b.cyl(.073, .068, .01, 0, 0, 0, 0xad683a, LOOK.gloss, 16))
  m.power(stream, surface)
  m.resetWith(() => empty.show())
  m.use = guest => {
    if (m.verb === 'Drink') {
      m.stop()
      guest.taste(full, true, drank => {
        empty.show(drank)
        full.show(!drank)
        m.stop(drank ? 'Brew' : 'Drink')
        m.play('clink', .35)
      })
      return
    }
    m.play('fizz')
    m.run(t => {
      stream.show(t > .24 && t < 1.59)
      surface.pose(0, 1.009 + .079 * ease(t, .24, 1.63), .47).show(t > .28 && t < 1.65)
      if (t >= 1.65) {
        empty.show(false)
        full.show()
        m.play('ding', .45)
        m.stop('Drink')
      }
    })
  }
  return m
}

export function oven(b: Batch, draft: boolean) {
  b.box(1.61, 1.19, .944, 0, .645, -.022, 0x343844, LOOK.metal, .038)
    .box(1.73, .13, 1, 0, 1.25, 0, 0x843729, LOOK.enamel, .033)
    .box(1.36, .574, .042, 0, .79, .449, 0x211b22, LOOK.gloss, .01)
    .box(1.33, .043, .444, 0, .535, .428, 0x646574, LOOK.metal, .01)
    .box(.342, .059, .064, 0, 1.141, .469, brass, LOOK.metal, .018)
  if (draft) return
  for (const e of [-1, 1]) {
    b.box(1.56, .13, .046, 0, .275 + .144 * e, .447, 0xa4a5a7, LOOK.metal, .011)
    for (let i = 0; i < 3; i++) {
      b.cyl(.049, .049, .059, e * (.324 + i * .158), 1.141, .476, i === 0 ? 0xd4432b : cream, LOOK.gloss, 12, { rx: Math.PI / 2 })
    }
    for (let i = 0; i < 3; i++) b.box(.556, .016, .018, e * .332, .794 + .194 * i - .19, .476, 0x984024, LOOK.glow, 0)
    b.box(.053, .71, .041, .694 * e, .762, .449, brass, LOOK.metal, 0)
    for (const z of [-.367, .367]) b.cyl(.064, .05, .084, e * .685, .042, z, slate, LOOK.metal, 9)
  }
  for (let j = 0; j < 8; j++) b.box(.112, .021, .026, (j - 3.5) * .18, .253, .454, slate, LOOK.matte, .003)
}

function bun(b: Batch) {
  b.cyl(.107, .087, .061, 0, -.022, 0, 0xb55729, LOOK.matte, 12)
    .ball(.109, 0, 0, 0, 0xe99943, LOOK.matte, { s: [1, .758, 1] })
  for (const e of [-1, 1]) b.box(.037, .008, .11, .034 * e, .073, 0, cream, LOOK.matte, .003, { ry: -.25, rz: -.25 * e })
}

/** Bake one tray. Rolls move out of the oven together and are gone
 * individually when eaten. The tray must be empty before the next bake. */
export function baker(s: Site, thing: Thing) {
  const m = new Machine(s, thing, 'Bread oven', 'Bake', [0, 1.135, .498])
  m.eyeLevel = .709
  const rack = m.part('baking sheet', b => b.box(1.1, .028, .29, 0, 0, 0, slate, LOOK.metal, .008))
  const glow = m.part('oven light', b => b.box(1.276, .423, .015, 0, 0, 0, 0xfa7925, LOOK.lamp, 0), 0, .806, .495)
  const rolls = [-.32, 0, .32].map(x => ({ x, loaf: m.part('bun', bun) }))
  let left = 0
  m.power(glow)
  m.resetWith(() => { left = 0 })
  m.use = guest => {
    if (left) {
      m.stop()
      const roll = rolls[left - 1]!.loaf
      guest.taste(roll, false, ate => {
        if (ate) left--
        m.stop(left ? 'Eat' : 'Bake')
        if (!left) rack.show(false)
      })
      return
    }
    m.play('sizzle')
    m.run(t => {
      glow.show(t < 1.59)
      const z = .193 + .463 * ease(t, 1.51, 2.19)
      rack.pose(0, .576, z).show(t > 1.55)
      for (const { x, loaf } of rolls) loaf.pose(x, .655, z).show(t > 1.55)
      if (t >= 2.19) {
        left = rolls.length
        m.play('ding', .55)
        m.stop('Eat')
      }
    })
  }
  return m
}

export function produceScale(b: Batch, draft: boolean) {
  b.box(1.47, .91, .95, 0, .455, 0, 0x26725d, LOOK.wood, .015)
    .box(1.51, .071, 1, 0, .937, 0, 0xe2ba86, LOOK.wood, .02)
    .box(.702, .317, .38, 0, 1.112, .154, 0x923328, LOOK.enamel, .025)
    .cyl(.255, .255, .174, 0, 1.109, .321, 0x404452, LOOK.metal, 18, { rx: Math.PI / 2 })
    .cyl(.224, .224, .03, 0, 1.109, .41, cream, LOOK.gloss, 20, { rx: Math.PI / 2 })
  if (draft) return
  for (let i = -5; i <= 5; i++) {
    const a = i * .47
    b.box(.014, i % 2 ? .052 : .026, .012, Math.sin(a) * .189, 1.109 + Math.cos(a) * .189, .43, slate, LOOK.paint, 0, { rz: -a })
  }
  for (const e of [-1, 1]) {
    b.box(.085, .889, .077, .691 * e, .45, .45, 0x825431, LOOK.wood, 0)
    b.ball(.105, .482 * e, 1.076, .144, e > 0 ? 0xed5632 : 0x73b351, LOOK.gloss)
  }
}

/** Weigh a sample from the farm stand. The pointer sweeps further as
 * the next apple goes on. Take one at a time until the pan is empty. */
export function grocer(s: Site, thing: Thing, count: number) {
  const m = new Machine(s, thing, 'Produce scale', 'Weigh', [0, 1.11, .45])
  m.eyeLevel = 1.269
  const needle = m.part('weight', b => {
    b.box(.022, .168, .012, 0, .084, 0, 0xb92d24, LOOK.paint, .006)
    b.cyl(.03, .03, .018, 0, 0, .002, brass, LOOK.metal, 9, { rx: Math.PI / 2 })
  }, 0, 1.109, .447)
  const pan = m.part('pan', b => b.spin([[0, 0], [.207, .011], [.369, .11], [.336, .11], [.201, .029], [0, .028]],
    0, 0, 0, 0xa9b3b7, LOOK.metal, 18), 0, 1.381, .115)
  const apples = Array.from({ length: count }, (_, i) => {
    const x = (i - (count - 1) / 2) * .174, z = i % 2 ? .15 : .09
    const item = m.part('apple', b => {
      b.ball(.095, 0, 0, 0, 0xd8422c, LOOK.gloss)
        .cyl(.009, .013, .055, 0, .103, 0, 0x57341f, LOOK.wood, 5)
        .ball(.036, .024, .125, 0, 0x80ad50, LOOK.matte, { s: [1.3, .334, .684] })
    }, x, 1.503, z)
    return { x, z, item }
  })
  let left = count
  const weigh = (load: number) => {
    const offset = load * .013
    needle.pose(0, 1.109, .447, 0, 0, -load * .596)
    pan.pose(0, 1.381 - offset, .115)
    for (const { item, x, z } of apples) item.pose(x, 1.503 - offset, z)
  }
  m.resetWith(() => {
    left = count
    pan.show()
    needle.show()
    for (const { item } of apples) item.show()
    weigh(0)
  })
  m.use = guest => {
    if (m.verb === 'Weigh') {
      m.play('clink')
      guest.say(left * 180 + ' grams')
      m.run(t => {
        weigh(left * (1 - Math.exp(-6 * t) * Math.cos(t * 17)))
        if (t >= 1) m.stop('Eat')
      })
    } else {
      m.stop()
      guest.taste(apples[left - 1]!.item, false, ate => {
        if (ate) weigh(--left)
        m.stop(left ? 'Eat' : undefined)
      })
    }
  }
  return m
}
