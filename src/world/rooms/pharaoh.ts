import { MathUtils } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { bead, cone, GILT, type Display, type Item } from './item.ts'

const GOLD = 0xf8c357, BRONZE = 0xca792c, LIGHT = 0xffe494
const LAPIS = 0x1e3d82, GLASS = 0x30babc, CORAL = 0xc73b24, INK = 0x18172b
const { smoothstep, clamp } = MathUtils

/** Gilt chin, long lines of kohl and a ceremonial false beard. */
function mask(b: Batch): void {
  b.ball(.212, 0, .641, .234, GOLD, GILT, { s: [.94, 1.13, .55] })
  b.ball(.129, 0, .523, .27, GOLD, GILT, { s: [1, .93, .59] })
  b.cyl(.024, .036, .108, 0, .626, .351, LIGHT, GILT, 8, { rx: -.22 })
  for (const s of [-1, 1]) {
    const x = s * .081
    b.at(x, .648, .334, s * .26, () => {
      b.ball(.062, 0, 0, 0, INK, LOOK.gloss, { s: [1, .59, .4], rz: s * .1 })
      b.ball(.048, 0, .001, .016, 0xfff5d7, LOOK.gloss, { s: [1, .51, .32] })
      b.ball(.022, 0, 0, .026, INK, LOOK.gloss, { s: [1, 1, .53] })
      bead(b, .006, -.006, .008, .038, 0xffffee, LOOK.lamp)
    })
    b.pipe([[s * .126, .651, .322], [s * .15, .657, .312], [s * .18, .662, .284]], .008, INK, LOOK.gloss, 6)
    b.pipe([[s * .028, .691, .347], [x, .719, .329], [s * .149, .715, .301]], .014, LAPIS, LOOK.gloss, 6)
    b.ball(.041, s * .059, .58, .339, BRONZE, GILT, { s: [1, .36, .22] })
  }
  b.pipe([[-.066, .524, .336], [0, .513, .35], [.066, .524, .336]], .011, 0x793a20, LOOK.gloss, 7)
  b.cyl(.046, .034, .158, 0, .36, .313, LAPIS, LOOK.gloss, 10, { rx: -.25 })
  for (let i = 0; i < 4; i++) b.cyl(.046, .046, .014, 0, .303 + i * .041, .331 - i * .01, GOLD, GILT, 10, { rx: -.25 })
}

/** The occupant of the loose panel. */
function cat(b: Batch): void {
  b.ball(.105, 0, .513, .152, INK, LOOK.gloss)
  b.ball(.139, 0, .621, .158, INK, LOOK.gloss, { s: [1.14, .93, .79] })
  for (const s of [-1, 1]) {
    const x = .087 * s
    cone(b, .073, .147, x, .732, .163, INK, LOOK.gloss, 6)
    b.cyl(0, .042, .093, x, .732, .203, 0xe6887e, LOOK.matte, 5, { rx: -.34 })
    b.ball(.038, s * .056, .64, .251, 0x9cf06c, LOOK.glow, { s: [1, 1.09, .5] })
    b.ball(.017, s * .056, .64, .271, INK, LOOK.gloss, { s: [.76, 1.75, .45] })
    bead(b, .007, s * .056 - .005, .651, .281, 0xffffff, LOOK.lamp)
    b.ball(.031, s * .027, .583, .257, 0xffedd3, LOOK.matte)
    for (const e of [-1, 1]) b.box(.096, .005, .005, s * .098, .581 + e * .014, .264, LIGHT, LOOK.glow, 0, { rz: s * e * .16 })
    b.ball(.036, x, .474, .2, 0xffedd3, LOOK.matte, { s: [1.19, 1, 1.6] })
  }
  bead(b, .016, 0, .604, .292, 0xe77d7c)
}

function lid(d: Display): void {
  const { eye, hit, calm } = d
  const t = Math.max(0, hit), open = smoothstep(t, .025, .235)
  // The latch rattles before the face lifts all the way clear.
  const peek = calm ? 0 : (1 - smoothstep(Math.hypot(eye.x, eye.z), 1.18, 2.6)) * smoothstep(eye.z, .1, .7)
  const bounce = calm ? 0 : Math.sin(21 * t) * Math.exp(-3.8 * t)
  const up = open * (1.42 - .46 * bounce) + peek * (1 - open) * (.22 + .07 * Math.sin(d.time * 9))
  d.turn(0, [0, .854, .214], -up)
  const pop = smoothstep(t, .138, .37)
  const stare = pop * clamp(Math.atan2(eye.x, Math.max(.4, eye.z)), -.59, .59)
  d.turn(1, [0, .61, .157], -.13 * pop, stare, bounce * .43, 0, -pop * .022, pop * .134)
  d.cue(.18, 'meow', .92)
}

export const pharaoh = {
  name: 'Pharaoh, long-term storage', value: 1400, mass: 50, half: [.45, 1.02, .34], sound: 'creak',
  debris: { bit: 'paper', color: [0xe8dcc0], n: 44 }, parts: [mask, cat], move: lid,
  build(b) {
    b.box(.64, .09, .53, 0, -.975, -.018, LAPIS, LOOK.gloss, .018)
    b.box(.612, .061, .507, 0, -.919, -.018, GOLD, GILT, .009)
    b.spin([[.24, -.9], [.28, -.75], [.34, -.34], [.44, .166], [.392, .22], [.284, .43], [0, .5]], 0, 0, -.03, GOLD, GILT, 18, { s: [1, 1, .654] })
    // Enamel collar and crook across the chest.
    for (let i = 0; i < 5; i++) {
      const r = .426 - .023 * i
      b.cyl(r - .021, r, .045, 0, .235 + i * .045, -.021, [LAPIS, GLASS, CORAL, GOLD, LAPIS][i]!, LOOK.gloss, 20, { s: [1, 1, .678] })
    }
    for (const s of [-1, 1]) {
      b.pipe([[s * .32, .114, .171], [s * .254, -.063, .207], [-s * .146, .157, .274]], .05, BRONZE, GILT, 10)
      b.ball(.062, -s * .15, .16, .264, LIGHT, GILT)
      b.cyl(.018, .018, .478, s * .171, .085, .283, LAPIS, LOOK.gloss, 7, { rz: -.5 * s })
      bead(b, .035, s * .283, .291, .28, s < 0 ? CORAL : GLASS)
    }
    for (let i = 0; i < 6; i++) {
      const r = .397 - .022 * i
      b.cyl(r, r - .01, .046, 0, -.091 - .128 * i, -.03, i % 2 ? LAPIS : GLASS, LOOK.gloss, 18, { s: [1, 1, .695] })
    }
    b.box(.133, .712, .038, 0, -.447, .197, LAPIS, LOOK.gloss, .008, { rx: .136 })
    for (let i = 0; i < 6; i++) {
      b.box(.056, .056, .021, 0, -.157 - i * .113, .259 - i * .016, i % 2 ? GOLD : LIGHT, GILT, .004, { rz: Math.PI / 4 })
    }
    // Striped headcloth, flared a little at the temples.
    const radius = (y: number) => .393 * Math.sqrt(Math.max(0, 1 - ((y - .652) / .354) ** 2))
    for (let i = 0; i < 15; i++) {
      const y = .361 + .043 * i
      b.spin([[radius(y), y], [radius(y + .043), y + .043]], 0, 0, -.039, i % 2 ? GOLD : LAPIS, i % 2 ? GILT : LOOK.gloss, 18, { s: [1, 1, .595] })
    }
    b.cyl(radius(.361), .27, .041, 0, .34, -.039, LAPIS, LOOK.gloss, 18, { s: [1, 1, .595] })
    b.ball(.211, 0, .618, .149, INK, LOOK.matte, { s: [1, 1.22, .25] })
    for (const s of [-1, 1]) {
      b.box(.119, .447, .138, s * .257, .535, .125, GOLD, GILT, .022, { rz: -.08 * s })
      for (let i = 0; i < 6; i++) b.box(.125, .03, .144, s * (.243 + .005 * i), .354 + .067 * i, .13, LAPIS, LOOK.gloss, .008)
      b.cyl(.039, .039, .112, s * .195, .849, .19, GOLD, GILT, 10, { rz: Math.PI / 2 })
    }
    b.box(.407, .056, .179, 0, .852, .132, BRONZE, GILT, .02)
    b.ball(.064, 0, .906, .224, GLASS, GILT, { s: [1.27, 1.32, .45] })
    b.pipe([[0, .85, .258], [0, .943, .266], [0, .95, .3]], .024, GOLD, GILT, 8)
    b.ball(.039, 0, .944, .292, LIGHT, GILT, { s: [1, .75, 1.3] })
    for (const s of [-1, 1]) bead(b, .009, s * .02, .951, .328, INK)
  },
} as const satisfies Item
