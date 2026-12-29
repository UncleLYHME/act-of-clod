import { MathUtils } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import { bead, CREAM, DARK, GOLD, INK, RED, type Display, type Item } from './item.ts'

const SHELL = 0xd63b18, EDGE = 0xff8033, RUST = 0x8b2717, SEA = 0x075674, FOAM = 0x7af1f6
const GLEAM: Look = [.3, .09, .28, 0]
const { sin, cos, max } = Math
const { smoothstep } = MathUtils
const sides = [-1, 1]

/** One large animal, facing out between its two claws. */
function armour(b: Batch): void {
  for (let i = 0; i < 5; i++) {
    const z = -.074 - .036 * i
    b.ball(.084 - .006 * i, 0, .127 - .014 * i, z, i % 2 ? RUST : SHELL, GLEAM, { s: [1, .89, .76] })
  }
  for (const s of sides) {
    b.ball(.062, s * .043, .049, -.238, SHELL, GLEAM, { ry: -.52 * s, s: [.69, .338, 1] })
    b.pipe([[s * .071, .146, .056], [s * .165, .171, -.011], [s * .188, .208, .044]], .025, RUST, GLEAM, 7)
    bead(b, .037, s * .167, .172, 0, EDGE, GLEAM)
  }
  b.ball(.102, 0, .152, .014, SHELL, GLEAM, { s: [1, .965, 1.436], rx: -.317 })
  b.ball(.073, 0, .156, .105, EDGE, GLEAM, { s: [1, .91, .94] })
  for (const s of sides) {
    b.pipe([[s * .047, .218, .074], [s * .062, .273, .113]], .014, RUST, GLEAM, 4)
    b.ball(.035, s * .062, .271, .114, CREAM, LOOK.glow)
    b.ball(.022, s * .059, .276, .137, INK, LOOK.gloss)
    bead(b, .006, s * .059 - .006, .283, .158, 0xfffdf6, LOOK.lamp)
    for (let i = 0; i < 3; i++) {
      bead(b, .011, s * .084, .181, .064 - i * .046, EDGE, GLEAM)
      b.pipe([[.018 * s, .141, .159], [s * (.029 + i * .009), .102, .188 + .011 * i]], .006, SHELL, GLEAM, 3)
    }
  }
}

/** Alternating feet. */
function legs(b: Batch, pair: number): void {
  for (let i = 0; i < 4; i++) for (const s of sides) {
    if ((i + (s > 0 ? 1 : 0)) % 2 !== pair) continue
    const z = .051 - .052 * i, x = s * (.141 + .012 * i)
    b.pipe([[s * .054, .128, z], [x, .12, z * 1.26], [x * 1.13, .03, z * 1.44]], .012, SHELL, GLEAM, 6)
    bead(b, .016, x, .119, z * 1.26, EDGE)
  }
}

function feelers(b: Batch): void {
  for (const s of sides) {
    b.pipe([[s * .033, .219, .146], [s * .123, .345, .17], [s * .294, .444, .115], [s * .412, .433, .03]], .0053, EDGE, GLEAM, 12)
    b.pipe([[s * .022, .205, .149], [s * .009, .324, .173]], .0041, RUST, GLEAM, 6)
  }
}

function claw(b: Batch, s: number): void {
  b.pipe([[s * .183, .145, .022], [s * .193, .184, .07], [s * .228, .177, .114]], .026, EDGE, GLEAM, 5)
  b.ball(.077, s * .238, .189, .159, SHELL, GLEAM, { s: [1.04, 1, 1.266], ry: -.18 * s })
  b.pipe([[s * .26, .166, .16], [s * .223, .135, .241], [s * .166, .155, .286]], .022, SHELL, GLEAM, 8)
  for (let i = 0; i < 4; i++) bead(b, .01, s * (.264 + i * .01), .219 - i * .016, .234 - i * .009, EDGE, GLEAM)
}

function pincer(b: Batch, s: number): void {
  b.pipe([[s * .238, .206, .19], [s * .198, .231, .244], [s * .148, .211, .279]], .021, EDGE, GLEAM, 8)
  bead(b, .021, s * .148, .211, .279, SHELL, GLEAM)
}

function scuttle(d: Display): void {
  const a = d.time * 1.37, t = max(0, d.hit)
  const shift = d.calm ? 0 : .083 * sin(a)
  const startle = d.calm ? 0 : .057 * sin(14 * t) * Math.exp(-4.8 * t)
  const high = max(0, startle)
  const attention = d.calm ? 0 : (1 - smoothstep(Math.hypot(d.eye.x, d.eye.z), 1.12, 2.5)) * smoothstep(d.eye.z, .09, .59)
  d.turn(0, [0, 0, 0], 0, 0, 0, shift, high)
  for (const [i, s] of sides.entries()) {
    const step = d.calm ? 0 : .016 * cos(a) * s
    d.turn(1 + i, [0, 0, 0], 0, 0, 0, shift + step * sin(13 * a), high + max(0, step * cos(13 * a)))
    // The two hinges share the rise of the wrist. Close the cutters on
    // the first knock and send the antennae back with the recoil.
    const lift = .067 * attention + startle
    const close = smoothstep(t, 0, .11) - smoothstep(t, .26, .74)
    const bite = close * .449 - (1 - close) * (.17 + .131 * sin(4 * a + s)) * attention
    d.turn(3 + i, [0, 0, 0], 0, 0, 0, shift, high + lift)
    d.turn(5 + i, [s * .246, .19, .199], 0, 0, s * bite, shift, high + lift)
  }
  d.turn(7, [0, .212, .146], (d.calm ? 0 : .166 * sin(3.2 * a)) - high * 4, 0, 0, shift, high)
  d.cue(.11, 'snap', .63)
}

export const lobster = {
  name: 'Lobster, plotting', value: 540, mass: 26, half: [.6, .62, .36], cover: 'food', sound: 'splash',
  debris: { bit: 'crumb', color: [0x8fc6d8, RED], n: 40 },
  parts: [armour, b => legs(b, 0), b => legs(b, 1), b => claw(b, -1), b => claw(b, 1),
    b => pincer(b, -1), b => pincer(b, 1), feelers],
  move: scuttle,
  build(b, [c]) {
    b.box(1.1, .105, .6, 0, -.567, 0, DARK, LOOK.matte, .018)
    b.box(1.16, .484, .66, 0, -.294, 0, c, LOOK.wood, .02)
    b.box(1.13, .58, .017, 0, .257, -.33, SEA, GLEAM, 0)
    b.box(1.14, .045, .652, 0, .009, 0, 0xf4deac, LOOK.matte, .003)
    b.box(1.2, .082, .717, 0, -.044, 0, INK, LOOK.gloss, .011)
    b.box(1.108, .018, .046, 0, .534, -.296, FOAM, LOOK.glow, .005)
    for (const s of sides) {
      b.box(1.2, .078, .054, 0, .575, .332 * s, INK, LOOK.gloss, .01)
      b.box(.058, .076, .627, s * .57, .575, 0, INK, LOOK.gloss, .008)
      b.box(.532, .376, .029, .283 * s, -.298, .331, SEA, LOOK.wood, .01)
      b.box(.022, .094, .022, .069 * s, -.219, .351, GOLD, LOOK.metal, .006)
      for (const z of [-.328, .328]) b.box(.029, .565, .037, s * .565, .258, z, DARK, LOOK.gloss, 0)
      for (let i = 0; i < 3; i++) {
        b.ball(.114, (.4 + i * .05) * s, .099 + .035 * i, -.18 - .04 * sin(i), i % 2 ? 0x39bc78 : 0x69d089, GLEAM, { s: [.22, 1.2 + i * .45, .26], rz: s * (.52 - i * .254) })
        b.gem(.056, 1, (.386 + .036 * i) * s, .033, -.153 + .093 * i, i % 2 ? 0xb38356 : 0x88665b, LOOK.matte)
      }
    }
    b.cyl(.034, .046, .049, -.349, .05, -.057, 0x547583, LOOK.gloss, 9)
    b.pipe([[-.349, .061, -.057], [-.322, .055, -.206], [-.33, .117, -.306], [-.33, .545, -.306]], .008, INK, LOOK.rubber, 8)
    for (let i = 0; i < 32; i++) {
      b.gem(.012 + .008 * (i % 3), 0, (i * 17 % 32 - 15.5) * .033, .028, .217 + .063 * sin(i * 4.1), i % 2 ? 0xf5c58b : 0xbf8c67, LOOK.matte)
    }
  },
} as const satisfies Item
