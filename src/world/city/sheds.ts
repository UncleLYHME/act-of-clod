import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const HAZARD = 0xf2c13a, TAR = 0x252c30, GLASS = 0xa5d7da, WARM = 0xffdf9f
export const SHEDS: readonly (readonly [number, number, number, number, number, number, number, number])[] = [
  [0xb8553e, 0x594747, 0xf1d7a6, 0x2d7976, 0x1f5a67, 0xf2b544, 0x23424b, 0x283b43], // red brick, teal sawtooth
  [0xd59b4e, 0x66534a, 0xf5e7c6, 0x38618d, 0x2d6ea6, 0xe7753c, 0x2b4968, 0x2e465c], // ochre, blue gable
  [0x874a5c, 0x463c48, 0xe9d8d0, 0xc06338, 0x28606f, 0xf2c14e, 0x342c3d, 0x2c3540], // plum, copper vault
  [0xd9b67d, 0x6b5b50, 0xf7eacb, 0xa84335, 0x2f7262, 0xf0a53a, 0x315147, 0x37474d], // cream brick, stepped roof
  [0x4a7f83, 0x2a4149, 0xf3d7a3, 0xb94e39, 0x2b6080, 0xf2b94b, 0x1f3d47, 0x203840], // teal brick, monitor & tanks
  [0xa65d43, 0x564a4c, 0xf5dfb5, 0x666c88, 0xb23f36, 0xf2c14e, 0x4a2c2d, 0x303840], // brick, twin gable
]

export const canopyWidth = (v: number) => v === 1 ? 5.3 : v === 3 ? 5.6 : 0

/** Six brick-and-steel waterfront workshops. Front is +z; footprint is 14 x 12 m. */
export function shed(b: Batch, variant: number, draft: boolean): void {
  const v = ((Math.trunc(variant) % 6) + 6) % 6
  const [wall, dark, trim, roof, door, accent, board, ink] = SHEDS[v]!
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, l: Look = LOOK.paint, t?: Turn) => b.box(w, h, d, x, y, z, c, l, 0, t)
  const tube = (r: number, h: number, x: number, y: number, z: number, c: number, l: Look = LOOK.metal, seg = 10, t?: Turn) => b.cyl(r, r, h, x, y, z, c, l, seg, t)
  const hazard = (y: number): void => {
    const n = draft ? 3 : 6, w = 4.38
    for (let i = 0; i < n; i++) box(w / n, .26, .05, -w / 2 + (i + .5) * w / n, y, 6.145, i % 2 ? TAR : HAZARD, LOOK.paint)
  }
  const sign = (): void => {
    box(4.25, .72, .14, 0, 4.70, 6.09, board, LOOK.matte); box(.34, .34, .06, 0, 4.70, 6.195, accent, LOOK.paint, { rz: Math.PI / 4 })
    if (draft) return
    for (const e of [-1, 1]) {
      box(4.45, .07, .10, 0, 4.70 + e * .39, 6.125, trim, LOOK.paint)
      box(1.15, .10, .05, e * 1.35, 4.70, 6.195, accent, LOOK.paint)
    }
  }
  const windows = (): void => {
    for (const e of [-1, 1]) if (draft) box(1.35, 1.75, .06, e * 5.15, 4.15, 6.04, WARM, LOOK.glow)
    else {
      box(1.48, 1.90, .12, e * 5.15, 4.15, 6.04, ink, LOOK.metal); box(1.28, 1.70, .05, e * 5.15, 4.15, 6.115, WARM, LOOK.glow)
      box(.07, 1.72, .05, e * 5.15, 4.15, 6.145, ink, LOOK.metal); box(1.28, .07, .05, e * 5.15, 4.15, 6.145, ink, LOOK.metal)
    }
  }
  const w = canopyWidth(v)
  if (w) {
    box(w, .16, 1.28, 0, 4.10, 6.60, roof, LOOK.metal)
    if (!draft) for (const e of [-1, 1]) box(.075, .075, 1.50, e * (w / 2 - .26), 4.56, 6.54, ink, LOOK.metal, { rx: Math.PI / 4 })
  }
  const drain = (x: number): void => {
    tube(.065, 5.5, x, 3.0, 6.10, ink, LOOK.metal, 8); box(.19, .24, .26, x, .28, 6.12, ink, LOOK.metal)
  }
  const chimney = (x: number, z: number, top: number, h: number): void => {
    box(.82, h, .82, x, top - h / 2, z, dark, LOOK.brick)
    if (!draft) { box(1.02, .20, 1.02, x, top - .08, z, trim, LOOK.matte); tube(.21, .48, x, top + .20, z, dark, LOOK.metal, 10) }
  }
  const tank = (x: number, z: number, r: number, h: number): void => {
    b.cyl(r * .88, r, h, x, 6.20 + h / 2, z, trim, LOOK.metal, 14)
    if (!draft) { b.cyl(r + .03, r + .03, .12, x, 6.20 + h + .02, z, ink, LOOK.metal, 14); b.cyl(.16, .18, .20, x, 6.20 + h + .18, z, ink, LOOK.metal, 10) }
  }

  // Brick and stone base, flat-topped at the 6 m eaves.
  box(14.12, .5, .14, 0, .25, -6, dark, LOOK.matte)
  for (const e of [-1, 1]) {
    box(.14, .5, 12, e * 7, .25, 0, dark, LOOK.matte)
    box(4.72, .5, .14, e * 4.68, .25, 6, dark, LOOK.matte)
  }
  box(14.16, .26, 12.16, 0, 5.82, 0, trim, LOOK.paint)
  if (!draft) for (const e of [-1, 1]) { box(.34, 5.38, .12, e * 6.58, 3.0, 6.035, trim, LOOK.paint); drain(e * 6.95) }

  // Roofs: every solid fits under 8.6 m; only narrow stacks/chimneys rise above it.
  if (v === 0) {
    const teeth = 4, step = 12 / teeth, rise = 2.2, len = Math.hypot(step, rise), ang = Math.atan2(rise, step)
    for (let i = 0; i < teeth; i++) {
      const z1 = -6 + (i + 1) * step
      box(14.14, .16, len + .10, 0, 6.08 + rise / 2, z1 - step / 2, roof, LOOK.metal, { rx: -ang })
      box(13.76, rise - .12, .08, 0, 6.10 + (rise - .12) / 2, z1 + .02, GLASS, LOOK.glow)
    }
    for (const e of [-1, 1]) box(.16, 2.28, 12.02, e * 6.98, 7.14, 0, trim, LOOK.paint)
    if (!draft) {
      for (let i = 0; i < 7; i++) box(.07, rise - .12, .08, -5.7 + i * 1.9, 7.14, 6.07, ink, LOOK.metal)
      box(13.7, .07, .08, 0, 7.14, 6.07, ink, LOOK.metal)
    }
    chimney(-5.0, -2.2, 10.15, 4.35)
  } else if (v === 1) {
    const rise = 2.32, len = Math.hypot(7, rise) + .16, ang = Math.atan2(rise, 7)
    b.cyl(1, 1, 1, 0, 6 + rise / 3, 0, trim, LOOK.plaster, 3, { rx: -Math.PI / 2, s: [14 / 1.732, 12, rise / 1.5] })
    box(len, .16, 12.30, -3.5, 7.23, 0, roof, LOOK.metal, { rz: ang })
    box(len, .16, 12.30, 3.5, 7.23, 0, roof, LOOK.metal, { rz: -ang })
    box(.34, .18, 12.32, 0, 8.42, 0, trim, LOOK.metal)
    if (draft) tube(.52, .10, 0, 7.12, 6.045, WARM, LOOK.glow, 14, { rx: Math.PI / 2 })
    else { tube(.64, .10, 0, 7.12, 6.045, ink, LOOK.metal, 16, { rx: Math.PI / 2 }); tube(.46, .05, 0, 7.12, 6.105, WARM, LOOK.glow, 16, { rx: Math.PI / 2 }) }
  } else if (v === 2) {
    b.spin([[7.06, 6], [7.0, 6.42], [6.5, 7.15], [5.2, 7.78], [3.1, 8.16], [0, 8.25]],
      0, 0, 0, roof, LOOK.metal, 24, { s: [1, 1, 6.15 / 7.06] })
    box(4.2, .14, 1.04, 0, 8.28, 0, ink, LOOK.metal)
    box(3.8, .18, .86, 0, 8.44, 0, GLASS, LOOK.glow)
    if (!draft) box(4.3, .07, 1.14, 0, 8.565, 0, trim, LOOK.metal)
    chimney(5.35, -3.0, 10.15, 4.3)
  } else if (v === 3) {
    const steps: readonly (readonly [number, number, number, number])[] = draft
      ? [[14.1, 12.1, 6.0, .55], [11.6, 9.6, 6.55, .70], [8.8, 7.0, 7.25, 1.35]]
      : [[14.1, 12.1, 6.0, .55], [11.6, 9.6, 6.55, .70], [8.8, 7.0, 7.25, .65], [5.6, 4.5, 7.9, .55], [2.4, 2.2, 8.45, .15]]
    for (const [w, d, y, h] of steps) box(w, h, d, 0, y + h / 2, 0, h < .2 ? trim : roof, LOOK.metal)
    if (draft) box(7.9, .32, .08, 0, 6.90, 4.82, GLASS, LOOK.glow)
    else {
      box(8.2, .52, .10, 0, 6.90, 4.83, ink, LOOK.metal); box(7.9, .32, .06, 0, 6.90, 4.89, GLASS, LOOK.glow)
      for (let i = 0; i < 5; i++) box(.07, .34, .06, -3.16 + i * 1.58, 6.90, 4.92, ink, LOOK.metal)
    }
  } else if (v === 4) {
    box(14.12, .22, 12.12, 0, 6.11, 0, roof, LOOK.metal)
    box(10.8, 1.35, 4.4, 0, 6.86, -1.1, wall, LOOK.brick)
    box(11.5, .18, 5.0, 0, 7.60, -1.1, roof, LOOK.metal)
    if (!draft) box(10.0, .10, 3.4, 0, 7.735, -1.1, trim, LOOK.metal)
    if (draft) box(9.7, .68, .08, 0, 6.92, 1.13, GLASS, LOOK.glow)
    else {
      box(10.0, .94, .10, 0, 6.92, 1.12, ink, LOOK.metal); box(9.7, .68, .06, 0, 6.92, 1.19, GLASS, LOOK.glow)
      for (let i = 0; i < 5; i++) box(.08, .70, .06, -3.8 + i * 1.9, 6.92, 1.23, ink, LOOK.metal)
      box(9.74, .06, .06, 0, 6.92, 1.23, ink, LOOK.metal)
      for (const e of [-1, 1]) box(.08, .62, 2.6, e * 5.42, 6.92, -1.1, GLASS, LOOK.glow)
    }
    tank(4.55, 3.45, .82, 2.0); tank(-4.85, 3.05, .62, 1.55)
  } else {
    const rise = 2.28
    for (const e of [-1, 1]) {
      b.cyl(1, 1, 1, e * 3.5, 6 + rise / 3, 0, trim, LOOK.plaster, 3, { rx: -Math.PI / 2, s: [7 / 1.732, 12, rise / 1.5] })
      const len = Math.hypot(3.5, rise) + .12, ang = Math.atan2(rise, 3.5)
      box(len, .16, 12.30, e * 3.5 - 1.75, 6 + rise / 2 + .09, 0, roof, LOOK.metal, { rz: ang })
      box(len, .16, 12.30, e * 3.5 + 1.75, 6 + rise / 2 + .09, 0, roof, LOOK.metal, { rz: -ang })
      if (draft) box(.64, 1.06, .08, e * 3.5, 7.04, 6.045, WARM, LOOK.glow)
      else {
        box(.30, .16, 12.32, e * 3.5, 8.36, 0, trim, LOOK.metal)
        box(.84, 1.30, .10, e * 3.5, 7.04, 6.03, ink, LOOK.metal); box(.60, 1.02, .05, e * 3.5, 7.04, 6.10, WARM, LOOK.glow)
      }
    }
    box(.36, .16, 12.32, 0, 6.12, 0, ink, LOOK.metal)
  }

  // Industrial loading doors with warning bands, backboard sign and high windows.
  const dw = 4.5, dh = 3.72
  box(dw + .72, .26, .22, 0, 3.82, 6.08, ink, LOOK.metal)
  if (!draft) for (const e of [-1, 1]) box(.30, dh, .22, e * (dw / 2 + .13), dh / 2, 6.08, ink, LOOK.metal)
  // Rolled up far enough to admit a van. The warehouse stays open
  // at distance, so a car in the bay is visible from the street.
  box(dw, .54, .2, 0, 3.44, 6.05, door, LOOK.paint)
  if (!draft) for (let i = 0; i < 3; i++) box(dw, .04, .04, 0, 3.33 + i * .135, 6.17, ink, LOOK.metal)
  hazard(3.19)
  sign()
  windows()
}
