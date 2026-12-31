import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Yards } from '../streets/yards.ts'
import { originalGarage, type Garage } from './locations.ts'
import { REPAIRS, SPURS, YARD } from '../layout.ts'

const BLUE = 0x246693, INK = 0x1a3345, AMBER = 0xf6b539, PAPER = 0xfff0c8, STEEL = 0xa9bdc5, BLACK = 0x252839
const face = { rx: Math.PI / 2 }

/** The top of the lift stays open to the chase camera. A pair of
 * telescopic arms travels out to the jacking points on each sill. */
export function fittingBay(s: Site, yards: Yards, place: Garage) {
  const { x, z } = place, { span } = REPAIRS
  const house = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
  const moving = new Batch(), lamps = [new Batch(), new Batch(), new Batch()]
  const pads: THREE.Mesh[] = []
  house.userData.stir = 0
  if (place === originalGarage) {
    const { turn } = REPAIRS
    // Butt both drives up to the existing footpaths. Overlapping paving
    // shows up as a flickering seam at the far end of the forecourt.
    const west = -SPURS.south + 5.11, north = YARD + 5, rear = z + 6.17, back = z + 13.07
    yards.flags((west - 24) / 2, (north + rear) / 2, -24 - west, rear - north, 0xa09890, LOOK.paving, .021)
    yards.flags((west + x + 3.26) / 2, (rear + back) / 2, x + 3.26 - west, back - rear, 0x817b82, LOOK.asphalt, .021)
    // Aim for the chevrons on the way in and the side street on the way out.
    for (const e of [-1, 1]) {
      b.box(.12, .007, .925, e * .319, .026, -4.696, PAPER, LOOK.matte, 0, { ry: -.831 * e })
      b.box(.114, .007, .966, -3.413, .026, turn + e * .338, PAPER, LOOK.matte, 0, { ry: .788 * e })
    }
    b.box(.194, .007, 1.566, -2.997, .026, turn, PAPER, LOOK.matte, 0, { ry: Math.PI / 2 })
    const curve = 2.284
    for (let i = 0; i < 9; i++) {
      const a = (i + .5) * Math.PI / 18
      b.box(.197, .007, .398, (Math.cos(a) - 1) * curve, .026, turn + (Math.sin(a) - 1) * curve,
        PAPER, LOOK.matte, 0, { ry: -a })
    }
    b.box(.196, .007, 1.026, 0, .026, 6.723, PAPER, LOOK.matte, 0)
  } else {
    // Straight through on the grid, with no steps between surfaces.
    yards.flags(x, z, 13.62, 11.58, 0x8c8988, LOOK.paving, .015)
    const run = (place.drive ?? 18) - 10
    for (const end of [-1, 1]) {
      yards.flags(x, z + end * (5.78 + run / 2), 4.96, run, 0x817b82, LOOK.asphalt, .008)
      for (const e of [-1, 1])
        b.box(.12, .007, .925, e * .319, .026, end * 4.696, PAPER, LOOK.matte, 0, { ry: .831 * e * end })
    }
  }
  // Striped keep-clear boxes at both ends of the lift.
  for (const e of [-1, 1]) {
    b.box(.092, .008, 8.33, e * 1.53, .026, 0, PAPER, LOOK.matte, 0)
    b.box(2.87, .008, .107, 0, .026, 2.62 * e, AMBER, LOOK.matte, 0)
    for (let j = -6; j <= 6; j++) {
      b.box(.139, .008, .67, 1.962 * e, .026, j * .522, AMBER, LOOK.matte, 0, { ry: .911 * e })
    }
    const u = span * e
    shapes.push({ kind: 'box', half: [.18, 1.736, .233], at: [u, 1.736, 0] })
    b.box(.68, .086, .812, u, .06, 0, INK, LOOK.metal, .021)
    for (const side of [-1, 1]) for (const edge of [-1, 1]) {
      b.cyl(.037, .037, .041, u + .263 * side, .121, .326 * edge, STEEL, LOOK.metal, 6)
    }
    b.box(.349, 3.436, .452, u, 1.774, 0, BLUE, LOOK.gloss, .029)
    b.box(.026, 3.31, .31, u - e * .172, 1.759, 0, INK, LOOK.matte, .006)
    b.box(.405, .129, .508, u, 3.47, 0, INK, LOOK.metal, .023)
    b.cyl(.042, .042, 3.234, u - e * .201, 1.772, 0, STEEL, LOOK.metal, 12)
    moving.box(.293, .671, .494, u - e * .228, .464, 0, BLUE, LOOK.gloss, .018)
    for (const end of [-1, 1]) {
      moving.cyl(.104, .104, .147, e * 1.887, .108, end * .117, STEEL, LOOK.metal, 12)
      moving.box(.794, .115, .171, e * 1.535, .108, end * .232, AMBER, LOOK.metal, .012, { ry: e * end * .321 })
      const pad = new Batch()
      pad.box(.673, .089, .123, .299 * e, .106, -.099 * end, 0xe19329, LOOK.metal, .012, { ry: e * end * .321 })
      pad.cyl(.076, .076, .093, 0, .155, 0, STEEL, LOOK.metal, 12)
      pad.cyl(.111, .111, .046, 0, .212, 0, BLACK, LOOK.rubber, 16)
      const foot = pad.mesh()
      foot.position.set(e * 1.331, 0, end * .3)
      pads.push(foot)
      house.add(foot)
      b.box(.311, .772, .23, u, 2.664, end * .295, BLACK, LOOK.rubber, .053)
      for (const [j, colour] of [0x7bbdfd, 0xff9e28, 0x6cf7a1].entries()) {
        const y = 2.904 - j * .242
        b.cyl(.097, .097, .029, u, y, end * .413, 0x282c36, LOOK.gloss, 16, face)
        lamps[j]!.cyl(.088, .094, .047, u, y, end * .427, colour, LOOK.lamp, 16, face)
      }
      for (let j = 0; j < 4; j++) b.box(.227, .076, .01, u, 1.21 + j * .193, end * .227, PAPER, LOOK.paint, 0, { rz: e * .435 })
    }
  }
  const faceplate = sign([place.name.toUpperCase()], 4.05, .81, { border: '#f8b43a', bg: '#194b49', ink: '#fff2d6', res: 104, backlit: true })
  faceplate.rotation.y = Math.PI
  faceplate.position.set(4.06, 3.05, -3.458)
  b.box(4.18, .977, .166, 4.06, 3.05, -3.36, INK, LOOK.metal, .042)
  for (const u of [3.57, 5.47]) {
    b.cyl(.063, .063, 2.85, u, 1.43, -3.36, STEEL, LOOK.metal, 12)
    shapes.push({ kind: 'post', r: .078, h: 2.85, at: [u, 1.43, -3.36] })
  }
  shapes.push({ kind: 'box', half: [2.09, .49, .082], at: [4.06, 3.05, -3.36] })
  const lift = moving.mesh(), signals = lamps.map(row => row.mesh(false))
  const exit = sign(['TYRES  •  GLASS'], 4.05, .81, { border: '#f8b43a', bg: '#194b49', ink: '#fff2d6', backlit: true })
  exit.position.set(4.06, 3.05, -3.262)
  house.add(b.mesh(), faceplate, exit, lift, ...signals)
  s.add({ name: 'Two-post lift', at: [x, 0, z], cover: 'building', nature: 'fixed', value: 0, object: house, shapes })
  let shown = -1, amount = 0
  function move(height: number, reach: number, light: number) {
    if (shown === light && lift.position.y === height && reach === amount) return
    lift.position.y = height
    amount = reach
    for (const foot of pads) {
      foot.position.x = Math.sign(foot.position.x) * (1.331 - reach * .657)
      foot.position.z = Math.sign(foot.position.z) * (.3 + reach * .218)
      foot.position.y = height
    }
    for (let i = 0; i < signals.length; i++) signals[i]!.visible = i === light
    shown = light
    house.userData.stir++
  }
  move(0, 0, 0)
  return { house, move }
}
