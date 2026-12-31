import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'

const GOLD = 0xf0b43c, BRIGHT = 0xffd45e, AMBER = 0xd8922c
const TEAL = 0x2a8d82, LEAF = 0x3f9878
const MARBLE = 0xf2e6cf, ROSY = 0xe6c8b2
const WATER = 0x2fb4c7, FOAM = 0x9fe9ef
const { PI, sin, cos } = Math
const TAU = PI * 2, flat = { rx: PI / 2 }
const CX = .34, CY = 5.9, CZ = -.2

/**
 * Rose Circle's centrepiece: a lopsided golden rose doing a curtsy over a
 * teal-and-marble fountain. The lower basin is open and wadeable; all
 * water surfaces and spout tips are fixed here for the parent to animate.
 */
export function rosette(b: Batch): Shape[] {
  const shapes: Shape[] = [
    { kind: 'post', r: 4.48, h: .18, at: [0, .09, 0] }, // footing
    { kind: 'post', r: 3.82, h: .26, at: [0, .13, 0] }, // basin floor, wadeable
    { kind: 'post', r: 1.62, h: .36, at: [0, .42, 0] }, // pedestal foot
    { kind: 'post', r: 1.02, h: 1.92, at: [0, 1.56, 0] }, // pedestal shaft
    { kind: 'post', r: 2.26, h: .64, at: [0, 2.78, 0] }, // water bowl
    { kind: 'post', r: .28, h: 1.96, at: [.12, 4.08, -.06] }, // stem
    { kind: 'ball', r: 1.32, at: [CX, 5.78, CZ] },
    { kind: 'ball', r: .74, at: [CX, 6.3, CZ] },
  ]

  // Marble steps, gold fillets, patinated wall and overhanging marble coping.
  b.spin([[4.48, 0], [4.48, .11], [4.37, .18], [0, .18]], 0, 0, 0, MARBLE, LOOK.plaster, 28)
  b.ring(4.36, .045, 0, .185, 0, GOLD, LOOK.metal, flat, 30)
  b.spin([[3.82, .9], [3.82, .22], [4.16, .18], [4.3, .26], [4.3, .74], [4.22, .86], [3.82, .9]], 0, 0, 0, TEAL, LOOK.metal, 28)
  b.spin([[3.8, 1.03], [3.8, .86], [4.27, .86], [4.36, .93], [4.36, .99], [4.25, 1.05], [3.8, 1.03]], 0, 0, 0, MARBLE, LOOK.plaster, 28)
  b.ring(4.31, .05, 0, .66, 0, GOLD, LOOK.metal, flat, 30)

  // Basin: floor at y .26, water top at y .52, with raised ripple rings.
  b.cyl(3.82, 3.82, .08, 0, .22, 0, ROSY, LOOK.plaster, 26)
  b.cyl(3.84, 3.84, .26, 0, .39, 0, WATER, LOOK.gloss, 28)
  for (const [r, tube, seg] of [[1.82, .04, 24], [2.62, .045, 28], [3.25, .04, 30]] as const) b.ring(r, tube, 0, .525, 0, FOAM, LOOK.gloss, flat, seg)

  // Collision wall ring: sixteen leaning slices leave the basin interior empty.
  for (let i = 0; i < 16; i++) {
    const a = i * PI / 8
    shapes.push({ kind: 'box', half: [.84, .43, .28], at: [sin(a) * 4.06, .61, cos(a) * 4.06], ry: a })
  }

  // Eight gilded wall bosses and eight bronze trumpet spouts aimed at the basin.
  // Spout tips: radius 3.40, y .80, angles 22.5° + i*45°.
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4 + PI / 8
    b.at(sin(a) * 4.29, .58, cos(a) * 4.29, a, () => b.ball(.16, 0, 0, 0, GOLD, LOOK.metal, { s: [1, 1, .42] }))
    b.at(sin(a) * 3.78, .8, cos(a) * 3.78, a, () => {
      b.cyl(.18, .1, .44, 0, 0, -.16, TEAL, LOOK.metal, 8, { rx: PI / 2 })
      b.ring(.12, .05, 0, 0, -.37, GOLD, LOOK.metal, undefined, 12)
    })
  }

  // Marble foot and turned verdigris pedestal with gilded collars.
  b.spin([[1.62, .22], [1.62, .44], [1.48, .52], [1.3, .57], [1.26, .6], [0, .6]], 0, 0, 0, MARBLE, LOOK.plaster, 18)
  b.ring(1.6, .055, 0, .43, 0, GOLD, LOOK.metal, flat, 20)
  b.spin([[1.02, .6], [1.02, .74], [.92, .82], [.86, 1.04], [.86, 1.18], [.94, 1.24], [.94, 1.46], [.86, 1.52], [.86, 1.9], [1.02, 2.08], [1.02, 2.26], [.72, 2.42], [.62, 2.5], [0, 2.5]], 0, 0, 0, TEAL, LOOK.metal, 18)
  b.ring(1.02, .055, 0, .68, 0, GOLD, LOOK.metal, flat, 20)
  b.ring(.94, .055, 0, 1.35, 0, GOLD, LOOK.metal, flat, 20)
  b.ring(.78, .065, 0, 2.4, 0, GOLD, LOOK.metal, flat, 18)

  // Broad central water bowl: teal shell, gold lip, water at y 3.11.
  b.spin([[.62, 2.46], [1.2, 2.5], [1.88, 2.68], [2.16, 2.84], [2.28, 2.98], [2.26, 3.06], [2.12, 3.08], [0, 3.08]], 0, 0, 0, TEAL, LOOK.metal, 24)
  b.cyl(2.16, 2.16, .05, 0, 3.085, 0, WATER, LOOK.gloss, 24)
  b.ring(2.2, .095, 0, 3.08, 0, GOLD, LOOK.metal, flat, 30)
  b.ring(1.25, .035, 0, 3.115, 0, FOAM, LOOK.gloss, flat, 20)
  // Six gold spill lips; tips at radius 2.38, y 3.01, angles i*60°.
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3
    b.at(sin(a) * 2.16, 3.06, cos(a) * 2.16, a, () => b.cyl(.1, .14, .46, 0, 0, 0, GOLD, LOOK.metal, 7, { rx: PI / 2 + .24 }))
  }

  // S-shaped verdigris stem, two chunky leaves with gold midribs, three thorns.
  b.pipe([[-.04, 3.02, 0], [-.26, 3.58, .12], [-.12, 4.12, .12], [.24, 4.55, -.08], [CX, 5.02, CZ], [CX, 5.3, CZ]], .21, LEAF, LOOK.metal, 12)
  b.cyl(0, .075, .34, -.34, 3.72, .02, AMBER, LOOK.metal, 7, { rz: 1 })
  b.cyl(0, .07, .3, .06, 4.26, .28, AMBER, LOOK.metal, 7, { rz: -.9 })
  b.cyl(0, .065, .26, -.4, 4.05, -.12, AMBER, LOOK.metal, 7, { rz: 1.1 })
  const leaf = (ax: number, ay: number, az: number, a: number, len: number, w: number, tilt: number) => {
    const d = len / 2
    b.at(ax + sin(a) * d * sin(tilt), ay + d * cos(tilt), az + cos(a) * d * sin(tilt), a, () => {
      b.ball(.5, 0, 0, 0, LEAF, LOOK.metal, { s: [w, len, .2], rx: tilt })
      b.ball(.5, 0, 0, 0, GOLD, LOOK.metal, { s: [.075, len * .92, .225], rx: tilt })
    })
  }
  leaf(-.18, 3.82, .12, -2.15, 1.95, 1.02, 1.12)
  leaf(.12, 4.32, .04, .85, 1.55, .84, .98)

  // Five verdigris sepals cup the rose from beneath.
  const petal = (a: number, r: number, dy: number, w: number, h: number, d: number, tilt: number, col: number = GOLD) =>
    b.at(CX + sin(a) * r, CY + dy, CZ + cos(a) * r, a, () => b.ball(.5, 0, 0, 0, col, LOOK.metal, { s: [w, h, d], rx: tilt }))
  for (let i = 0; i < 5; i++) petal(i * TAU / 5 + .3, .48, -.72, .36, 1.05, .14, 2.25, LEAF)

  // Rose: 7 floppy outer petals (one grandly floppy), 6 middle, 5 inner, 3 core.
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7 + .2, floppy = i === 2
    petal(a, floppy ? .78 : .84, floppy ? -.2 : -.12, floppy ? 1.42 : 1.24, floppy ? 2.02 : 1.86, .3, floppy ? 1.34 : i % 2 ? 1.04 : .84, i % 2 ? GOLD : AMBER)
  }
  for (let i = 0; i < 6; i++) petal(i * TAU / 6 - .15, .58, .1, 1.08, 1.62, .28, i % 2 ? .5 : .64, GOLD)
  for (let i = 0; i < 5; i++) petal(i * TAU / 5 + .35, .33, .32, .86, 1.3, .24, .18 + (i % 2 ? .1 : .04), BRIGHT)
  for (let i = 0; i < 3; i++) petal(i * TAU / 3 + .6, .16, .42, .6, 1.08, .22, .06 + i * .03, BRIGHT)
  b.ball(.27, CX, CY + .84, CZ, BRIGHT, LOOK.metal) // golden heart peeking out on top

  return shapes
}
