import { BoxGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, looks, PATTERN } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Lot } from './blocks.ts'

const masonry = [0xb86848, 0xe7b773, 0xae7068, 0x95a498, 0xa46048, 0xd29572, 0xab9388, 0xc89964]
const towers = [0x9da7af, 0xb37c69, 0xd9b584, 0xa0b2bc, 0x95aca2, 0xc59482]
const trim = [0x3a4861, 0x873d2f, 0x485955, 0x38567b, 0x296a6f, 0x6c3e54]
const IVORY = 0xf7deae, BRASS = 0xe4aa56, SLATE = 0x45445a

/** A block has four different banks of windows. Use the same animated
 * blinds and room lights as the older skyline without an object per pane. */
export function windows(b: Batch, w: number, h: number, d: number, y: number, rows: number, seed: number, color: number, pitch = 2.1) {
  const box = new BoxGeometry(), uv = box.getAttribute('uv'), normal = box.getAttribute('normal')
  const finish = new Float32Array(normal.count * 4)
  for (let i = 0; i < normal.count; ++i) {
    if (normal.getY(i)) finish.set(LOOK.plaster, 4 * i)
    else {
      const columns = Math.max(1, Math.round((normal.getX(i) ? d : w) / pitch))
      const face = Math.floor(i / 4)
      finish.set([columns * uv.getX(i), rows * uv.getY(i), seed + .37 * face, PATTERN.towers], i * 4)
    }
  }
  box.setAttribute('aLook', looks(finish))
  b.put(box, color, LOOK.matte, 0, y + h / 2, 0, { s: [w, h, d] })
}

/** Street floor, then floors of flats above a shop, or distinct stepped
 * towers. Draw and collide from the same ledge heights. */
export function highrise(l: Lot, shapes: Shape[], b?: Batch, draft = false) {
  const { w, d, variant: v, floors } = l, office = l.use === 'office'
  const stone = (office ? towers : masonry)[v]!, border = office ? trim[v]! : IVORY
  const rise = office ? 3.46 : 3.08
  let a = w, c = d, bottom = 4, left = floors - 1
  const cap = office ? v % 3 === 1 ? 2 : v % 3 === 2 ? 1 : 0 : 0
  const wings = Math.min(cap, Math.floor(left / 3))
  for (let i = 0; i <= wings; i++) {
    const n = i === 0 ? left - 2 * wings : 2
    const h = n * rise, top = bottom + h
    shapes.push({ kind: 'box', half: [a / 2, h / 2, c / 2], at: [0, bottom + h / 2, 0] })
    if (b) {
      windows(b, a, h, c, bottom, n, 1.11 * v + .27 * i + .43 * floors, stone, office ? 1.74 : 2.22)
      b.box(a + .36, .33, c + .36, 0, top - .155, 0, border, LOOK.matte, 0)
      if (office && v % 2 === 0) {
        // Narrow ribs and a shadow line across the top of each setback.
        for (const side of [-1, 1]) {
          for (const x of [-1, 1]) b.box(.37, h - .26, .33, x * (a / 2 - .12), bottom + h / 2, c / 2 * side, IVORY, LOOK.plaster, 0)
        }
        if (!draft) b.box(a + .23, .12, c + .23, 0, top - .6, 0, IVORY, LOOK.matte, 0)
      } else if (!draft) {
        for (let floor = 1; floor < n; floor++) {
          b.box(a + .15, .14, c + .15, 0, bottom + rise * floor, 0, border, LOOK.plaster, 0)
        }
      }
    }
    // Keep the silhouette and a solid landing even in the distant model.
    if (!office && v % 2 === 0) for (let floor = 1; floor < n; floor++) {
      const x = (floor % 2 ? -1 : 1) * a / 4, y = bottom + rise * floor, z = c / 2
      shapes.push({ kind: 'box', half: [1.575, .085, .395], at: [x, y, z + .34] },
        { kind: 'box', half: [1.535, .38, .0425], at: [x, y + .44, z + .66] })
      b?.box(3.15, .17, .79, x, y, z + .34, IVORY, LOOK.plaster, 0)
        .box(3.07, .08, .085, x, y + .78, z + .66, SLATE, LOOK.metal, 0)
      if (b && !draft) for (let j = -3; j <= 3; j++) b.box(.05, .74, .05, x + .5 * j, y + .4, z + .66, SLATE, LOOK.metal, 0)
    }
    bottom += h
    left -= n
    if (left) { a -= 2.45; c -= 2.18 }
  }
  // The roof remains usable for a grapple landing.
  const hut = office ? 2.68 : 1.35
  shapes.push({ kind: 'box', half: [1.85, hut / 2, 1.45], at: [0, bottom + hut / 2, -1.1] })
  if (b) {
    b.box(a - .09, .1, c - .09, 0, bottom, 0, SLATE, LOOK.matte, 0)
    b.box(3.7, hut, 2.9, 0, bottom + hut / 2, -1.1, stone, LOOK.brick, 0)
      .box(3.92, .18, 3.15, 0, bottom + hut, -1.1, border, LOOK.metal, 0)
    if (office && v % 2 === 0) {
      b.cyl(.066, .22, 5.1, 0, bottom + hut + 2.53, -1, SLATE, LOOK.metal, 7)
        .cyl(.135, .135, .28, 0, bottom + hut + 5.12, -1, 0xed5241, LOOK.lamp, 7)
    } else if (office) {
      b.box(2.45, .72, 1.9, 0, bottom + hut + .36, -1.1, IVORY, LOOK.metal, 0)
    }
    if (!draft) for (let i = 0; i < 4; i++) b.box(2.4, .1, .14, 0, bottom + .35 + i * .21, .39, SLATE, LOOK.metal, 0)
  }
}

export function lobby(b: Batch, v: number, draft: boolean) {
  const stone = towers[v]!, enamel = trim[v]!
  for (const e of [-1, 1]) {
    b.box(1.27, 3.82, .19, e * 6.32, 1.91, 6.07, stone, LOOK.plaster, 0)
      .box(4.6, .56, .16, e * 3.3, .28, 6.05, enamel, LOOK.metal, 0)
      .box(.26, 2.54, .17, e * .92, 1.27, 6.12, BRASS, LOOK.metal, 0)
    if (draft) continue
    b.box(4.8, .13, .49, e * 3.3, .55, 6.13, IVORY, LOOK.plaster, 0)
    for (let i = -1; i <= 1; i++) b.box(.092, 3.82, .065, e * 6.32 + .28 * i, 1.91, 6.18, IVORY, LOOK.metal, 0)
    b.box(.07, 1.99, .13, e * 3.3, 1.54, 6, SLATE, LOOK.metal, 0)
  }
  b.box(14.42, .33, 12.5, 0, 3.91, 0, IVORY, LOOK.plaster, 0)
    .box(11.72, 1.23, .28, 0, 3.16, 6.09, enamel, LOOK.enamel, 0)
    .box(5.72, .17, 1.65, 0, 2.77, 6.71, enamel, LOOK.metal, 0)
    .box(5.8, .085, .09, 0, 2.81, 7.53, BRASS, LOOK.metal, 0)
  if (!draft) {
    for (const side of [-1, 1]) b.box(3.96, .07, .06, 3 * side, 3.37, 6.265, BRASS, LOOK.metal, 0)
    for (let i = 0; i <= v % 3; i++) b.box(.42, .42, .11, (i - v % 3 / 2) * .56, 3.37, 6.28, BRASS, LOOK.glow, 0, { rz: Math.PI / 4 })
    b.box(3.12, .08, .31, 0, 2.69, 6.88, 0xffda93, LOOK.lamp, 0)
  }
}
