import * as THREE from 'three'
import { makeRng, type Rng } from '../core/math.ts'
import type { Batch } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import { letter } from './plates.ts'

const IVORY = 0xf0dabb, PORTLAND = 0xc5ae95, NAVY = 0x27354a, LEAD = 0x444554, GOLD = 0xe2ab56
const ENAMEL = [0x1e5854, 0x943f3e, 0x234864, 0x733548, 0x376350, 0x305b68] as const
const NAMES = ['CAFE', 'DELI', 'FISH', 'TEAS', 'PIES', 'GROCER', 'FRUIT', 'GIFTS', 'FLORA', 'PAINT', 'PRINT', 'SWEETS'] as const
const PLATE = new THREE.PlaneGeometry()
const FAN = new THREE.CircleGeometry(.5, 12, 0, Math.PI)
const LIT: Look = [.35, 0, .255, 0]
const GLASS: Look = [.21, .18, .048, 0]
const LAMP = [0xe89955, 0xf3be7c, 0xd7904c] as const
const OVAL = new THREE.CircleGeometry(.5, 10)
const BANNER = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-.5, .5), new THREE.Vector2(.5, .5),
  new THREE.Vector2(.337, -.5), new THREE.Vector2(-.337, -.5)]))
const RED = 0xc13830, LEAF = 0x395e37
export const SHOP_HEIGHT = 3.28

// The signwriter and the glazier only have to cover one side of the
// scenery. Save the solid timber and its shadows for projecting parts.
function paint(b: Batch, x: number, y: number, z: number, w: number, h: number, c: number, look: Look = LOOK.paint): void {
  b.put(PLATE, c, look, x, y, z, { s: [w, h, 1] })
}

function porch(b: Batch, x: number, w: number, color: number, lit: boolean): void {
  const wide = w + .26
  b.at(x, 0, 0, 0, () => {
    b.box(wide + .17, .137, .65, 0, .065, .312, LEAD, LOOK.matte, 0)
    b.box(wide + .064, .14, .432, 0, .2, .207, PORTLAND, LOOK.plaster, 0)
    b.box(wide, .119, .27, 0, .317, .121, IVORY, LOOK.matte, 0)
    paint(b, 0, 1.4, .074, wide, 2.34, NAVY)
    paint(b, 0, 1.41, .086, w, 2.09, color, LOOK.gloss)
    for (const e of [-1, 1]) {
      const u = e * (w / 2 + .079)
      b.box(.132, 2.148, .175, u, 1.424, .088, IVORY, LOOK.matte, 0)
      for (const y of [.834, 1.917]) {
        paint(b, e * w * .214, y, .107, w * .341, .746, NAVY)
        paint(b, e * w * .214, y, .122, w * .28, .673, y > 1 ? 0x5b727d : color, y > 1 ? GLASS : LOOK.paint)
      }
    }
    b.box(.316, .078, .042, 0, 1.324, .107, GOLD, LOOK.metal, 0)
    b.put(FAN, IVORY, LOOK.matte, 0, 2.472, .089, { s: [wide + .1, .944, 1] })
    b.put(FAN, lit ? 0xffbc65 : 0x425766, lit ? LIT : GLASS, 0, 2.499, .106, { s: [w, .682, 1] })
    for (const rz of [-.97, 0, .97]) {
      b.put(PLATE, NAVY, LOOK.paint, -.188 * Math.sin(rz), 2.485 + .188 * Math.cos(rz), .128, { rz, s: [.041, .385, 1] })
    }
    b.box(wide + .128, .108, .259, 0, 2.496, .1, IVORY, LOOK.matte, 0)
  })
}

/** A three-sided bay with a sash, a sloping return on each side, and
 * a stone sill that projects well clear of the plaster. */
function bay(b: Batch, x: number, width: number, lit: boolean, color: number): void {
  const reach = .417, edge = Math.min(.363, width * .22), front = width - edge * 2
  const turn = Math.atan2(reach, edge), side = Math.hypot(edge, reach)
  b.at(x, 0, .051, 0, () => {
    for (const e of [-1, 0, 1]) {
      const w = e ? side : front
      b.at(e * (front + edge) / 2, 0, e ? reach / 2 : reach, e * turn, () => {
        paint(b, 0, 1.455, 0, w, 2.91, IVORY)
        paint(b, 0, .396, .009, w - .127, .596, color)
        paint(b, 0, 1.764, .011, w - .13, 1.766, NAVY)
        paint(b, 0, 1.769, .021, w - .218, 1.68, lit ? 0xe7ab69 : 0x43566b, lit ? LIT : GLASS)
        paint(b, 0, 2.22, .036, w - .218, .736, lit ? 0xffcf8b : 0x72888d, lit ? LIT : GLASS)
        paint(b, 0, 1.843, .049, w - .111, .061, IVORY)
        if (w > 1.14) paint(b, 0, 1.775, .054, .069, 1.746, IVORY)
      })
    }
    b.box(width + .08, .139, .557, 0, .808, .189, PORTLAND, LOOK.matte, 0)
    b.box(width + .21, .14, .618, 0, 2.914, .187, LEAD, LOOK.matte, 0)
    b.box(width + .054, .138, .547, 0, 2.791, .197, IVORY, LOOK.matte, 0)
  })
}

function striped(b: Batch, width: number, color: number): void {
  const n = Math.round(width / .588) * 2 + 1, w = width / n
  b.box(width, .085, .978, 0, 2.389, .558, color, LOOK.matte, 0, { rx: .345 })
  b.box(width, .196, .04, 0, 2.173, 1.011, color, LOOK.matte, 0)
  for (let i = 1; i < n; i += 2) {
    const x = (i - (n - 1) / 2) * w
    b.put(PLATE, IVORY, LOOK.matte, x, 2.439, .577, { rx: .345 - Math.PI / 2, s: [w, .978, 1] })
    paint(b, x, 2.174, 1.043, w, .196, IVORY)
  }
}

function display(b: Batch, name: string, width: number, color: number, warm: boolean): void {
  // The sign painter uses the same stencil for the sides of a flowerpot,
  // an enamel mug and a lampshade. Silhouettes stay readable on the road.
  const round = (x: number, y: number, z: number, w: number, h: number, c: number, rz = 0) =>
    b.put(OVAL, c, LOOK.paint, x, y, z, { s: [w, h, 1], rz })
  const n = width < 2.34 ? 2 : 3
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * width / n, shade = i % 2 ? color : RED
    const y = n === 3 && i === 1 ? .765 : .647
    if (y > .7) paint(b, x, .666, .156, width / n, .224, NAVY)
    if (name === 'FLORA') {
      for (const e of [-1, 0, 1]) {
        round(x + e * .118, y + .417, .169, .118, .391, LEAF, -e * .61)
        round(x + e * .165, y + .566 - .085 * e * e, .183, .193, .188, e ? RED : 0xffe5a2)
      }
      b.put(BANNER, 0x9c4c39, LOOK.matte, x, y + .132, .191, { s: [.463, .264, 1] })
    } else if (name === 'FRUIT' || name === 'GROCER' || name === 'DELI') {
      const fruit = i % 2 ? RED : name === 'FRUIT' ? LEAF : 0xe67423
      for (let row = 0; row < 2; row++) for (let j = 0; j < 3 - row; j++) {
        round(x + .178 * (j - 1 + row / 2), y + .19 + .147 * row, .179 - row * .014, .187, .185, fruit)
      }
      paint(b, x, y + .082, .191, .597, .171, 0x674532)
      paint(b, x, y + .105, .205, .506, .051, GOLD)
    } else if (name === 'FISH') {
      b.put(BANNER, NAVY, LOOK.matte, x + .211, y + .26, .157, { rz: -Math.PI / 2, s: [.362, .138, 1] })
      round(x, y + .26, .175, .517, .253, 0x31536a, .164)
      round(x - .137, y + .279, .192, .064, .064, IVORY)
      paint(b, x, y + .075, .185, .61, .135, 0x749898)
    } else if (name === 'GIFTS' || name === 'PRINT' || name === 'PAINT') {
      paint(b, x, y + .2, .155, .454, .41, shade)
      paint(b, x, y + .382, .169, .497, .079, NAVY)
      if (name === 'GIFTS') {
        paint(b, x, y + .244, .183, .079, .489, GOLD)
        for (const e of [-1, 1]) round(x + e * .091, y + .471, .19, .233, .099, GOLD, e * .58)
      } else paint(b, x, y + .194, .179, .351, .141, IVORY)
    } else if (name === 'SWEETS' || name === 'PIES') {
      b.put(FAN, name === 'SWEETS' ? RED : 0xb06432, LOOK.matte, x, y + .139, .171, { s: [.532, .368, 1] })
      b.put(BANNER, shade, LOOK.matte, x, y + .071, .186, { s: [.58, .151, 1] })
      round(x, y + .337, .19, .082, .072, RED)
    } else {
      round(x + .198, y + .181, .157, .217, .185, NAVY)
      b.put(BANNER, shade, LOOK.matte, x, y + .158, .177, { s: [.427, .3, 1] })
      paint(b, x, y + .035, .195, .48, .067, NAVY)
    }
  }
  for (const e of [-1, 1]) {
    const x = e * width * .31
    paint(b, x, 1.997, .155, .027, .717, NAVY)
    round(x, 1.624, .169, .147, .163, warm ? IVORY : GOLD)
    b.put(BANNER, color, LOOK.matte, x, 1.751, .179, { rz: Math.PI, s: [.402, .207, 1] })
  }
}

/** Work in the coordinates of the whole flat. At a hard enough impact
 * these sections separate with their mouldings and paint still attached. */
export type Section = (x: number, y: number, w: number, h: number, depth: number,
  draw: (b: Batch) => void, knock?: 'latch' | 'clink') => void

function shopDoor(b: Batch, door: number, color: number, glass: number, finish: Look): void {
  paint(b, door, 1.206, .121, 1.039, 2.35, NAVY)
  paint(b, door, 1.214, .137, .922, 2.199, color)
  paint(b, door, 1.449, .154, .737, 1.508, glass, finish)
  b.put(PLATE, IVORY, LOOK.paint, door, 1.405, .174, { rz: -.139, s: [.532, .184, 1] })
  Array.from('CLOSED').forEach((ch, i) => b.put(letter(ch), NAVY, LOOK.matte,
    door + .078 * (i - 2.5), 1.405 - .011 * (i - 2.5), .19, { rz: -.139, s: .0071 }))
  paint(b, door, .418, .15, .724, .356, NAVY)
  b.box(1.148, .158, .469, door, .07, .209, PORTLAND, LOOK.matte, 0)
  paint(b, door, 1.908, .212, .984, .073, NAVY)
}

function shopWindow(b: Batch, x: number, pane: number, color: number, glass: number, finish: Look, warm: boolean, name: string): void {
  paint(b, x, 1.464, .131, pane, 1.895, NAVY)
  paint(b, x, 1.487, .144, pane - .138, 1.737, glass, finish)
  b.at(x, 0, 0, 0, () => display(b, name, pane - .132, color, warm))
  for (const e of [-1, 1]) paint(b, x + e * pane * .181, 1.48, .219, .069, 1.77, NAVY)
  paint(b, x, 1.908, .234, pane + .088, .073, NAVY)
  b.box(pane + .134, .125, .314, x, .56, .132, GOLD, LOOK.paint, 0)
}

function fascia(b: Batch, w: number, color: number, name: string, r: Rng): void {
  b.box(w - .076, .583, .315, 0, 2.823, .144, color, LOOK.paint, 0)
  for (const y of [2.56, 3.079]) paint(b, 0, y, .317, w - .226, .035, GOLD)
  const size = Math.min(.367, (w - .664) / name.length)
  Array.from(name).forEach((ch, i) => b.put(letter(ch), IVORY, LOOK.glow,
    size * (i - (name.length - 1) / 2), 2.818, .336, { s: size / 12 }))
  if (r.chance(.66)) striped(b, w - .133, color)
}

type Support = (width: number, height: number, depth: number, y: number, z: number) => void

function balcony(b: Batch, w: number, y: number, r: Rng, support: Support): void {
  const span = w * r.range(.65, .89)
  b.box(span + .24, .151, .812, 0, y, .386, PORTLAND, LOOK.plaster, 0)
  b.box(span, .082, .095, 0, y + .894, .723, NAVY, LOOK.metal, 0)
  // The front face of the plywood is six centimetres ahead of its pivot.
  support(span + .24, .151, .812, y, .06 + .386)
  support(span, .86, .095, y + .505, .06 + .723)
  const n = Math.ceil(span / .31)
  for (let i = 0; i <= n; i++) b.box(.047, .84, .053, span * (i / n - .5), y + .463, .721, NAVY, LOOK.matte, 0)
  for (const e of [-1, 1]) b.box(.056, .073, .73, e * span / 2, y + .894, .377, NAVY, LOOK.metal, 0)
  if (r.chance(.66)) {
    const x = r.range(-.24, .24) * span
    b.box(.897, .241, .251, x, y + .671, .793, 0x924835, LOOK.matte, 0)
    b.box(.946, .173, .293, x, y + .831, .807, 0x48632e, LOOK.matte, 0)
    for (const e of [-1, 0, 1]) b.gem(.133, 0, x + e * .307, y + .915, .91, e ? 0xda5352 : 0xffba53, LOOK.paint)
  }
}

/** Return the balcony to be installed on the first upstairs panel. */
export function frontage(section: Section, block: number, lot: number, x: number, w: number, storey: number, brick: number, support: Support): (upper: Batch) => void {
  const r = makeRng(641 + block * 7 + lot), side = r.chance(.5) ? 1 : -1
  const color = ENAMEL[(block * 5 + lot + r.int(0, 1) * 3) % ENAMEL.length]!, light = r.chance(.32)
  const trade = w > 3.158 && r.chance(block % 5 < 2 ? .89 : .32)
  const name = NAMES[(block * 5 + lot) % NAMES.length]!
  const warm = trade && r.chance(.55), glass = warm ? r.pick(LAMP) : 0x567680, finish = warm ? LIT : GLASS
  const hasBay = w > 3.133, door = trade ? 1.327 : hasBay ? 1.703 : w, h = trade ? 2.52 : 3.064
  const doorSide = trade ? -side : side
  function leaf(e: number, width: number, draw: (b: Batch) => void): void {
    const u = e * (w - width) / 2
    section(x + u, h / 2, width, h, trade ? .29 : .468, b => b.at(x, 0, .06, 0, () => {
      b.box(width, h, .164, u, h / 2, -.04, trade ? LEAD : brick, LOOK.brick, 0)
      if (trade) {
        b.box(width - .085, h, .132, u - e * .0425, h / 2, .044, color, LOOK.paint, 0)
        b.box(.135, 2.524, .237, e * (w / 2 - .142), 1.258, .123, color, LOOK.paint, 0)
        b.box(.196, .189, .284, e * (w / 2 - .142), .104, .128, LEAD, LOOK.matte, 0)
      }
      draw(b)
    }), e === doorSide ? 'latch' : 'clink')
  }
  leaf(doorSide, door, b => {
    if (trade) shopDoor(b, doorSide * (w / 2 - .778), color, glass, finish)
    else porch(b, hasBay ? doorSide * (w / 2 - .905) : 0, hasBay ? 1.051 : 1.27, color, light)
  })
  if (w > door) leaf(-doorSide, w - door, b => {
    if (trade) shopWindow(b, -doorSide * .547, w - 1.61, color, glass, finish, warm, name)
    else bay(b, -doorSide * .776, w - 2.036, light, color)
  })
  section(x, (SHOP_HEIGHT + h) / 2, w, SHOP_HEIGHT - h, .389, b => b.at(x, 0, .06, 0, () => {
    b.box(w, SHOP_HEIGHT - h, .164, 0, (SHOP_HEIGHT + h) / 2, -.04, trade ? LEAD : brick, LOOK.brick, 0)
    b.box(w - .018, .146, .41, 0, 3.184, .164, trade ? LEAD : IVORY, LOOK.matte, 0)
    if (trade) fascia(b, w, color, name, r)
  }))
  return b => {
    if (w > 2.7 && r.chance(.398)) b.at(x, 0, .06, 0, () =>
      balcony(b, w, SHOP_HEIGHT + storey * .127, r, support))
  }
}

/** Set back behind the smaller houses, the big terraces have a continuous
 * arcade. The piers remain part of the studio even if a flat comes down. */
export function arcade(b: Batch, w: number, index: number): void {
  const r = makeRng(842 + index), trim = r.pick([0x756779, 0x927766, 0x776665, 0x807677])
  const n = Math.round(w / 2.79), span = (w - .46) / n
  paint(b, 0, 1.6, .087, w, 3.2, trim, LOOK.plaster)
  b.box(w, .224, .497, 0, 3.16, .181, PORTLAND, LOOK.matte, 0)
  b.box(w, .294, .482, 0, .122, .168, trim, LOOK.matte, 0)
  for (let j = 0; j < n; j++) {
    const x = (j - (n - 1) / 2) * span, glass = r.chance(.235) ? 0xc89a70 : 0x506071
    const inner = span - .537
    paint(b, x, 1.199, .12, span - .204, 2.297, NAVY)
    b.put(FAN, NAVY, LOOK.matte, x, 2.336, .12, { s: [span - .204, 1.303, 1] })
    b.put(FAN, glass, GLASS, x, 2.404, .155, { s: [inner, .91, 1] })
    paint(b, x, 1.445, .154, inner, 1.606, glass, GLASS)
    paint(b, x, 1.696, .195, .095, 2.33, NAVY)
    paint(b, x, 1.853, .203, inner, .08, NAVY)
    b.box(.215, 2.448, .324, x - span / 2, 1.259, .203, trim, LOOK.matte, 0)
  }
  b.box(.215, 2.448, .324, span * n / 2, 1.259, .203, trim, LOOK.matte, 0)
}
