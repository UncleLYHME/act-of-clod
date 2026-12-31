import type { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import { place, type Site } from '../context.ts'
import { entrance, furnish, type Entrances } from './contents.ts'
import { fit } from './fittings.ts'
import { readingRoof } from './readingroof.ts'
import { libraryDesk, studyTable } from './readingroom.ts'
import { bookcase } from './stacks.ts'
import { library } from './venues.ts'

const TEAL = 0x20585c, OAK = 0xdaac6a, IVORY = 0xfff1d0, WHITE = 0xf7f3de, YELLOW = 0xf8c535
const quarter = Math.PI / 2, front = 7.8

interface Pane { x: number; z: number; ry: number; w: number }

/** Posts land on the ends of the separate panes. The front and back
 * mullions are full height so a broken light is just one opening. */
export function libraryShell(b?: Batch, draft = false) {
  const shapes: Shape[] = [], panes: Pane[] = []
  function box(w: number, h: number, d: number, x: number, y: number, z: number, tint: number, look: Look) {
    b?.box(w, h, d, x, y, z, tint, look, 0)
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [x, y, z] })
  }
  const { w, d } = library
  if (!draft) b?.box(17.09, .043, 15.064, 0, 4.72, 0, WHITE, LOOK.plaster, 0)
  b?.box(w, .052, d, 0, -.012, 0, 0xe3c08a, LOOK.wood, 0)
  box(17.67, 1.1, .32, 0, 4.19, 7.69, TEAL, LOOK.enamel)
  box(17.67, 1.1, .32, 0, 4.19, -7.69, OAK, LOOK.wood)
  box(17.6, .38, .28, 0, .19, -7.67, IVORY, LOOK.plaster)
  box(1.54, 1.1, .23, 0, 3.09, 7.69, IVORY, LOOK.wood)
  box(1.54, 3.26, .25, 0, 2.01, -7.69, TEAL, LOOK.wood)
  for (const e of [-1, 1]) {
    box(8, .38, .28, 4.8 * e, .19, 7.67, IVORY, LOOK.plaster)
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 3; i++) {
        const x = .866 + 2.607 * i
        box(.21, 3.65, .27, x * e, 1.825, side * 7.68, i === 0 ? OAK : TEAL, LOOK.metal)
        if (i < 3) panes.push({ x: (x + 1.3035) * e, z: 7.69 * side, ry: 0, w: 2.397 })
      }
      // Brass top and bottom rails frame the view along Alder Street.
      if (!draft) b?.box(7.92, .065, .33, 4.82 * e, .39, side * 7.67, OAK, LOOK.wood, 0)
    }
    box(.32, 1.1, 15.07, 8.655 * e, 4.19, 0, OAK, LOOK.wood)
    box(.28, .38, 15.08, 8.67 * e, .19, 0, IVORY, LOOK.plaster)
    for (let i = 0; i < 6; i++) {
      const z = -7.5 + i * 2.5
      if (i) box(.27, 3.26, .15, e * 8.68, 2.01, z, TEAL, LOOK.metal)
      panes.push({ x: 8.675 * e, z: z + 1.25, ry: quarter, w: 2.364 })
      if (!draft) b?.box(.094, 4.02, .079, e * 8.833, 2.01, z + 1.25, TEAL, LOOK.metal, 0, { rx: .6435 * (i % 2 ? -1 : 1) })
    }
    // A broad wash of colour picks out the quiet reading area.
    b?.box(7.89, .012, 13.7, 4.08 * e, .02, 0, e > 0 ? 0x70a196 : 0xe0b578, LOOK.matte, 0)
  }
  if (b && !draft) {
    b.box(3.32, .025, 1.26, 0, .028, 6.82, TEAL, LOOK.matte, 0)
    for (let j = -3; j <= 3; j++) {
      b.box(.175, .15, 15.08, j * 2.54, 4.657, 0, IVORY, LOOK.plaster, 0)
      for (const i of [-1, 0, 1]) {
        b.box(.084, .023, 2.81, j * 2.54, 4.574, i * 4.81, WHITE, LOOK.lamp, 0)
      }
    }
    for (const e of [-1, 1]) for (const z of [-3.5, 3.42]) {
      b.cyl(.024, .024, 1.26, 4.565 * e, 4.13, z, TEAL, LOOK.metal, 6)
        .cyl(.276, .426, .31, 4.565 * e, 3.4, z, WHITE, LOOK.plaster, 14)
        .cyl(.391, .333, .096, 4.565 * e, 3.207, z, 0xffe2a2, LOOK.lamp, 14)
    }
  }
  shapes.push(...readingRoof(b, draft))
  return { shapes, panes }
}

function chair(b: Batch, draft: boolean) {
  b.box(.555, .086, .542, 0, .447, 0, 0x38565c, LOOK.matte, 0)
    .box(.584, .286, .065, 0, .823, -.226, TEAL, LOOK.paint, 0, { rx: -.113 })
  for (const e of [-1, 1]) {
    b.box(.054, .78, .063, .225 * e, .39, -.204, OAK, LOOK.wood, 0)
    b.box(.054, .41, .054, .225 * e, .205, .21, OAK, LOOK.wood, 0)
    if (!draft) b.box(.036, .045, .42, .22 * e, .205, 0, OAK, LOOK.wood, 0)
  }
}

export function readingChair(s: Site, room: typeof library, x: number, z: number, turn: number) {
  const t = fit(s, room, x, z, turn, { name: 'Reading chair', size: [.56, .98, .55], model: chair, mass: 9, price: 65 })
  s.fixtures.add(t, 'seat', 0, 0, .043)
}

function tree(b: Batch, draft: boolean) {
  b.cyl(.519, .42, .582, 0, .291, 0, 0xf4dbab, LOOK.plaster, 12)
    .cyl(.47, .47, .04, 0, .59, 0, 0x643f30, LOOK.matte, 12)
    .cyl(.061, .11, 2.21, 0, 1.58, 0, 0x9a5938, LOOK.wood, 7)
  for (const e of [-1, 0, 1]) {
    if (!draft) b.cyl(.04, .072, .989, e * .22, 2.177, 0, 0x9a5938, LOOK.wood, 6, { rz: -e * .61 })
    b.ball(e ? .665 : .73, .52 * e, e ? 2.69 : 3.06, .175 * e, e === 1 ? 0x89b057 : e ? 0x588448 : 0x739d48, LOOK.matte)
  }
}

export function buildLibrary(s: Site, doors: Entrances) {
  const { x, z, name } = library, at = place(x, z, 0)
  const { shapes, panes } = libraryShell()
  s.goods.of('alder-library', b => libraryShell(b), at(0, 0, 0), 0, b => libraryShell(b, true))
  s.add({ name, nature: 'fixed', cover: 'building', value: 820, at: at(0, 0, 0), shapes })
  entrance(s, doors, name, x, z + front - .085, 0, 2.54, true, 2)
  for (const p of panes) s.pane({ name: 'Library glass', w: p.w, h: 3.26, depth: .068, ry: p.ry,
    solid: true, at: at(p.x, 2.01, p.z), value: 490 })
  s.scenery.box(21.44, .062, 21.4, x, -.026, z, 0xe0c391, LOOK.paving, 0)
    .box(3.38, .014, 3.1, x, .012, z + 9.22, 0xc29d7e, LOOK.paving, 0)
  const letters = sign(['ALDER STREET LIBRARY'], 11.79, .926, { bg: '#20585c', ink: '#fff0c5', backlit: true, trade: 'books', res: 72 })
  letters.position.set(...at(0, 4.197, 7.876))
  s.scene.add(letters)
  const put = furnish(s, library, 0)
  for (const e of [-1, 1]) {
    for (const end of [-1, 1]) fit(s, library, e * 7.193, end * 6.156, 0, { name: 'Library fig', mass: 38,
      model: tree, size: [1.036, 1.7, 1.036], shapes: [
        { kind: 'post', r: .518, h: .61, at: [0, -.545, 0] },
        { kind: 'post', r: .092, h: 2.09, at: [0, .785, 0] },
      ] })
  }
  for (let i = 0; i < 3; i++) for (const e of [-1, 1]) {
    const row = -4.64 + i * 3.366
    for (let j = 0; j < 2; j++) bookcase(s, library, -5.91 + j * 2.216, row + e * .254, e < 0 ? Math.PI : 0, 'low', i * 4 + j * 2 + (e < 0 ? 1 : 0))
  }
  fit(s, library, -3.372, 5.77, 0, { name: 'Information desk', model: libraryDesk, size: [3.4, 1.05, 1.44], mass: 76 })
  for (const z of [-3.87, 2.14]) {
    fit(s, library, 4.57, z, 0, { name: 'Study table', model: studyTable, size: [3.36, .78, 1.3], mass: 49 })
    for (const e of [-1, 1]) for (const x of [3.675, 5.47]) readingChair(s, library, x, z + e * 1.723, e > 0 ? Math.PI : 0)
  }
  put('sofa', 4.136, 6.472, Math.PI)
  put('armchair', 1.891, 5.743, -2.21)
  put('monstera', -1.535, -6.269)
  const banner = sign(['READING ROOM'], 5.112, .646, { bg: '#25585a', ink: '#ffedc4', res: 76 })
  banner.position.set(...at(3.7, 4.19, -7.518))
  s.scene.add(banner)
  s.scenery.box(10.4, .032, .06, x, 3.74, z - 7.501, YELLOW, LOOK.lamp, 0)
}
