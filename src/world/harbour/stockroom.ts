import { makeRng } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'
import { STOCK } from './fish.ts'

const CAN = [0xcd6039, 0xd69731, 0x6a893d, 0x3a6476, 0x9b4739]
const PAPER = 0xf3ddaf, WOOD = 0x9d6641, SHADE = 0x462e2b, STEEL = 0x31515a
const WEST = ['SMOKED DAILY', 'POTTED SHRIMP', 'OYSTER BAR'], EAST = ['FRESH OFF THE BOAT', 'SHELLFISH', 'PICKLED HERRING']

/** Back of the stall. A canopy, a lit price board, short stacks
 * of tins, then waxed cartons on the lower shelf. */
export function stockroom(s: Site, x: number, i: number): void {
  const color = STOCK[i]!.bar
  const shelf = prototype('cupboard' + i, b => {
    b.box(3.767, 2.921, .145, 0, 1.469, -.271, SHADE, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      b.box(.108, 3.025, .804, 1.905 * e, 1.512, 0, STEEL, LOOK.paint, .017)
      b.box(1.794, .902, .63, .91 * e, .52, .089, 0xe6d7b3, LOOK.tiles, .03)
      b.box(1.779, .062, .625, .91 * e, .952, .12, color, LOOK.paint, 0)
      b.box(.371, .068, .094, .416 * e, .773, .43, STEEL, LOOK.metal, .011)
    }
    for (const y of [.91, 1.488, 1.971, 2.372]) {
      b.box(3.776, .102, .746, 0, y, 0, WOOD, LOOK.wood, 0)
      b.box(3.719, .063, .074, 0, y, .351, PAPER, LOOK.paint, 0)
    }
    b.box(3.882, .654, .187, 0, 2.691, .158, color, LOOK.paint, .017)
    b.box(4.022, .088, .998, 0, 3.063, .059, STEEL, LOOK.paint, 0)
    b.box(3.587, .034, .062, 0, 2.996, .431, 0xffce6e, LOOK.lamp, 0)
    const rng = makeRng(12 + i)
    for (let j = -3; j <= 3; j++) {
      const dx = .519 * j, h = rng.range(.231, .435)
      b.box(.473, h, .495, dx, .965 + h / 2, .059, j % 2 ? 0x9a5e32 : 0xbd844e, LOOK.wood, 0)
      b.box(.065, h, .518, dx, .969 + h / 2, .059, PAPER, LOOK.matte, 0)
      b.box(.191, .083, .021, dx + .096, 1.103, .309, color, LOOK.matte, 0)
    }
    for (let row = 0; row < 2; row++) for (let j = -7; j <= 7; j++) {
      if (rng() < .122) continue
      const x = j * .243, z = rng.range(.073, .238), y = row ? 2.025 : 1.541
      const c = CAN[(i + row * 2 + Math.floor((j + 7) / 3)) % CAN.length]!
      for (let l = 0; l < (row || rng() > .7 ? 1 : 2); l++) {
        const centre = y + .093 + l * .191
        b.cyl(.103, .103, .182, x, centre, z, c, LOOK.gloss, 7)
        b.cyl(.107, .107, .021, x, centre + .083, z, PAPER, LOOK.metal, 7)
        b.box(.121, .084, .021, x, centre, z + .084, PAPER, LOOK.matte, 0)
      }
    }
  })
  const board = sign([(x < 0 ? WEST : EAST)[i]!], 3.628, .502,
    { ink: '#ffedc0', bg: i === 0 ? '#8f2f23' : '#1a4143', border: '#e0a749', res: 103, backlit: true })
  board.position.set(0, 2.682, .265)
  shelf.add(board)
  s.add({ name: 'Fish market stores', at: [x, 0, -219.021], cover: 'contents', value: 256, nature: 'fixed', object: shelf,
    shapes: [{ kind: 'box', half: [1.956, 1.54, .385], at: [0, 1.54, 0] }],
    onSmack: (_, { at }) => s.sound.play('creak', { at }) })
}
