import { BoxGeometry } from 'three'
import { MOTORS } from '../cars/motors.ts'
import type { Site } from '../context.ts'
import { spill } from './spill.ts'
import type { Batch } from '../../gfx/batch.ts'
import { carPart, distance } from '../cars/views.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { ThingSpec } from '../../physics/thing.ts'
import { delivery, vanCab } from '../vehicles.ts'
import { crate, DAIRY_BLUE, FOIL, MILK, rack, unsecured } from './cases.ts'

const YELLOW = 0xe7a123, COAL = 0x293242
export const BAY = { x: -65.73, z: -61, yaw: -Math.PI / 2 }

/** The sign on the dairy and the cab wear the same little Friesian. */
export function badge(b: Batch, x: number, y: number, z: number): void {
  b.cyl(.167, .167, .03, x, y, z, DAIRY_BLUE, LOOK.gloss, 20, { rx: Math.PI / 2 })
    .ball(.109, x, y, z + .024, MILK, LOOK.gloss, { s: [.846, 1, .351] })
    .ball(.071, x, y - .056, z + .048, 0xffaf88, LOOK.gloss, { s: [1.22, .603, .501] })
  for (const e of [-1, 1]) {
    b.ball(.046, x + e * .093, y + .063, z + .036, COAL, LOOK.gloss, { s: [1, .491, .34], rz: e * .35 })
      .ball(.014, x + e * .04, y + .025, z + .059, COAL, LOOK.gloss)
      .ball(.009, x + e * .032, y - .053, z + .082, COAL, LOOK.gloss)
  }
}

function coachwork(b: Batch): void {
  vanCab(b, YELLOW, 'D41', true)
  // Back of the cab, with a window onto the load.
  b.box(1.93, .55, .388, 0, .391, .611, YELLOW, LOOK.gloss, .049)
    .box(1.799, .062, .129, 0, .671, .58, COAL, LOOK.rubber, .016)
    .box(1.825, .067, .111, 0, 1.222, .58, COAL, LOOK.rubber, .013)
    .box(1.998, .102, 2.401, 0, .152, -.736, YELLOW, LOOK.gloss, .018)
    .box(1.909, .037, 2.328, 0, .193, -.741, COAL, LOOK.rubber, .006)
    .box(1.922, .465, .154, 0, .221, -1.824, YELLOW, LOOK.gloss, .008)
  badge(b, 0, .241, 1.996)
  for (const y of [-.112, -.068, -.024]) b.box(.496, .019, .029, 0, y, 1.986, COAL, LOOK.rubber, .006)
  for (const e of [-1, 1]) {
    b.box(.107, 1.128, .261, .898 * e, .778, .636, YELLOW, LOOK.gloss, .014)
      .box(.137, .559, .142, e * .793, .95, .58, COAL, LOOK.rubber, .015)
      .box(.064, 1.097, .068, e * .947, .729, -1.866, YELLOW, LOOK.metal, .011)
    // Follow the dent along the whole sill, including the reflectors.
    const trim = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number) => {
      if (distance(b)) b.box(w, h, d, e * x, y, z, colour, LOOK.gloss, 0)
      else b.put(new BoxGeometry(w, h, d, 1, Math.ceil(h / .093), Math.ceil(d / .148)), colour, LOOK.enamel, e * x, y, z)
    }
    trim(.048, .368, 1.313, .959, -.147, -.084, YELLOW)
    trim(.052, .08, 1.491, .961, .039, -.047, DAIRY_BLUE)
    for (const z of [-.327, .162]) trim(.022, .184, .423, .986, -.156, z, 0xbb7827)
    for (const z of [-1.091, .393]) {
      b.box(.049, .391, .046, e * .907, .391, z, DAIRY_BLUE, LOOK.gloss, .005)
    }
  }
}

/** Above the crumple zone the canopy, top racks and roof sign stay
 * rigid. Sharing them separately keeps both parts in the render pool. */
function canopy(b: Batch): void {
  b.box(2.019, .121, 2.532, 0, 1.317, -.661, YELLOW, LOOK.gloss, .036)
    .box(1.943, .184, .117, 0, 1.282, -1.855, YELLOW, LOOK.gloss, .022)
    .box(.544, .041, .034, 0, 1.286, -1.91, 0xb72d39, LOOK.gloss, .015)
    .box(.557, .213, .054, 0, 1.4, 1.426, YELLOW, LOOK.gloss, .022)
  badge(b, 0, 1.466, 1.463)
  for (const e of [-1, 1]) {
    b.box(.073, .461, .066, e * .946, 1.145, -1.746, YELLOW, LOOK.metal, .01, { rx: .686 })
      .box(.059, .236, 1.59, e * .991, 1.289, -.691, DAIRY_BLUE, LOOK.gloss, .022)
      .box(.893, .036, 1.501, e * .451, .57, -.349, COAL, LOOK.metal, .011)
    rack(b, e * .456, .588, -.717)
  }
}

export function milkFloat(s: Site): ThingSpec {
  const body = carPart('milk-float', coachwork)
  const roof = carPart('dairy-canopy', canopy)
  roof.name = 'Dairy canopy'
  body.add(roof)
  for (const e of [-1, 1]) {
    const board = sign(['CLOVER DAIRY'], 1.559, .218, { bg: '#143d76', ink: '#fff8d5', border: '#ffd15b', res: 198 })
    board.position.set(e * 1.023, 1.289, -.691)
    board.rotation.y = e * Math.PI / 2
    body.add(board)
  }
  const top = unsecured()
  top.name = 'Unstrapped pints'
  body.add(top)
  const float = delivery([BAY.x, .016, BAY.z], BAY.yaw, { name: 'Milk float', color: YELLOW, band: DAIRY_BLUE, value: 1800, motor: MOTORS.float, round: true }, body, [
    { kind: 'box', half: [.977, .342, 1.192], at: [0, -.139, -.741] },
    { kind: 'box', half: [.887, .194, 1.095], at: [0, .397, -.717] },
    { kind: 'box', half: [.895, .183, .361], at: [0, .773, .025], massless: true },
    { kind: 'box', half: [.61, .099, .361], at: [0, .689, -.717], massless: true },
    { kind: 'box', half: [.946, .632, .181], at: [0, .703, .601] },
    { kind: 'box', half: [.987, .068, 1.253], at: [0, 1.312, -.656], massless: true },
    ...[-1, 1].map(e => ({ kind: 'box' as const, half: [.038, .558, .04] as const, at: [e * .942, .728, -1.865] as const, massless: true })),
  ])
  float.axles!.roof = 1.636
  for (const e of [-1, 1]) {
    for (const [y, z, foil] of [[.212, -1.457, FOIL], [.212, -.717, DAIRY_BLUE], [.212, .025, FOIL], [.588, .025, DAIRY_BLUE]] as const) {
      const tray = crate(foil)
      tray.position.set(e * .456, y, z)
      body.add(tray)
      float.axles!.cargo.push(tray)
    }
  }
  const window = { at: [0, .946, .581] as const, w: 1.46, h: .502, ry: Math.PI }
  const cab = float.cabin!
  const bottles = spill(s)
  return {
    ...float, cabin: { ...cab, panes: [...cab.panes, window] },
    onStrike: (t, hit) => {
      if (!top.visible || hit.speed < 7.7 || hit.by && hit.by.mass < 5) return 0
      top.visible = false
      float.object!.userData.stir++
      bottles(t)
      return 0
    },
    onReset: () => { top.visible = true; float.object!.userData.stir++ },
  }
}
