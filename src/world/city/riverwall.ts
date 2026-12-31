import { CircleGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { BORDER } from '../layout.ts'

const stone = 0xd8c09c, brick = 0xb19278, edge = 0xceb38d
const teal = 0x204859, sun = 0xffde83, dusk = 0xe68357

/** An old riverside tourism mural. The side that used to be against
 * the studio wall is visible from the towpath and the water taxi. */
function poster(b: Batch) {
  b.box(16.22, 7.26, .115, 0, 5.68, 0, stone, LOOK.plaster, 0)
  const print = (w: number, h: number, x: number, y: number, z: number, shade: number) =>
    b.box(w, h, .013, x, y, z, shade, LOOK.matte, 0)
  print(15.84, 6.92, 0, 5.68, .066, teal)
  print(15.84, 3.64, 0, 5.55, .085, dusk)
  b.put(new CircleGeometry(1.54, 32), sun, LOOK.matte, 2.87, 5.46, .108)
  // The city and its reflection are two different prints. The broken
  // strips leave a glint of gold under the nearer bridge.
  const heights = [1.32, 1.73, .97, 2.27, 1.69, 3.12, 1.91, 2.28, 1.17, .96, 1.56, .73, .39, .48, .66, .87, .41, .64, .42, .73, 1.42, 2.28, 1.14, 1.55]
  for (const [i, h] of heights.entries()) {
    const x = (i - 11.5) * .66
    print(.666, h, x, 3.73 + h / 2, .134, teal)
    if (i % 3) print(.29, .17, x, 3.73 + h, .134, teal)
    if (h > 1.6) for (const e of [-1, 1]) print(.091, h * .59, x + e * .143, 3.79 + h * .61, .16, dusk)
  }
  for (let i = 0; i < 27; i++) {
    const x = 5.89 * Math.sin(i * 11)
    print(.57 + .85 * Math.abs(Math.cos(i)), .053, x, 3.56 - i % 7 * .179, .142, Math.abs(x - 2.87) < 1.8 ? sun : 0x5c9c97)
  }
  for (const x of [.61, 4.53]) {
    print(.158, 2.13, x, 4.25, .178, sun)
    for (let i = -8; i <= 8; i++) {
      const h = .759 * (1 + Math.cos(.37 * i))
      print(.058, h + .168, x + i * .223, 3.73 + .5 * h, .18, sun)
    }
  }
  print(8.6, .163, 2.61, 3.799, .201, sun)
}

/** Leave an empty box around the two pre-existing offstage traffic
 * lanes. Only the roof, sides and rear count as solid. */
export function riverWall(s: Site) {
  const start = BORDER.portal + .648, back = BORDER.end + 4.86
  const width = back - start, x = (back + start) / 2
  const b = s.scenery
  const shapes: Shape[] = []
  b.at(x, 0, -8, 0, () => {
    for (const e of [-1, 1]) {
      b.box(width, 10.49, .62, 0, 5.2, 10.09 * e, brick, LOOK.brick, 0)
      for (const u of [-3.5, 0, 3.5]) {
        b.box(.81, 10.21, .29, u, 5.11, 10.4 * e, edge, LOOK.plaster, 0)
        b.box(1.15, .44, .4, u, .248, 10.42 * e, stone, LOOK.plaster, 0)
      }
      for (const y of [1.36, 8.36, 9.88]) b.box(width, .185, .34, 0, y, 10.4 * e, edge, LOOK.plaster, 0)
      shapes.push({ kind: 'box', half: [width / 2, 5.25, .398], at: [0, 5.25, 10.16 * e] })
    }
    b.box(.55, 10.55, 20.8, width / 2 - .275, 5.239, 0, brick, LOOK.brick, 0)
      .box(width + .27, .27, 21.1, 0, 10.5, 0, edge, LOOK.plaster, 0)
      .box(width + .51, .25, 21.34, 0, 10.86, 0, stone, LOOK.plaster, 0)
    shapes.push({ kind: 'box', half: [.38, 5.31, 10.4], at: [width / 2 - .17, 5.28, 0] },
      { kind: 'box', half: [width / 2 + .26, .31, 10.67], at: [0, 10.67, 0] })
    b.at(width / 2, 0, 0, Math.PI / 2, () => poster(b))
  })
  const letters = sign(['LOWER PREMIUM'], 14.5, 1.55, { bg: '#204859', ink: '#ffe1a2', res: 52 })
  letters.rotation.y = Math.PI / 2
  letters.position.set(back + .093, 8.24, -8)
  s.scene.add(letters)
  s.add({ name: 'Tunnel mural', at: [x, 0, -8], cover: 'building', nature: 'fixed', value: 450, shapes })
}
