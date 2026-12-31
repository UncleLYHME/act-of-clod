import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const IRON = 0x2f4a55, IRON_L = 0x3d5f6a, GLOW = 0xffdf9c, TERRA = 0xc86640
const LEAF = 0x478751, LEAF_L = 0x659643, LEAF_D = 0x315838
const RED = 0xe13449, PINK = 0xff8393, CREAM = 0xffe6ad, YELLOW = 0xfdd85e
const BLACK = 0x262c2c, RIM = 0x708286
const BLUE = 0x2f7fb8, BLUE_L = 0x3b8fc2, WHITE = 0xf2f4ee

/** Foot y=-2.40, shaft top y=2.08, glow y=2.50, top y=3.12, radius <= .38. */
export function lampStandard(b: Batch, draft: boolean, style: number): void {
  if (style === 1) {
    if (draft) {
      b.box(.40, .22, .40, 0, -2.29, 0, IRON, LOOK.paint, 0)
      b.box(.14, 4.26, .14, 0, -.05, 0, IRON, LOOK.metal, 0)
      b.box(.26, .10, .26, 0, 2.13, 0, TERRA, LOOK.metal, 0)
      b.box(.32, .22, .32, 0, 2.29, 0, IRON, LOOK.paint, 0)
      b.box(.36, .20, .36, 0, 2.50, 0, GLOW, LOOK.lamp, 0)
      b.box(.38, .12, .38, 0, 2.66, 0, IRON, LOOK.paint, 0)
      b.box(.14, .40, .14, 0, 2.92, 0, IRON, LOOK.metal, 0)
    } else {
      b.spin([[.18, -2.40], [.17, -2.34], [.15, -2.18], [.12, -2.10]], 0, 0, 0, IRON, LOOK.metal, 8)
      b.spin([[.12, -2.10], [.095, -1.90], [.065, 1.78], [.06, 2.08]], 0, 0, 0, IRON, LOOK.metal, 8)
      b.cyl(.10, .09, .10, 0, 2.13, 0, TERRA, LOOK.metal, 8)
      b.box(.32, .22, .32, 0, 2.29, 0, IRON, LOOK.paint, 0)
      b.box(.36, .20, .36, 0, 2.50, 0, GLOW, LOOK.lamp, 0)
      b.box(.40, .12, .40, 0, 2.66, 0, IRON, LOOK.paint, 0)
      b.cyl(.06, .10, .40, 0, 2.92, 0, IRON, LOOK.metal, 8)
      b.cyl(.21, .21, .05, 0, 2.61, 0, IRON, LOOK.metal, 8)
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2
        b.box(.055, .16, .018, Math.sin(a) * .166, 2.29, Math.cos(a) * .166, IRON_L, LOOK.metal, 0, { ry: a })
      }
    }
    return
  }
  if (style === 2) {
    if (draft) {
      b.spin([[.34, -2.40], [.17, -2.10], [.12, -1.80], [.09, 2.08]], 0, 0, 0, BLACK, LOOK.paint, 4)
      b.cyl(.145, .145, .26, 0, -1.45, 0, YELLOW, LOOK.paint, 4)
      b.cyl(.128, .128, .26, 0, -.40, 0, YELLOW, LOOK.paint, 4)
      b.cyl(.12, .09, .20, 0, 2.18, 0, BLACK, LOOK.paint, 4)
      b.cyl(.14, .20, .44, 0, 2.50, 0, GLOW, LOOK.lamp, 4)
      b.cyl(0, .32, .40, 0, 2.92, 0, BLACK, LOOK.paint, 4)
    } else {
      b.spin([[.34, -2.40], [.35, -2.30], [.28, -2.12], [.20, -1.98], [.17, -1.86]], 0, 0, 0, BLACK, LOOK.paint, 8)
      b.cyl(.355, .355, .10, 0, -2.30, 0, YELLOW, LOOK.paint, 8)
      b.cyl(.105, .16, 3.94, 0, .11, 0, BLACK, LOOK.paint, 8)
      for (let i = 0; i < 3; i++) {
        const y = -1.48 + i * .96, r = .17 - i * .018
        b.cyl(r, r, .26, 0, y, 0, YELLOW, LOOK.paint, 8)
      }
      b.cyl(.22, .16, .18, 0, 1.99, 0, YELLOW, LOOK.paint, 8)
      b.cyl(.11, .12, .20, 0, 2.18, 0, BLACK, LOOK.metal, 8)
      b.cyl(.15, .20, .44, 0, 2.50, 0, GLOW, LOOK.lamp, 8)
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2
        b.box(.035, .52, .035, Math.sin(a) * .225, 2.50, Math.cos(a) * .225, BLACK, LOOK.metal, 0, { ry: a })
      }
      b.cyl(.235, .235, .05, 0, 2.30, 0, BLACK, LOOK.metal, 8)
      b.cyl(.235, .235, .05, 0, 2.70, 0, BLACK, LOOK.metal, 8)
      b.spin([[.36, 2.72], [.34, 2.78], [.26, 2.90], [.12, 3.04], [.06, 3.10], [0, 3.12]], 0, 0, 0, BLACK, LOOK.paint, 8)
    }
    return
  }
  if (draft) {
    b.spin([[.31, -2.40], [.10, -2.02], [.08, 1.72], [.14, 2.08]], 0, 0, 0, IRON, LOOK.paint, 4)
    b.cyl(.13, .14, .20, 0, 2.18, 0, IRON, LOOK.paint, 4)
    b.cyl(.13, .24, .44, 0, 2.50, 0, GLOW, LOOK.lamp, 4)
    b.cyl(0, .30, .40, 0, 2.92, 0, IRON, LOOK.paint, 4)
    b.box(.54, .14, .22, 0, 1.92, 0, TERRA, LOOK.matte, 0)
    b.box(.44, .10, .30, 0, 1.99, 0, LEAF, LOOK.matte, 0)
    b.box(.30, .08, .34, 0, 2.04, 0, RED, LOOK.matte, 0)
  } else {
    b.spin([[.30, -2.40], [.32, -2.28], [.24, -2.06], [.15, -1.80], [.10, -1.58], [.082, 1.68], [.105, 1.82], [.14, 1.96], [.14, 2.08]], 0, 0, 0, IRON, LOOK.paint, 8)
    b.spin([[.14, 2.08], [.24, 2.20], [.27, 2.50], [.24, 2.72], [.10, 2.80]], 0, 0, 0, GLOW, LOOK.lamp, 8)
    b.spin([[.34, 2.74], [.31, 2.82], [.18, 3.00], [.08, 3.08], [0, 3.12]], 0, 0, 0, IRON, LOOK.paint, 8)
    b.spin([[.14, 1.86], [.28, 1.94], [.31, 2.04], [.25, 2.08]], 0, 0, 0, TERRA, LOOK.matte, 8)
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2
      b.box(.032, .52, .032, Math.sin(a) * .29, 2.44, Math.cos(a) * .29, IRON, LOOK.metal, 0, { ry: a })
    }
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      b.gem(.06, 0, Math.sin(a) * .275, 2.05 + (i % 2) * .015, Math.cos(a) * .275, i % 2 ? LEAF : LEAF_L, LOOK.matte, { s: [1.15, .7, 1], ry: a })
    }
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + .3
      b.gem(.055, 0, Math.sin(a) * .305, 2.12, Math.cos(a) * .305, i % 3 === 0 ? RED : i % 3 === 1 ? PINK : CREAM, LOOK.matte, { s: [1, .8, 1] })
      b.gem(.022, 0, Math.sin(a) * .305, 2.165, Math.cos(a) * .305, YELLOW, LOOK.matte)
    }
  }
}

/** Base y=0, top y<=1.04, radius <= .39. */
export function wasteBin(b: Batch, draft: boolean, style: number): void {
  if (style === 1) {
    if (draft) {
      b.box(.52, .86, .52, 0, .43, 0, BLUE, LOOK.paint, 0)
      b.box(.54, .12, .54, 0, .92, 0, BLUE_L, LOOK.paint, 0)
      b.box(.30, .02, .13, 0, .99, 0, BLACK, LOOK.matte, 0)
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2
        b.box(.18, .13, .014, Math.sin(a) * .265, .52, Math.cos(a) * .265, WHITE, LOOK.paint, 0, { ry: a })
      }
    } else {
      b.box(.54, .06, .54, 0, .03, 0, IRON, LOOK.paint, 0)
      b.box(.52, .84, .52, 0, .48, 0, BLUE, LOOK.paint, 0)
      b.box(.54, .12, .54, 0, .96, 0, BLUE_L, LOOK.paint, 0)
      b.box(.30, .02, .13, 0, 1.03, 0, BLACK, LOOK.matte, 0)
      for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * Math.PI / 2, () => {
        b.box(.18, .028, .014, 0, .66, .265, WHITE, LOOK.paint, 0)
        b.box(.15, .028, .014, -.035, .57, .265, WHITE, LOOK.paint, 0, { rz: Math.PI / 3 })
        b.box(.15, .028, .014, .035, .51, .265, WHITE, LOOK.paint, 0, { rz: -Math.PI / 3 })
      })
    }
    return
  }
  if (draft) {
    b.cyl(.33, .31, .88, 0, .44, 0, LEAF, LOOK.paint, 6)
    b.cyl(.38, .36, .16, 0, .96, 0, RIM, LOOK.metal, 6)
    b.cyl(.335, .335, .10, 0, .46, 0, 0x397341, LOOK.paint, 4)
    b.cyl(.30, .30, .02, 0, 1.03, 0, LEAF_D, LOOK.matte, 4)
  } else {
    b.cyl(.325, .305, .88, 0, .44, 0, LEAF_D, LOOK.matte, 12)
    b.cyl(.35, .34, .08, 0, .04, 0, RIM, LOOK.metal, 12)
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9
      b.box(.195, .80, .055, Math.sin(a) * .325, .48, Math.cos(a) * .325, i % 2 ? LEAF : 0x397341, LOOK.paint, 0, { ry: a })
    }
    b.spin([[.34, .88], [.38, .90], [.38, 1.00], [.34, 1.04]], 0, 0, 0, RIM, LOOK.metal, 12)
    b.cyl(.335, .335, .02, 0, 1.03, 0, LEAF_D, LOOK.matte, 12)
  }
}
