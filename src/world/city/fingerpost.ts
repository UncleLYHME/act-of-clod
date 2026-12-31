import { ExtrudeGeometry, Shape } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const IRON = 0x272a2e
const BRASS = 0xc19649
const BRASS_D = 0x9a7534
const GOLD = 0xdcae50
const STONE = 0xeee4d1
const STONE_L = 0xf7efdf
const STONE_D = 0xd9cdb5
const GREEN = 0x1c4734
const LAMP = 0xffdf9f
const Q = Math.PI / 2

const ANGLES = [Math.PI, 0, 0, Math.PI] as const
const BOARD_Y = [2.45, 2.845, 3.24, 3.635] as const
const I4 = [0, 1, 2, 3] as const
const PEDESTAL: readonly (readonly [number, number])[] = [
  [0, 0],
  [.45, 0],
  [.49, .025],
  [.49, .085],
  [.475, .115],
  [.44, .13],
  [.43, .15],
  [.43, .215],
  [.405, .24],
  [.375, .255],
  [.365, .28],
  [.365, .34],
  [.34, .375],
  [.30, .40],
  [.30, .44],
]

const CAPITAL: readonly (readonly [number, number])[] = [
  [.275, 3.54],
  [.305, 3.61],
  [.34, 3.68],
  [.36, 3.73],
]

const CAP_ROOF: readonly (readonly [number, number])[] = [
  [.18, 4.43],
  [.155, 4.47],
  [.075, 4.545],
  [.03, 4.59],
  [0, 4.595],
]

const FOOT: readonly (readonly [number, number])[] = [
  [0, 0],
  [.28, 0],
  [.30, .02],
  [.30, .07],
  [.285, .095],
  [.235, .115],
  [.205, .15],
  [.18, .21],
  [.145, .27],
  [.12, .33],
  [.105, .39],
  [.085, .43],
]

const FOOT_DRAFT: readonly (readonly [number, number])[] = [
  [0, 0],
  [.295, 0],
  [.22, .14],
  [.10, .42],
]

function arrow(half: number, left: number, right: number, tip: number, h: number) {
  const p = new Shape()
  p.moveTo(left, -h)
  p.lineTo(right, -h)
  p.lineTo(tip, 0)
  p.lineTo(right, h)
  p.lineTo(left, h)
  p.closePath()
  return new ExtrudeGeometry(p, { depth: half * 2, bevelEnabled: false }).translate(0, 0, -half)
}

const ARROW_BRASS = arrow(.056, .105, 1.60, 1.90, .1825)
const ARROW_GREEN = arrow(.06, .19, 1.585, 1.85, .145)

export function pillar(b: Batch, draft: boolean): void {
  if (draft) {
    b.cyl(.49, .49, .14, 0, .07, 0, STONE, LOOK.matte, 6)
    b.cyl(.40, .44, .14, 0, .21, 0, STONE, LOOK.matte, 6)
    b.cyl(.245, .245, 3.28, 0, 1.92, 0, STONE_D, LOOK.matte, 6)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      b.box(.055, 3.12, .045, Math.cos(a) * .245, 1.96, Math.sin(a) * .245, STONE_L, LOOK.matte, 0, { ry: -a })
    }
    b.cyl(.36, .275, .16, 0, 3.64, 0, STONE, LOOK.matte, 6)
    b.cyl(.38, .38, .09, 0, 3.765, 0, STONE_D, LOOK.matte, 6)
    b.cyl(.08, .11, .38, 0, 4.00, 0, BRASS, LOOK.metal, 6)
    b.gem(.13, 0, 0, 4.32, 0, LAMP, LOOK.lamp)
    b.cyl(.025, .18, .12, 0, 4.50, 0, BRASS, LOOK.metal, 6)
    return
  }

  b.spin(PEDESTAL, 0, 0, 0, STONE, LOOK.matte, 18)
  b.cyl(.315, .33, .09, 0, .485, 0, STONE_D, LOOK.matte, 18)
  b.ring(.295, .022, 0, .535, 0, BRASS, LOOK.metal, { rx: Q }, 16)
  b.cyl(.245, .245, 3.0, 0, 2.04, 0, STONE_D, LOOK.matte, 18)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    b.cyl(.03, .03, 2.9, Math.cos(a) * .245, 2.0, Math.sin(a) * .245, i % 2 ? STONE : STONE_L, LOOK.matte, 8)
  }
  b.ring(.28, .022, 0, 3.52, 0, BRASS, LOOK.metal, { rx: Q }, 16)
  b.spin(CAPITAL, 0, 0, 0, STONE, LOOK.matte, 18)
  b.cyl(.38, .37, .085, 0, 3.7725, 0, STONE, LOOK.matte, 18)
  b.cyl(.386, .386, .028, 0, 3.775, 0, BRASS, LOOK.metal, 18)
  b.cyl(.33, .36, .055, 0, 3.8425, 0, STONE_D, LOOK.matte, 18)
  b.cyl(.085, .12, .16, 0, 3.95, 0, BRASS, LOOK.metal, 14)
  b.cyl(.15, .09, .12, 0, 4.09, 0, BRASS_D, LOOK.metal, 14)
  b.gem(.155, 1, 0, 4.32, 0, LAMP, LOOK.lamp)
  b.ring(.155, .014, 0, 4.32, 0, BRASS, LOOK.metal, { rx: Q }, 16)
  b.box(.016, .24, .016, .152, 4.32, 0, BRASS, LOOK.metal, 0)
  b.box(.016, .24, .016, -.152, 4.32, 0, BRASS, LOOK.metal, 0)
  b.box(.016, .24, .016, 0, 4.32, .152, BRASS, LOOK.metal, 0)
  b.box(.016, .24, .016, 0, 4.32, -.152, BRASS, LOOK.metal, 0)
  b.spin(CAP_ROOF, 0, 0, 0, IRON, LOOK.metal, 18)
  b.gem(.04, 0, 0, 4.62, 0, GOLD, LOOK.metal)
}

export function fingerpost(b: Batch, draft: boolean): void {
  if (draft) {
    b.spin(FOOT_DRAFT, 0, 0, 0, IRON, LOOK.metal, 8)
    b.cyl(.08, .09, 3.78, 0, 2.31, 0, IRON, LOOK.metal, 6)
    b.cyl(.05, .09, .12, 0, 4.23, 0, BRASS, LOOK.metal, 6)
    b.gem(.095, 0, 0, 4.355, 0, GOLD, LOOK.metal)
    for (const i of I4) {
      const y = BOARD_Y[i]
      const a = ANGLES[i]
      b.at(0, 0, 0, a, () => {
        b.put(ARROW_BRASS, BRASS, LOOK.metal, 0, y, 0)
        b.put(ARROW_GREEN, GREEN, LOOK.gloss, 0, y, 0)
        b.cyl(.105, .105, .06, 0, y, 0, BRASS, LOOK.metal, 4)
      })
    }
    return
  }

  b.spin(FOOT, 0, 0, 0, IRON, LOOK.metal, 16)
  b.cyl(.115, .13, .07, 0, .46, 0, BRASS, LOOK.metal, 14)
  b.cyl(.08, .09, 3.78, 0, 2.32, 0, IRON, LOOK.metal, 14)
  b.cyl(.105, .105, .04, 0, 2.17, 0, BRASS, LOOK.metal, 14)
  b.cyl(.095, .08, .14, 0, 4.18, 0, BRASS_D, LOOK.metal, 14)
  b.cyl(.105, .095, .05, 0, 4.25, 0, BRASS, LOOK.metal, 14)
  b.ball(.095, 0, 4.355, 0, GOLD, LOOK.metal)
  b.ring(.094, .009, 0, 4.355, 0, BRASS, LOOK.metal, { rx: Q }, 16)
  b.cyl(.008, .03, .07, 0, 4.455, 0, GOLD, LOOK.metal, 8)
  for (const i of I4) {
    const y = BOARD_Y[i]
    const a = ANGLES[i]
    b.at(0, 0, 0, a, () => {
      b.put(ARROW_BRASS, BRASS, LOOK.metal, 0, y, 0)
      b.put(ARROW_GREEN, GREEN, LOOK.gloss, 0, y, 0)
      b.cyl(.105, .105, .075, 0, y, 0, BRASS, LOOK.metal, 12)
      b.box(.105, .085, .085, .095, y, 0, BRASS, LOOK.metal, 0)
      b.gem(.024, 0, .10, y, .046, BRASS, LOOK.metal)
    })
  }
}
