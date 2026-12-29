import type { Thing } from '../physics/thing.ts'
import { LOOK } from '../gfx/surface.ts'
import { boulevard } from './boulevard.ts'
import { BORDER, LOOP, newRoad, STUDIO } from './layout.ts'
import { lanes } from './backyards.ts'
import type { Site } from './context.ts'

export const KERB = 0.14
/** The patch of pavement beside the purple hatchback, kept clear on the first frame. */
export const STREET_START = { x: 5.93, z: 38.55, heading: 0.145 }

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
  ['Premium Plaza', -36, 36, -98, -40, 0xdcc3a4],
]
/** Paving, or the kerb round it. The rest is road and grass. */
export const paved = (x: number, z: number): boolean => SLABS.some(([, x0, x1, z0, z1]) => x > x0 - 0.12 && x < x1 + 0.12 && z > z0 - 0.12 && z < z1 + 0.12)

/** Include the full width of the painted asphalt, up to the kerb. */
export const asphalt = (x: number, z: number): boolean =>
  (Math.abs(x) < 5.2 && z > -42 && z < 48) || (z > -12.2 && z < -3.8 && Math.abs(x) < BORDER.end) || newRoad(x, z)

/** Height under a shoe. Let the toe climb the bevel before the whole
 * sole is over it, without moving the physical edge of the pavement. */
export function footing(x: number, z: number): number {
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

/** Roads, pavements, the plaza, and the rest of the world pretending to be further away. */
export function ground(s: Site): Thing {
  const b = s.scenery
  lanes(s)
  boulevard(b)
  const width = STUDIO.rx + 2, depth = STUDIO.rz + 2
  b.box(10.4, 0.1, 90, 0, -0.03, 3, 0x8a8086, LOOK.asphalt, 0)
  b.box(2 * BORDER.end, 0.1, 8.4, 0, -0.029, -8, 0x8a8086, LOOK.asphalt, 0)
  const road = s.add({ name: 'The road', cover: 'street', value: 80, nature: 'fixed', at: [0, -1, STUDIO.z], shapes: [{ kind: 'box', half: [width, 1, depth] }], friction: 0.75, debris: { bit: 'puff', color: [0xb8aca0], n: 3 } })
  for (const [name, x0, x1, z0, z1, color] of SLABS) {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2
    b.box(w, 0.4, d, x, KERB - 0.2, z, color, LOOK.paving, 0.03)
    b.box(w + 0.24, 0.36, d + 0.24, x, KERB - 0.225, z, 0xb5a99f, LOOK.matte, 0.04)
    s.add({ name, cover: 'street', value: 60, nature: 'fixed', at: [x, KERB - 0.25, z], shapes: [{ kind: 'box', half: [w / 2, 0.25, d / 2] }], friction: 0.7, debris: { bit: 'puff', color: [0xd9c8b0], n: 3 } })
  }
  b.cyl(11, 11, 0.06, 0, KERB + 0.02, -62, 0xc99f82, LOOK.cobbles, 48)
  b.ring(11, 0.14, 0, KERB + 0.02, -62, 0xa9826c, LOOK.matte, { rx: Math.PI / 2, s: [1, 1, 0.5] }, 56)

  // paint on the road
  const white = 0xe2ddd0
  for (let z = 42; z > 0; z -= 4) b.box(0.16, 0.02, 2, 0, 0.03, z, white, LOOK.matte, 0)
  for (let x = -118; x < 118; x += 4) if (Math.abs(x) > 8 && Math.abs(Math.abs(x) - LOOP.x) > 6) b.box(2, 0.02, 0.14, x, 0.03, -8, white, LOOK.matte, 0)
  for (let i = -5; i <= 5; i++) {
    b.box(0.5, 0.02, 2.4, i * 0.92, 0.031, -2, white, LOOK.matte, 0)
    b.box(0.5, 0.02, 2.4, i * 0.92, 0.031, 31, white, LOOK.matte, 0)
  }
  // and over the side street, where people have always crossed
  for (const e of [-1, 1]) for (let i = -4; i <= 4; i++) b.box(2.4, 0.02, 0.5, e * 6.6, 0.031, -8 + i * 0.92, white, LOOK.matte, 0)
  for (const z of [-7.2, -8.8]) b.box(BORDER.portal * 2, 0.03, 0.09, 0, 0.032, z, 0x8a8790, LOOK.metal, 0)
  return road
}
