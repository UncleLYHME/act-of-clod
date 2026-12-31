import { Vector3 } from 'three'
import type { Shape, Thing } from '../physics/thing.ts'
import { LOOK } from '../gfx/surface.ts'
import { deckAt } from './city/avenues.ts'
import { terrain } from './city/terrain.ts'
import { DEPTH, LENGTH } from './city/extent.ts'
import { boulevard } from './boulevard.ts'
import { BAKERY_ZEBRA, BORDER, LOOP, newRoad, STUDIO } from './layout.ts'
import { lanes } from './backyards.ts'
import { bevel, PAVEMENT_SOLVER } from './cars/kerb.ts'
import type { Site } from './context.ts'

export const KERB = 0.14
const PLAZA_EDGE = -40, APRON = 1.12
/** Start by the purple hatchback’s driver handle, clear of the rear door. */
export const STREET_START = { x: 5.93, z: 38.12, heading: 0.145 }

type Slab = readonly [name: string, x0: number, x1: number, z0: number, z1: number, color: number]
/** Everything that is paved. */
const SLABS: readonly Slab[] = [
  ...([-1, 1] as const).flatMap((e): Slab[] => {
    const lo = (a: number, c: number): [number, number] => (e < 0 ? [-c, -a] : [a, c])
    return [
      ['The pavement', ...lo(5, 24), -3.9, 47, 0xcfb9a2], ['The pavement', ...lo(5, 24), -40, -12.1, 0xcfb9a2],
      ['The far pavement', ...lo(24, 75), -40, -12.1, 0xc4b09c], ['The far pavement', ...lo(24, 75), -3.9, 0, 0xc4b09c],
    ]
  }),
  ['Premium Plaza', -36, 36, -98, PLAZA_EDGE, 0xdcc3a4],
]
/** Paving, or the kerb round it. The rest is road and grass. */
export const paved = (x: number, z: number): boolean => SLABS.some(([, x0, x1, z0, z1]) => x > x0 - 0.12 && x < x1 + 0.12 && z > z0 - 0.12 && z < z1 + 0.12)

/** Include the full width of the painted asphalt, up to the kerb. */
export const asphalt = (x: number, z: number): boolean =>
  (Math.abs(x) < 5.2 && z > -42 && z < 48) || (z > -12.2 && z < -3.8 && Math.abs(x) < BORDER.end) || newRoad(x, z)

/** The paving disappears under the painted road at the foot of the slope. */
export function apronHeight(x: number, z: number): number | undefined {
  if (z > PLAZA_EDGE && z < PLAZA_EDGE + APRON && Math.abs(x) < 5)
    return Math.max(.02, KERB * (1 - (z - PLAZA_EDGE) / APRON))
}

/** Height under a shoe. Let the toe climb the bevel before the whole
 * sole is over it, without moving the physical edge of the pavement. */
export function footing(x: number, z: number, y = Infinity): number {
  if (x > 107) return terrain(x, z) + deckAt(x, z, y) + (asphalt(x, z) ? .02 : 0)
  const slope = apronHeight(x, z)
  if (slope !== undefined) return slope
  const base = asphalt(x, z) ? .02 : 0
  if (z < -50 && x * x + (z + 62) ** 2 < 121) return .19
  let edge = -.24
  for (const [, x0, x1, z0, z1] of SLABS) {
    if (x < x0 + edge || x > x1 - edge || z < z0 + edge || z > z1 - edge) continue
    edge = Math.min(x - x0, x1 - x, z - z0, z1 - z)
    if (edge >= -.04) return KERB
  }
  const t = (edge + .24) / .2
  return base + (KERB - base) * t * t * (3 - 2 * t)
}

/** The broad stone entry from Excess Avenue. One continuous slope
 * under all the joints, including the path taken on foot. */
function plazaApron(s: Site, w: number, d: number): Shape {
  const rx = Math.atan(KERB / APRON), length = Math.hypot(APRON, KERB)
  const y = KERB / 2 - .1 * Math.cos(rx), z = PLAZA_EDGE + APRON / 2 - .1 * Math.sin(rx)
  const b = s.scenery
  b.box(10, .2, length, 0, y, z, 0xc9b39d, LOOK.paving, 0, { rx })
  for (let i = -3; i <= 3; i++)
    b.box(.016, .006, length - .02, i * 1.25, KERB / 2, PLAZA_EDGE + APRON / 2, 0x928379, LOOK.matte, 0, { rx })
  // Extend the plaza itself down to the road. A second shape with a
  // back edge here would catch wheels coming off the plaza at speed.
  return { kind: 'hull', points: [-w / 2, w / 2].flatMap(x => [
    new Vector3(x, -.25, -d / 2), new Vector3(x, .25, -d / 2),
    new Vector3(x, .25, d / 2), new Vector3(x, .25 - KERB, d / 2 + APRON),
    new Vector3(x, -.25, d / 2 + APRON),
  ]) }
}

/** Roads, pavements, the plaza, and the rest of the world pretending to be further away. */
export function ground(s: Site): Thing {
  const b = s.scenery
  lanes(s)
  boulevard(b)
  const width = STUDIO.rx + 2 + LENGTH / 2, depth = DEPTH + 2
  b.box(10.4, 0.1, 90, 0, -0.03, 3, 0x8a8086, LOOK.asphalt, 0)
  b.box(2 * BORDER.end, 0.1, 8.4, 0, -0.029, -8, 0x8a8086, LOOK.asphalt, 0)
  const road = s.add({ name: 'The road', cover: 'street', value: 80, nature: 'fixed', at: [0, -1, STUDIO.z], shapes: [{ kind: 'box', half: [width, 1, depth], at: [LENGTH / 2, 0, 0] }], friction: 0.75, debris: { bit: 'puff', color: [0xb8aca0], n: 3 } })
  for (const [name, x0, x1, z0, z1, color] of SLABS) {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2
    b.box(w, 0.4, d, x, KERB - 0.2, z, color, LOOK.paving, 0.03)
    b.box(w + 0.24, 0.36, d + 0.24, x, KERB - 0.225, z, 0xb5a99f, LOOK.matte, 0.04)
    const approach = z1 === PLAZA_EDGE
    bevel(s.physics, x, z, w, d, KERB, approach ? APRON : 0)
    const face: Shape = approach ? plazaApron(s, w, d) : { kind: 'box', half: [w / 2, .25, d / 2] }
    const slab = s.add({ name, cover: 'street', value: 60, nature: 'fixed', at: [x, KERB - 0.25, z], shapes: [face], friction: 0.7, debris: { bit: 'puff', color: [0xd9c8b0], n: 3 } })
    slab.colliders[0]!.setSolverGroups(PAVEMENT_SOLVER)
  }
  b.cyl(11, 11, 0.06, 0, KERB + 0.02, -62, 0xc99f82, LOOK.cobbles, 48)
  b.ring(11, 0.14, 0, KERB + 0.02, -62, 0xa9826c, LOOK.matte, { rx: Math.PI / 2, s: [1, 1, 0.5] }, 56)

  // paint on the road
  const white = 0xe2ddd0
  for (let z = 42; z > 2; z -= 4) b.box(0.16, 0.02, 2, 0, 0.03, z, white, LOOK.matte, 0)
  // The last dash stops short of the iron cover beside the crossing.
  b.box(.16, .02, 1.03, 0, .03, 1.515, white, LOOK.matte, 0)
  for (let x = -118; x < 118; x += 4) if (Math.abs(x) > 8 && Math.abs(Math.abs(x) - LOOP.x) > 6) b.box(2, 0.02, 0.14, x, 0.03, -8, white, LOOK.matte, 0)
  for (let i = -5; i <= 5; i++) {
    b.box(0.5, 0.02, 2.4, i * 0.92, 0.031, -2, white, LOOK.matte, 0)
    b.box(0.5, 0.02, 2.4, i * 0.92, 0.031, BAKERY_ZEBRA, white, LOOK.matte, 0)
  }
  // and over the side street, where people have always crossed
  for (const e of [-1, 1]) for (let i = -4; i <= 4; i++) b.box(2.4, 0.02, 0.5, e * 6.6, 0.031, -8 + i * 0.92, white, LOOK.matte, 0)
  for (const z of [-7.2, -8.8]) b.box(BORDER.portal * 2, 0.03, 0.09, 0, 0.032, z, 0x8a8790, LOOK.metal, 0)
  return road
}
