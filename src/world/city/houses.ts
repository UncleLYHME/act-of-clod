import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const W = 4, RISE = 1.85, ROOF_X = 4.25, ROOF_T = 0.14, ROOF_Z = 4.4
const PITCH = Math.atan2(RISE, W), SLOPE = ROOF_X / Math.cos(PITCH)
const GABLE_H = RISE - 0.08
const GLASS = 0x31536a
const SHUTTERS = 1, DORMER = 2, CRAFTSMAN = 4, FLOWERS = 8

const GABLE = (() => {
  const s = new THREE.Shape()
  s.moveTo(-W, 0); s.lineTo(0, GABLE_H); s.lineTo(W, 0); s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: 8, bevelEnabled: false }).translate(0, 0, -4)
})()

export const HOMES = [
  { wall: 0xa9bfa0, wallLook: LOOK.plaster, trim: 0xfff0d0, roof: 0x4e5b66, door: 0xb64a3a, gable: 0x8fa889, gableLook: LOOK.plaster, shutter: 0x5c7260, flower: 0xe8c547, flower2: 0xe88fb0, flags: SHUTTERS | FLOWERS },
  { wall: 0xa9573f, wallLook: LOOK.brick, trim: 0xf6ecd4, roof: 0x37444f, door: 0x244663, gable: 0x9f523d, gableLook: LOOK.brick, shutter: 0x314b42, flower: 0xf2c23a, flower2: 0xd94f45, flags: SHUTTERS | FLOWERS },
  { wall: 0xd7a64a, wallLook: LOOK.plaster, trim: 0xfff7e6, roof: 0x51695a, door: 0x20706a, gable: 0x8b623f, gableLook: LOOK.wood, shutter: 0x8f9b6a, flower: 0xe0533f, flower2: 0xf6d55c, flags: DORMER | FLOWERS },
  { wall: 0x6f93a8, wallLook: LOOK.plaster, trim: 0xf3ead8, roof: 0x5b3f4a, door: 0xe0a23b, gable: 0x86a7b8, gableLook: LOOK.plaster, shutter: 0x365365, flower: 0xfff3e0, flower2: 0xe88fb0, flags: SHUTTERS },
  { wall: 0xb96b4e, wallLook: LOOK.plaster, trim: 0xffe9c4, roof: 0x3e4a44, door: 0x4d6a3b, gable: 0x7a5a3c, gableLook: LOOK.wood, shutter: 0x6d8a6a, flower: 0xf2d06b, flower2: 0xd95b4b, flags: CRAFTSMAN | FLOWERS },
  { wall: 0xe8d5a9, wallLook: LOOK.plaster, trim: 0x3f6357, roof: 0x4a4e59, door: 0xa34d32, gable: 0x8b5e3c, gableLook: LOOK.wood, shutter: 0x3f6357, flower: 0xd95b4b, flower2: 0xffd166, flags: CRAFTSMAN | FLOWERS },
  { wall: 0x8fa6b8, wallLook: LOOK.plaster, trim: 0xfff4df, roof: 0x7a3f45, door: 0xe0734f, gable: 0x71879a, gableLook: LOOK.plaster, shutter: 0x5d7482, flower: 0xffe5a8, flower2: 0xf29bb5, flags: SHUTTERS | DORMER | FLOWERS },
  { wall: 0x7d8c5f, wallLook: LOOK.plaster, trim: 0xffefcf, roof: 0x734d3c, door: 0x1f5f63, gable: 0x6a5139, gableLook: LOOK.wood, shutter: 0x4f4034, flower: 0xf6c85c, flower2: 0xe0694f, flags: CRAFTSMAN | SHUTTERS },
] as const
type Palette = (typeof HOMES)[number]

function windowBox(b: Batch, x: number, y: number, z: number, ry: number, w: number, h: number, p: Palette, full: boolean, shutters: boolean): void {
  b.at(x, y, z, ry, () => {
    if (!full) { b.box(w, h, 0.07, 0, 0, 0.025, GLASS, LOOK.gloss, 0); return }
    b.box(w + 0.22, h + 0.22, 0.10, 0, 0, 0.03, p.trim, LOOK.paint, 0)
    b.box(w, h, 0.04, 0, 0, 0.075, GLASS, LOOK.gloss, 0)
    b.box(0.045, h, 0.026, 0, 0, 0.102, p.trim, LOOK.paint, 0)
    b.box(w, 0.045, 0.020, 0, 0, 0.100, p.trim, LOOK.paint, 0)
    b.box(w + 0.34, 0.075, 0.16, 0, -h / 2 - 0.1475, 0.095, p.trim, LOOK.paint, 0)
    if (shutters) for (const e of [-1, 1] as const) b.box(0.24, h + 0.10, 0.06, e * (w / 2 + 0.245), 0, 0.025, p.shutter, LOOK.paint, 0)
  })
}

function flowerBox(b: Batch, x: number, y: number, w: number, h: number, p: Palette, full: boolean): void {
  const cy = y - h / 2 - 0.305
  b.box(w + 0.10, 0.17, 0.30, x, cy, 4.13, 0x8a5a3a, LOOK.wood, 0)
  if (!full) return
  b.box(w * 0.84, 0.12, 0.12, x, cy + 0.14, 4.21, 0x577848, LOOK.matte, 0)
  for (const e of [-1, 1] as const) b.ball(0.075, x + e * w * 0.25, cy + 0.185, 4.27, e < 0 ? p.flower : p.flower2, LOOK.matte)
}

function pitchedRoof(b: Batch, p: Palette, eaves: number) {
  const mx = ROOF_X / 2, my = eaves + RISE - ROOF_X * Math.tan(PITCH) / 2
  const ox = mx - Math.sin(PITCH) * ROOF_T / 2, oy = my - Math.cos(PITCH) * ROOF_T / 2
  b.put(GABLE, p.gable, p.gableLook, 0, eaves, 0)
  for (const sx of [-1, 1]) b.box(SLOPE, ROOF_T, 2 * ROOF_Z, sx * ox, oy, 0, p.roof, LOOK.tiles, 0, { rz: -sx * PITCH })
  return { mx, my }
}

/** From the other bank the doors and window frames are a few pixels.
 * Keep the same roof pitch, chimney, porch and colours on the skyline. */
export function distantHouse(b: Batch, variant: number) {
  const p = HOMES[variant]!, e = variant % 2 ? 6.4 : 3.5
  b.box(8, e, 8, 0, e / 2, 0, p.wall, p.wallLook, 0)
    .box(.58, 1.9, .64, variant % 4 < 2 ? 2.35 : -2.35, e + 1.3, -2.2, 0x9d5942, LOOK.brick, 0)
    .box(3.4, .14, 1.28, 0, 2.8, 4.59, p.roof, LOOK.tiles, 0)
    .box(1.52, 2.3, .08, 0, 1.15, 4, p.door, LOOK.paint, 0)
  pitchedRoof(b, p, e)
  for (let y = 1.55; y < e; y += 3) {
    const upper = y > 3, h = upper ? 1.25 : 1.15
    windowBox(b, 0, y, -4, Math.PI, 1.4, h, p, false, false)
    for (const side of [-1, 1]) {
      windowBox(b, side * (upper ? 2.45 : 2.55), y, 4, 0, upper ? 1 : 1.26, upper ? h : 1.3, p, false, false)
      windowBox(b, side * 4, y, -.65, side * Math.PI / 2, 1.15, h, p, false, false)
    }
  }
}

/** Detached east-city home, 8 x 8 m, facing +z; even variants are single-storey. */
export function house(b: Batch, variant: number, draft: boolean): void {
  const v = ((Math.floor(variant) % 8) + 8) % 8, p = HOMES[v]!, odd = (v & 1) === 1
  const E = odd ? 6.4 : 3.5, R = E + RISE, full = !draft, flags = p.flags
  const shutters = full && (flags & SHUTTERS) !== 0

  // Walls, filled gable and pitched roof (ridge along z).
  const { mx, my } = pitchedRoof(b, p, E)
  b.box(0.24, 0.12, 2 * ROOF_Z, 0, R - 0.06, 0, p.roof, LOOK.tiles, 0)

  if (full) {
    for (const sz of [-1, 1] as const) for (const sx of [-1, 1] as const)
      b.box(SLOPE * 0.97, 0.16, 0.08, sx * (mx - Math.sin(PITCH) * 0.10), my - Math.cos(PITCH) * 0.10, sz * 4.38, p.trim, LOOK.paint, 0, { rz: -sx * PITCH })
    if (odd) {
      for (const sz of [-1, 1] as const) b.box(8.06, 0.14, 0.06, 0, 3.3, sz * 4.02, p.trim, LOOK.paint, 0)
      for (const sx of [-1, 1] as const) b.box(0.06, 0.14, 7.98, sx * 4.02, 3.3, 0, p.trim, LOOK.paint, 0)
    }
    if (flags & CRAFTSMAN) {
      for (const sx of [-1, 1] as const) for (const sz of [-1, 1] as const)
        b.box(0.14, E, 0.14, sx * 3.99, E / 2, sz * 3.99, p.trim, LOOK.paint, 0)
      b.box(2.9, 0.12, 0.06, 0, E + 0.15, 4.02, p.trim, LOOK.paint, 0)
      for (const [gx, gh] of [[-1.05, 0.84], [0, 1.15], [1.05, 0.84]] as const)
        b.box(0.10, gh, 0.07, gx, E + 0.21 + gh / 2, 4.03, p.trim, LOOK.paint, 0)
    }
  }

  // Chimney, centred door and front porch.
  const cx = ((v % 4) < 2 ? 1 : -1) * 2.35, cz = -2.2
  b.box(0.58, 1.9, 0.64, cx, E + 1.30, cz, 0x9d5942, LOOK.brick, 0)
  b.box(0.72, 0.10, 0.78, cx, E + 2.28, cz, p.trim, LOOK.paint, 0)
  if (full) for (const e of [-1, 1] as const) b.cyl(0.11, 0.14, 0.34, cx + e * 0.15, E + 2.49, cz, 0xb96848, LOOK.matte, 8)
  // The door and front windows are separate moving pieces.
  for (const e of [-1, 1]) b.box(.13, 2.41, .10, e * .817, 1.205, 4.03, p.trim, LOOK.paint, 0)
  b.box(1.76, .14, .10, 0, 2.37, 4.03, p.trim, LOOK.paint, 0)
  if (full) b.box(.42, .09, .07, 0, 2.57, 4.09, 0xffd394, LOOK.lamp, 0)
  b.box(3.4, 0.14, 1.28, 0, 2.8, 4.59, p.roof, LOOK.tiles, 0)
  if (full) {
    b.box(3.46, 0.16, 0.08, 0, 2.8, 5.21, p.trim, LOOK.paint, 0)
    if (flags & CRAFTSMAN) {
      b.box(2.8, 0.16, 0.20, 0, 2.65, 4.98, p.trim, LOOK.paint, 0)
      for (const e of [-1, 1] as const) {
        const x = e * 1.3
        b.box(0.36, 0.78, 0.36, x, 0.39, 4.98, p.trim, LOOK.paint, 0)
        b.box(0.21, 1.83, 0.21, x, 1.695, 4.98, p.trim, LOOK.paint, 0)
        b.box(0.32, 0.12, 0.32, x, 2.67, 4.98, p.trim, LOOK.paint, 0)
        b.box(0.62, 0.10, 0.12, e * 1.0, 2.35, 4.98, p.trim, LOOK.paint, 0, { rz: -e * 0.93 })
      }
    } else {
      for (const e of [-1, 1] as const) {
        const x = e * 1.28
        b.box(0.34, 0.27, 0.34, x, 0.135, 4.98, p.trim, LOOK.paint, 0)
        b.box(0.21, 2.46, 0.21, x, 1.5, 4.98, p.trim, LOOK.paint, 0)
      }
    }
  } else {
    for (const e of [-1, 1] as const) b.box(0.24, 2.73, 0.24, e * 1.28, 1.365, 4.98, p.trim, LOOK.paint, 0)
  }

  // Side dormer on two bungalow variants.
  if (full && (flags & DORMER)) {
    b.box(0.9, 1.05, 1.18, 2.97, E + 0.675, 0.7, p.wall, p.wallLook, 0)
    b.put(GABLE, p.roof, LOOK.tiles, 2.97, E + 1.17, 0.7, { ry: Math.PI / 2, s: [1.46 / 8, 0.40 / GABLE_H, 1.26 / 8] })
    b.at(3.42, E + 0.78, 0.7, Math.PI / 2, () => {
      b.box(0.76, 0.76, 0.08, 0, 0, 0.02, p.trim, LOOK.paint, 0)
      b.box(0.56, 0.56, 0.04, 0, 0, 0.065, GLASS, LOOK.gloss, 0)
      b.box(0.90, 0.065, 0.15, 0, -0.405, 0.06, p.trim, LOOK.paint, 0)
    })
  }

  // Windows on every side, flower boxes under the two front ground-floor windows.
  for (const [floor, y] of (odd ? [1.55, 4.55] : [1.55]).entries()) {
    const h = floor ? 1.25 : 1.15, fw = floor ? 1.0 : 1.05
    for (const sx of [-1, 1] as const) {
      const x = sx * (floor ? 2.45 : 2.55)
      if (floor) windowBox(b, x, y, 4, 0, fw, h, p, full, shutters)
      else {
        for (const side of [-1, 1]) {
          b.box(1.52, .1, .18, x, 1.55 + side * .7, 4.03, p.trim, LOOK.wood, 0)
          if (full) b.box(.11, 1.43, .13, x + .68 * side, 1.55, 4.03, p.trim, LOOK.wood, 0)
          if (shutters) b.box(.26, 1.46, .08, x + .91 * side, 1.55, 4.02, p.shutter, LOOK.paint, 0)
        }
      }
      if (!floor && (flags & FLOWERS) && (full || !odd)) flowerBox(b, x, y, fw, h, p, full)
    }
    windowBox(b, 0, y, -4, Math.PI, 1.4, h, p, full, false)
    for (const sx of [-1, 1] as const) windowBox(b, sx * 4, y, -0.65, sx * Math.PI / 2, 1.15, h, p, full, false)
  }
}
