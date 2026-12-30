import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { sign } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'
import { GLASSWORKS } from './layout.ts'

const { x: X, z: Z, halfWidth: W, halfDepth: D, aisle, door, height } = GLASSWORKS
const INK = 0x1c3b49, TEAL = 0x367578, CREAM = 0xffe6b9, GOLD = 0xebb359
const SILL = .61, TOP = height + .02, H = 3.59

/** A hollow shop. Build the colliders alongside the joinery so that
 * knocking a light out opens precisely that gap in the wall. */
export function shopShell(s: Site, broken: (windows: Thing[]) => void): Thing {
  const b = new Batch(), group = new THREE.Group(), shapes: Shape[] = [], windows: Thing[] = []
  const solid = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number) => {
    b.box(w, h, d, x, y, z, colour, LOOK.paint, 0)
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [x, y, z] })
  }
  const window = (x: number, z: number, w: number, turn = 0) => {
    const h = TOP - SILL
    windows.push(s.pane({ name: 'Showroom window', value: 165, w, h, solid: true, depth: .021,
      at: [X + x, KERB + (TOP + SILL) / 2, Z + z], ry: turn }))
    b.at(x, 0, z, turn, () => {
      b.box(w, .073, .237, 0, SILL, 0, GOLD, LOOK.paint, .009)
      b.box(w, .054, .13, 0, TOP - .1, 0, TEAL, LOOK.paint, 0)
      b.box(w - .14, .37, .018, 0, .33, .096, INK, LOOK.wood, .005)
      b.box(w - .22, .29, .024, 0, .33, .098, TEAL, LOOK.wood, .005)
    })
  }
  // Front display lights between two loading doors.
  const inner = aisle - door - .16, outer = aisle + door + .16
  solid(2 * inner, SILL, .18, 0, SILL / 2, D, TEAL)
  window(0, D, 2 * inner)
  solid(2 * W, H - TOP, .22, 0, (H + TOP) / 2, D, INK)
  solid(2 * W, H, .16, 0, H / 2, -D, CREAM)
  for (const e of [-1, 1]) {
    const clear = W - .1 - outer
    solid(clear, SILL, .18, e * (outer + clear / 2), SILL / 2, D, TEAL)
    window(e * (outer + clear / 2), D, clear)
    for (const f of [-1, 1]) {
      const x = e * aisle + f * (door + .09)
      solid(.14, TOP, .21, x, TOP / 2, D, CREAM)
      b.box(.085, TOP, .038, x, TOP / 2, D + .113, GOLD, LOOK.paint, .009)
      solid(.2, H, .22, W * e, H / 2, D * f, TEAL)
    }
    // Working height windows down the sides. The glass is independent of the piers.
    solid(.18, SILL, D * 2, e * W, SILL / 2, 0, TEAL)
    solid(.2, H - TOP, D * 2, e * W, (H + TOP) / 2, 0, TEAL)
    const pitch = (2 * D - .08) / 4
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * pitch
      window(e * W, z, pitch - .14, e * Math.PI / 2)
      if (j) solid(.19, TOP - SILL, .14, e * W, (TOP + SILL) / 2, z - pitch / 2, CREAM)
    }
    for (const y of [TOP + .044, H - .056]) b.box(.232, .045, D * 2, e * W, y, 0, GOLD, LOOK.metal, 0)
    // Amber diamonds and folded corners echo the sign over the counter.
    for (const k of [0, 1]) b.box(.31 - k * .145, .31 - k * .145, .052, e * 3.51, 3.226, D + .125 + .045 * k,
      k ? TEAL : GOLD, LOOK.metal, .012, { rz: Math.PI / 4 })
    b.box(.085, .53, .24, e * 4.01, 3.22, D + .04, CREAM, LOOK.paint, .008)
    // Pendant lights over the two work aisles.
    b.cyl(.016, .016, .19, e * aisle, H - .095, 0, INK, LOOK.metal, 6)
    b.cyl(.11, .36, .203, e * aisle, H - .29, 0, GOLD, LOOK.metal, 12)
    b.cyl(.3, .26, .077, e * aisle, H - .408, 0, 0xfff9d9, LOOK.gloss, 12)
  }
  solid(W * 2 + .52, .153, D * 2 + .58, 0, H + .077, 0, INK)
  for (let j = -7; j <= 7; j++) b.box(.059, .046, D * 2 + .55, j * .59, H + .171, 0, TEAL, LOOK.metal, 0)
  for (const y of [TOP + .044, H - .052]) {
    b.box(W * 2 + .18, .056, .31, 0, y, D, GOLD, LOOK.metal, .01)
    b.box(W * 2, .084, .203, 0, y, -D, TEAL, LOOK.wood, .01)
  }
  const name = sign(['PANE & SIMPLE'], 5.79, .58, { bg: '#1c3b49', ink: '#ffe5ab', font: 'display', res: 132, backlit: true })
  name.position.set(0, (TOP + H) / 2, D + .114)
  group.add(name)
  // Cutting bench and a rack of coloured samples on the back wall.
  solid(3.22, .86, .71, 0, .43, -D + .44, TEAL)
  b.box(3.3, .086, .78, 0, .88, -D + .46, 0xbb824f, LOOK.wood, .023)
  for (let i = -3; i <= 3; i++) {
    const x = i * .43
    b.box(.408, .41, .06, x, 1.66, -D + .113, INK, LOOK.metal, .015)
    b.box(.336, .333, .055, x, 1.66, -D + .128, new THREE.Color().setHSL((i + 3) / 8, .6, .65), LOOK.gloss, .01)
    for (const y of [.27, .614]) {
      b.box(.406, .31, .036, x, y, -D + .8, CREAM, LOOK.wood, .015)
      b.box(.16, .039, .058, x, y + .045, -D + .827, GOLD, LOOK.metal, .008)
    }
  }
  b.box(1.19, .04, .064, 0, .935, -D + .465, INK, LOOK.metal, .005, { ry: -.14 })
  for (const e of [-1, 1]) {
    b.box(.1, 2.82, .105, e * 1.673, 1.41, -D + .117, TEAL, LOOK.paint, 0)
    b.box(1.34, .11, .224, e * 2.75, 1.65, -D + .175, TEAL, LOOK.paint, 0)
    for (const f of [-1, 0, 1]) {
      b.cyl(.145, .145, .239, e * 2.75 + f * .34, 1.826, -D + .208, f ? GOLD : TEAL, LOOK.paint, 9)
      b.cyl(.149, .149, .035, e * 2.75 + f * .34, 1.96, -D + .208, INK, LOOK.metal, 9)
    }
  }
  group.add(b.mesh())
  return s.add({
    name: 'Pane & Simple', cover: 'building', nature: 'bolted', value: 3150,
    at: [X, KERB, Z], shapes, mass: 1230, grip: 1350, bounce: .04, object: group,
    debris: { bit: 'crumb', color: [TEAL, CREAM, GOLD], n: 36 },
    onKnock: t => {
      if (t.state === 'home') { t.knocked = false; return }
      broken(windows)
    },
  })
}
