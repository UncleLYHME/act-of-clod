import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import { bear, rosette } from './prize.ts'
import { GOLD, IVORY, RED } from './wheelwork.ts'

const { PI, sin, cos, hypot } = Math
const NAVY = 0x13243d, CHERRY = 0xa12438, HONEY = 0xffb92f, PINE = 0x197975
const BULB = 0xffd27f, BIAS: Look = [.91, 0, .083, 0]
const out = { rx: PI / 2 }

/** Scalloped valance, raised centre seam and ribs on the reverse.
 * The two drops shelter the people waiting beside the wooden counter. */
function canvas(b: Batch): void {
  const width = 7.34 / 19
  const sag = (i: number) => 3.555 - .152 * cos(i * PI / 9)
  for (let i = -9; i <= 9; i++) {
    const x = i * width, stripe = i % 2 ? CHERRY : IVORY
    b.box(width + .001, .065, 5.63, x, 3.575, 2.142, stripe, BIAS, 0)
    b.box(width, .347, .074, x, 3.406, -.643, stripe, BIAS, 0)
    b.cyl(width / 2, width / 2, .06, x, 3.246, -.642, stripe, BIAS, 16, out)
    b.gem(.046, 1, x, 3.168, -.684, BULB, LOOK.lamp)
    b.box(width, .216, .076, x, 3.551, 4.91, stripe, BIAS, 0)
    if (i % 2 === 0) b.box(.061, .073, 5.221, x, 3.318, 2.08, 0xbd6530, LOOK.wood, 0)
    b.box(width - .004, .028, 5.417, x, 3.342, 2.129, i % 2 ? 0xc14245 : 0xe99d65, BIAS, 0)
    b.gem(.063, 1, x, sag(i) - .551, -.318, BULB, LOOK.lamp)
    if (i > -9) {
      const dh = sag(i) - sag(i - 1)
      b.box(hypot(width, dh) + .01, .019, .019, x - width * .5, sag(i) - .494 - dh / 2,
        -.318, NAVY, LOOK.rubber, 0, { rz: Math.atan2(dh, width) })
    }
  }
  for (const e of [-1, 1]) {
    b.box(5.414, .078, .144, 0, 3.806 + e * .413, -.55, GOLD, LOOK.metal, .011)
    for (let i = -10; i <= 10; i++) b.gem(.044, 1, i * .235, 3.806 + e * .402, -.638, BULB, LOOK.lamp)
    b.box(.508, .49, .276, e * 2.719, 3.774, -.494, PINE, LOOK.gloss, .037, { rz: PI / 4 })
    rosette(b, e * 2.693, 3.781, -.638, .423)
    b.cyl(.076, .114, .712, e * 3.416, 3.782, -.176, GOLD, LOOK.metal, 13)
    b.ball(.132, e * 3.416, 4.164, -.176, BULB, LOOK.lamp)
    for (const end of [-1, 1]) {
      b.box(.102, .697, .105, e * 3.416, 3.031, 2.22 + end * 2.068, GOLD, LOOK.paint, .013, { rx: end * .816 })
    }
    // A gathered pair of red curtains on each side.
    for (let i = 0; i < 5; i++) {
      const x = 3.328 - i * .146, z = .127 + .038 * (i % 2)
      const seam = (y: number, f: number) => [e * (3.36 * (1 - f) + f * x), y, z] as const
      b.pipe([seam(3.34, 1), seam(2.97, .895), seam(2.427, .577), seam(1.714, .284), seam(.86, .58)],
        .114, i % 2 ? 0x982031 : 0xe03439, BIAS, 18)
    }
    b.box(.471, .112, .302, 3.267 * e, 1.707, .156, GOLD, LOOK.metal, .047)
    b.cyl(.019, .058, .21, 3.1 * e, 1.547, -.026, GOLD, LOOK.paint, 10)
    b.box(.144, 3.043, .098, e * 3.415, 1.621, -.301, GOLD, LOOK.gloss, .027)
    for (let i = 0; i < 12; i++) b.gem(.044, 1, 3.415 * e, .252 + i * .247, -.358, BULB, LOOK.lamp)
  }
}

function targets(b: Batch, lane: number, front: number): void {
  b.box(3.773, .686, .079, 0, 2.624, 4.577, GOLD, LOOK.metal, .045)
  for (const e of [-1, 1]) {
    b.box(6.731, .063, .134, 0, 2.624 + e * .351, 4.528, HONEY, LOOK.metal, .018)
    b.box(.054, 1.249, 4.144, e * lane / 2, .611, 2.537, NAVY, LOOK.gloss, .023)
    b.box(.116, .05, 4.113, e * lane / 2, 1.127, 2.554, HONEY, LOOK.metal, .016)
    for (let i = 0; i < 9; i++) {
      const z = .899 + i * .359
      b.gem(.033, 1, e * lane / 2, 1.149, z, BULB, LOOK.lamp)
    }
    b.box(6.778, .046, .083, 0, .301 + e * .225, front, GOLD, LOOK.metal, .015)
  }
  for (let i = -1; i <= 1; i++) {
    const x = lane * i
    b.cyl(.726, .726, .039, x, 1.487, 4.582, HONEY, BIAS, 28, out)
    b.cyl(.704, .704, .039, x, 1.487, 4.552, NAVY, BIAS, 28, out)
    b.box(1.407, 1.114, .051, x, .936, 4.51, NAVY, BIAS, 0)
    for (let j = 0; j < 11; j++) {
      const a = (j / 10 - .5) * PI
      b.gem(.04, 1, x + sin(a) * .65, 1.49 + cos(a) * .65, 4.512, BULB, LOOK.lamp)
    }
    b.box(.897, .056, .507, x, 1.072, front + .284, NAVY, LOOK.rubber, .027)
    b.box(1.447, .449, .057, x, .762, front - .012, i % 2 ? RED : PINE, LOOK.paint, .024)
    rosette(b, x, .768, front - .047, .198)
    b.box(1.466, .062, .115, x, .981, front - .025, IVORY, LOOK.glow, .015)
    // Brass return slot and footrest.
    b.box(1.462, .73, .056, x, .393, -.095, GOLD, LOOK.metal, .035)
    b.box(.708, .034, .326, x, .888, -.002, 0xeeb555, LOOK.metal, .012)
  }
  for (const e of [-1, 1]) {
    for (let i = 0; i < 6; i++) b.box(.182, .749, .07, (2.365 + i * .189) * e, .384, -.092, i % 2 ? IVORY : RED, LOOK.paint, 0)
    b.box(7.095, .033, .066, 0, .838 + e * .046, -.204, HONEY, LOOK.metal, .007)
    b.box(.796, .126, .855, e * 2.729, 1.718, 3.881, GOLD, LOOK.gloss, .022)
  }
}

/** Folding side panels and a painted sign facing each approach. */
function wings(b: Batch, g: THREE.Group) {
  b.box(6.61, .048, 4.558, 0, -.015, 2.3, 0x512636, LOOK.wood, 0)
  for (let j = -6; j <= 6; j++) {
    b.box(.431, .079, .044, j * .518, .25, 4.79, GOLD, LOOK.gloss, .01)
    b.box(.245, 3.026, .052, j * .518, 1.816, 4.794, j % 2 ? RED : IVORY, LOOK.paint, .01)
  }
  b.box(5.053, 1.485, .155, 0, 1.875, 4.882, HONEY, LOOK.gloss, .045)
  const back = sign(['TIN CAN ALLEY', 'ROUND THE FRONT'], 4.916, 1.331, { bg: '#162b43', ink: '#ffd49a' })
  back.position.set(0, 1.875, 4.967)
  g.add(back)
  for (const e of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const z = .135 + i * .369
      b.box(.041, 3.227, .366, 3.506 * e, 1.614, z, i % 2 ? PINE : 0x208c82, LOOK.wood, 0)
      b.box(.044, .774, .361, 3.533 * e, .452, z, i % 2 ? RED : IVORY, LOOK.matte, .006)
    }
    for (const y of [.087, .867, 3.199]) b.box(.197, .102, 4.933, e * 3.487, y, 2.287, GOLD, LOOK.metal, .016)
    for (let i = 0; i < 4; i++) {
      b.box(.206, 3.163, .163, 3.483 * e, 1.579, .027 + i * 1.535, RED, LOOK.paint, .025)
      b.box(.152, 3.119, .069, 3.317 * e, 1.567, .027 + i * 1.535, HONEY, LOOK.wood, .007)
    }
    b.at(e * 3.605, 2.04, 2.33, -e * PI / 2, () => {
      b.box(3.738, 1.366, .156, 0, 0, 0, GOLD, LOOK.gloss, .061)
      for (const side of [-1, 1]) rosette(b, 1.77 * side, 0, -.153, .328)
    })
    const advert = sign(['TIN CAN ALLEY', 'WIN A BEAR'], 3.491, 1.209, { bg: '#b2263a', ink: '#ffe9be', backlit: true })
    advert.position.set(3.704 * e, 2.04, 2.33)
    advert.rotation.y = e * PI / 2
    g.add(advert)
  }
}

export function dressBooth(g: THREE.Group, s: number, front: number) {
  const b = new Batch()
  wings(b, g)
  canvas(b)
  targets(b, s, front)
  g.add(b.mesh())
  for (const e of [-1, 1]) {
    const toy = bear(e < 0 ? 0xf5c277 : 0xe99046, RED)
    toy.position.set(2.687 * e, 2.711, 3.721)
    toy.scale.setScalar(1.098)
    toy.rotation.y = e * .36
    g.add(toy)
  }
}
