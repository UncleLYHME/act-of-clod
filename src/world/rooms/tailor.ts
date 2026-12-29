import { MathUtils } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { bead, GILT, GOLD, INK, STEEL, type Display, type Item } from './item.ts'

const BONE = 0xf7dec2, PEARL = 0xfff6db, LIP = 0xca293e, MIDNIGHT = 0x242639
const { sin, exp, abs } = Math
const { smoothstep, clamp } = MathUtils
const positions = [-.4, 0, .4] as const

/** A pressed shirt, lapels, and an improbably precise bow tie. */
function dinner(b: Batch): void {
  b.spin([[.119, .17], [.157, .34], [.056, .421]], 0, 0, .009, PEARL, LOOK.matte, 14, { s: [1, 1, .696] })
  for (const s of [-1, 1]) {
    b.pipe([[s * .065, .398, .057], [s * .096, .336, .098], [0, .158, .092]], .022, 0x506076, LOOK.matte, 7)
    b.cyl(.039, .015, .049, s * .032, .356, .128, LIP, LOOK.gloss, 5, { rz: -s * 1.57 })
  }
  bead(b, .019, 0, .356, .137, 0xf2494c)
  for (let i = 0; i < 3; i++) bead(b, .011, 0, .115 - .071 * i, .088, GOLD, GILT)
  b.box(.052, .022, .018, .09, .271, .096, LIP, LOOK.matte, 0, { rz: .19 })
  b.cyl(.102, .106, .133, 0, .775, -.003, MIDNIGHT, LOOK.matte, 15, { rz: -.1 })
  b.cyl(.149, .147, .019, -.008, .714, -.003, INK, LOOK.matte, 16, { rz: -.1 })
  b.cyl(.108, .108, .028, -.004, .742, -.003, LIP, LOOK.gloss, 16, { rz: -.1 })
}

function frock(b: Batch, s: number, cloth: number): void {
  b.spin([[0, -.325], [.175, -.325], [.154, -.246], [.122, .027]], 0, 0, 0, cloth, LOOK.matte, 16, { s: [1, 1, .82] })
  b.cyl(.176, .181, .021, 0, -.311, 0, INK, LOOK.matte, 16, { s: [1, 1, .82] })
  b.cyl(.127, .125, .053, 0, .041, 0, MIDNIGHT, LOOK.gloss, 16, { s: [1, 1, .72] })
  b.box(.059, .041, .012, 0, .04, .092, GOLD, GILT, .006)
  for (let i = -4; i <= 4; i++) {
    bead(b, .013, i * .023, .3 + .00475 * i * i, .115 - .00382 * i * i, PEARL, LOOK.glow)
  }
  b.ball(.145, s * .022, .713, -.009, cloth, LOOK.matte, { rz: s * .31, s: [1, .46, .91] })
  b.cyl(.167, .166, .017, s * .019, .703, -.004, cloth, LOOK.matte, 16, { rz: s * .31 })
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257
    bead(b, .024, s * .085 + .032 * sin(a), .75 + .032 * Math.cos(a), .106, PEARL)
  }
  bead(b, .021, s * .085, .75, .126, GOLD, GILT)
}

/** Two shop dummies in borrowed hats. The one in the middle is watching. */
function dress(b: Batch, side: number, cloth: number): void {
  const sleeve = side ? cloth : MIDNIGHT
  b.spin([[0, -.234], [.148, -.234], [.142, -.14], [.116, .036], [.138, .194], [.163, .312], [.142, .353], [.052, .408]], 0, 0, 0, sleeve, LOOK.matte, 14, { s: [1, 1, .68] })
  b.cyl(.047, .055, .171, 0, .446, -.005, BONE, LOOK.gloss, 10)
  b.ball(.116, 0, .593, .001, BONE, LOOK.gloss, { s: [.871, 1.229, .934] })
  b.ball(.071, 0, .54, .029, BONE, LOOK.gloss, { s: [1.09, 1.12, 1.033] })
  for (const s of [-1, 1]) {
    const elbow = s * (side === s ? .177 : .148), wrist = s * (side === s ? .072 : .137)
    b.pipe([[.129 * s, .318, 0], [elbow, .111, .038], [wrist, .036, .115]], .028, BONE, LOOK.gloss, 9)
    b.ball(.055, s * .137, .302, 0, sleeve, LOOK.matte, { s: [.89, 1.46, 1.05] })
    b.ball(.037, wrist, .018, .123, BONE, LOOK.gloss, { s: [.91, 1.28, .7], rz: -.44 * s })
    if (side) b.cyl(.013, .018, .052, s * .092, .537, .018, GOLD, GILT, 7)
    else {
      b.box(.046, .01, .009, s * .045, .64, .098, INK, LOOK.gloss, .004, { rz: s * .21 })
      b.box(.032, .005, .009, s * .042, .59, .096, INK, LOOK.gloss, 0, { ry: s * .38 })
      b.pipe([[s * .012, .543, .104], [s * .036, .538, .101], [s * .068, .545, .085]], .009, INK, LOOK.matte, 5)
    }
  }
  if (side) frock(b, side, cloth)
  else dinner(b)
}

function eyes(b: Batch): void {
  for (const s of [-1, 1]) {
    b.at(s * .043, .59, .096, s * .38, () => {
      b.ball(.022, 0, 0, 0, PEARL, LOOK.gloss)
      b.ball(.012, -s * .002, 0, .016, INK, LOOK.gloss)
      bead(b, .0048, -.004, .006, .026, 0xffffff, LOOK.lamp)
    })
  }
}

function collapse(d: Display): void {
  const glance = d.calm ? 0 : clamp(Math.atan2(d.eye.x, Math.max(.1, d.eye.z)), -.51, .51)
    * smoothstep(d.eye.z, 0, .56) * (1 - smoothstep(Math.hypot(d.eye.x, d.eye.z), 1.4, 3.6))
  const blink = d.calm ? 0 : 1 - smoothstep(abs(d.time % 3.87 - 1.6), .039, .114)
  // Each reaches its stop just as the next starts to fall.
  for (let i = 0; i < 3; i++) {
    const x = positions[i]!, fall = Math.max(0, d.hit - .16 * i), t = Math.max(0, fall - .17)
    const kick = d.calm ? 0 : sin(28 * t) * exp(-7 * t)
    // Air bleeds back into each cylinder. Once at rest the model fills
    // its collider again, including when the stand has tipped over.
    const drop = -.416 * (Math.min(1, (fall / .17) ** 2) - smoothstep(fall, .8, 1.36)) + .098 * Math.max(0, kick)
    const yaw = (i === 1 ? glance : 0) + kick * (i === 1 ? -.48 : .56)
    d.turn(i, [x, 0, 0], kick * .184, yaw, 0, 0, drop)
    if (i === 1) d.turn(3, [0, 0, 0], kick * .184, yaw, 0, 0, drop, -.046 * blink)
    d.cue(.17 + .16 * i, i === 1 ? 'twang' : 'clink', .73)
  }
}

export const mannequins = {
  name: 'Mannequins, one of them blinked', value: 420, mass: 16, half: [.62, .92, .28], sound: 'yelp',
  debris: { bit: 'crumb', color: [0xf0d8c0], n: 30 },
  build(b) {
    b.box(1.219, .078, .52, 0, -.881, 0, MIDNIGHT, LOOK.gloss, .02)
    b.box(1.213, .013, .517, 0, -.852, 0, GOLD, GILT, .004)
    for (const x of positions) {
      b.cyl(.127, .165, .046, x, -.82, 0, STEEL, LOOK.metal, 14)
      b.cyl(.026, .047, .58, x, -.513, 0, STEEL, LOOK.metal, 9)
      b.cyl(.049, .048, .063, x, -.746, 0, GOLD, GILT, 10)
    }
  },
  parts: [
    (b, [c]) => b.at(-.4, -.013, 0, .112, () => dress(b, -1, c)),
    b => dress(b, 0, MIDNIGHT),
    (b, [, d]) => b.at(.4, -.032, 0, -.119, () => dress(b, 1, d)),
    eyes,
  ],
  move: collapse,
} as const satisfies Item
