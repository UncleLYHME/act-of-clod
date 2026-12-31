import type { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import { place, type Site } from '../context.ts'
import { entrance, type Entrances } from './contents.ts'
import type { Venue } from './venues.ts'

const quarter = Math.PI / 2
const limestone = 0xe0cba7, cedar = 0xbe7840, iron = 0x263a4d, cream = 0xffeeda
const palette = {
  school: [0xab5239, 0x225864, 0xffc64d],
  council: [0xefd7ae, 0x28534c, 0xe2b658],
  gallery: [0xf1e7cd, 0x502e47, 0xf15c48],
  police: [0x985744, 0x1b3862, 0x4ea3c2],
  library: [0xe7ca86, 0x326353, 0xffc640],
} as const
interface Window { x: number; z: number; ry: number; width: number; sill: number; top: number }

/** Build the masonry around real apertures. The pane ends at the jamb,
 * so breaking it opens one bay and leaves the neighbouring bays intact. */
export function civicShell(v: Venue, b?: Batch, draft = false) {
  const shapes: Shape[] = [], windows: Window[] = []
  const { use, w, d, height: h } = v, [wall, trim, accent] = palette[use]
  const school = use === 'school', gallery = use === 'gallery', hall = use === 'council'
  const inside = draft ? undefined : b, a = w / 2, c = d / 2, door = 2.54
  const finish = hall || gallery ? LOOK.plaster : LOOK.brick
  function block(w: number, h: number, d: number, x: number, y: number, z: number, color: number, look: Look) {
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [x, y, z] })
    b?.box(w, h, d, x, y, z, color, look, 0)
  }
  const isThrough = school
  const bays = school ? 7 : 3, pitch = (a - 1.14) / bays
  const sill = gallery ? .27 : school ? .784 : .599, top = h - 1.13
  for (const side of [-1, 1]) {
    const z = side * (c - .148)
    const open = side > 0 || isThrough
    block(1.52, h - (open ? door : 0), .298, 0, (h + (open ? door : 0)) / 2, z, wall, finish)
    for (const e of [-1, 1]) {
      if (side < 0 && !isThrough) {
        block(a - .76, h, .296, e * (a + .76) / 2, h / 2, z, wall, finish)
        continue
      }
      block(a - .76, sill, .299, e * (a + .76) / 2, sill / 2, z, wall, finish)
      block(a - .76, h - top, .299, e * (a + .76) / 2, (h + top) / 2, z, wall, finish)
      for (let j = 0; j <= bays; j++) {
        const x = e * (.95 + pitch * j)
        block(.38, top - sill, .294, x, (top + sill) / 2, z, trim, LOOK.enamel)
        if (j === bays) continue
        const mid = x + e * pitch / 2
        windows.push({ x: mid, z, ry: 0, width: pitch - .38, sill, top })
        inside?.box(pitch, .095, .417, mid, sill - .035, z, limestone, LOOK.plaster, .011)
        inside?.box(.107, top - sill, .312, x, (top + sill) / 2, z, accent, LOOK.paint, 0)
      }
    }
  }
  if (!school) inside?.box(w - .51, h, .044, 0, h / 2, -c + .311, cream, LOOK.plaster, 0)
  b?.box(w, .05, d, 0, -.01, 0, school ? 0xc3986d : hall ? 0xd3b486 : 0xd0c7b5, school || hall ? LOOK.wood : LOOK.paving, 0)
  for (const e of [-1, 1]) {
    const x = e * (a - .15), side = gallery || hall
    if (side) block(.3, h, d - .596, x, h / 2, 0, wall, finish)
    else {
      const n = 5, size = (d - .844) / n
      block(.304, sill, d - .596, x, sill / 2, 0, wall, finish)
      block(.304, h - top, d - .596, x, (h + top) / 2, 0, wall, finish)
      for (let i = 0; i <= n; i++) {
        const z = (i - n / 2) * size
        block(.3, top - sill, .246, x, (top + sill) / 2, z, trim, LOOK.metal)
        if (i < n) windows.push({ x, z: z + size / 2, width: size - .246, ry: quarter, sill, top })
      }
    }
  }
  block(w + .47, .293, d + .45, 0, h + .1465, 0, trim, LOOK.enamel)
  inside?.box(w - .57, .038, d - .57, 0, h - .014, 0, cream, LOOK.plaster, 0)
  for (const z of [-4.906, -2.453, 0, 2.453, 4.906]) {
    inside?.box(w - .56, .21, .141, 0, h - .133, z, hall || school ? cedar : iron, LOOK.wood, 0)
    for (let i = -Math.floor(a / 4.2); i <= a / 4.2; i++) {
      inside?.box(2.48, .057, .143, i * 3.746, h - .263, z, cream, LOOK.lamp, 0)
    }
  }
  // Deep entrance canopy, timber posts and clear sight line to the door.
  const overhang = hall ? 12.2 : school ? 13.44 : gallery ? 5.21 : 15.36
  block(overhang, .218, 2.55, 0, 2.931, c + 1.089, school ? cedar : trim, LOOK.wood)
  for (const e of [-1, 1]) {
    for (const k of (hall ? [2.35, 5.504] : [overhang / 2 - .46])) {
      block(hall ? .543 : .246, 2.85, hall ? .543 : .246, k * e, 1.425, c + 1.934, hall ? limestone : iron, hall ? LOOK.plaster : LOOK.metal)
      if (!hall) continue
      inside?.box(.772, .276, .772, k * e, .149, c + 1.934, cream, LOOK.plaster, .022)
        .box(.684, .233, .684, k * e, 2.724, c + 1.934, cream, LOOK.plaster, .024)
      for (const x of [-.129, 0, .129]) inside?.box(.064, 2.427, .06, e * k + x, 1.448, c + 2.196, cream, LOOK.plaster, 0)
    }
    inside?.box(overhang / 2 - .244, .053, .149, overhang * e / 4, 2.8, c + .884, cream, LOOK.lamp, 0)
    if (school) {
      for (let i = 0; i < 8; ++i) {
        inside?.box(.132, .147, 2.273, e * (.433 + i * .812), 2.775, c + 1.05, 0x85412a, LOOK.wood, 0)
      }
      // The school hall connects both entrances. On each side a
      // 2.26-metre opening leads into a classroom.
      for (const end of [-1, 1]) {
        const span = c - 1.43
        block(.226, h, span, e * 4.358, h / 2, (1.13 + span / 2) * end, limestone, LOOK.plaster)
        inside?.box(.251, .963, span, e * 4.358, .506, (1.13 + span / 2) * end, trim, LOOK.wood, 0)
        inside?.box(.289, 2.673, .145, e * 4.358, 1.336, 1.156 * end, cedar, LOOK.wood, 0)
      }
      block(.245, h - 2.671, 2.26, e * 4.358, (2.671 + h) / 2, 0, cedar, LOOK.wood)
    }
  }
  const panel = hall ? 4.325 : h - .527
  block(9.54, .923, .154, 0, panel, c + .076, trim, LOOK.enamel)
  if (hall) {
    // Stepped cornices above the council chamber and its clock cupola.
    for (let i = 0; i < 3; i++) block(w - i * 1.92, .284, d - i * 1.54, 0, h + .435 + .284 * i, 0, i % 2 ? trim : limestone, LOOK.plaster)
    block(4.726, 2.665, 3.321, 0, h + 2.463, 0, wall, LOOK.plaster)
    block(5.119, .29, 3.734, 0, h + 3.927, 0, trim, LOOK.metal)
    b?.cyl(1.251, 1.251, .178, 0, h + 2.465, 1.686, accent, LOOK.metal, 22, { rx: quarter })
      .cyl(1.088, 1.088, .17, 0, h + 2.465, 1.719, trim, LOOK.enamel, 22, { rx: quarter })
    for (let i = 0; i < 12; ++i) {
      const angle = i * Math.PI / 6
      b?.box(.065, .216, .077, .911 * Math.sin(angle), h + 2.465 + .911 * Math.cos(angle), 1.819, cream, LOOK.lamp, 0, { rz: -angle })
    }
    b?.cyl(.096, .096, .113, 0, h + 2.465, 1.889, accent, LOOK.glow, 12, { rx: quarter })
  } else if (gallery) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 3.452
      block(2.974, .91, d - .54, x, h + .725, 0, i % 2 ? 0xcc6b39 : 0xac462d, LOOK.metal)
      block(2.965, .468, d - .89, x, h + 1.373, 0, 0x7392a4, LOOK.gloss)
      b?.box(3.266, .139, d - .58, x, h + 1.629, 0, 0xf5c17b, LOOK.metal, 0)
    }
  } else {
    for (const e of [-1, 1]) {
      block(4.39, .879, 2.99, e * a * .58, h + .66, -2.56, trim, LOOK.metal)
      inside?.box(4.54, .101, 3.114, e * a * .58, h + 1.12, -2.56, iron, LOOK.metal, 0)
      if (school) continue
      for (let i = 0; i < 3; i++) inside?.box(.051, h, .153, e * (a - .082 - i * .112), h / 2, c + .05, accent, LOOK.enamel, 0)
    }
  }
  return { shapes, windows, panel }
}

export function banner(s: Site, v: Venue, title: string, w: number, h: number, x: number, y: number, z: number, bg: string, turn = 0) {
  const board = sign([title], w, h, { bg, ink: '#fff3d1', backlit: true, res: 76 })
  board.position.set(...place(v.x, v.z, v.ry)(x, y, z))
  board.rotation.y = v.ry + turn
  s.scene.add(board)
}

export function buildCivic(s: Site, doors: Entrances, v: Venue) {
  const { name, ry, x, z, use, d, w } = v
  const to = place(x, z, ry), at = to(0, 0, 0)
  const { shapes, windows, panel } = civicShell(v)
  s.goods.of('public-' + use, b => civicShell(v, b), at, ry, b => civicShell(v, b, true))
  s.add({ name, value: 990, nature: 'fixed', cover: 'building', at, ry, shapes })
  s.scenery.at(x, 0, z, ry, () => {
    s.scenery.box(w + 2.67, .047, d + 4.63, 0, -.02, 0, 0xdab695, LOOK.paving, 0)
      .box(3.462, .012, 2.512, 0, .011, d / 2 + 1.023, 0xb08a65, LOOK.setts, 0)
      .box(2.48, .016, 1.042, 0, .023, d / 2 - .901, palette[use][1], LOOK.matte, 0)
  })
  for (const side of use === 'school' ? [1, -1] : [1]) {
    const [a, , b] = to(0, 0, side * (d / 2 - .148))
    entrance(s, doors, name, a, b, ry + (side > 0 ? 0 : Math.PI), 2.54, true, use === 'school' ? 1 : 3)
  }
  for (const p of windows) {
    s.pane({ name: name + ' glass', value: 345, at: to(p.x, (p.sill + p.top) / 2, p.z), ry: ry + p.ry,
      w: p.width, h: p.top - p.sill, depth: .062, solid: true })
  }
  const color = '#' + palette[use][1].toString(16).padStart(6, '0')
  const heading = use === 'police' ? 'POLICE  ·  15TH PRECINCT' : name.toUpperCase()
  banner(s, v, heading, 9.301, .849, 0, panel, d / 2 + .161, color)
}
