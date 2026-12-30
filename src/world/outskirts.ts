import { trampoline } from './inflatables.ts'
import { hay } from './dairy/bale.ts'
import type { Herd } from './dairy/herd.ts'
import { Gardens } from './gardens.ts'
import { APPLES, GARDEN_COWS, GLASSHOUSE, ORCHARD_COWS, PITCH_COWS, TRAMPOLINE } from './layout.ts'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Site } from './context.ts'
import { combustible } from './bangs.ts'
import { Station } from './fuel/station.ts'
import { board } from './signage.ts'
import { cone, type Spot, tree } from './props.ts'

/** Holiday home. Contains gas. */
function caravan(s: Site, [x, z, ry = 0]: Spot, color: number): void {
  s.add(combustible(s, {
    name: 'Static caravan', cover: 'motor', value: 1300, nature: 'loose', at: [x, 1.35, z], ry, mass: 300, bounce: 0.25, friction: 0.6, shapes: [{ kind: 'box', half: [1.15, 1, 2.3], at: [0, 0.1, 0] }, { kind: 'box', half: [0.9, 0.3, 1.2], at: [0, -1.02, 0] }], debris: { bit: 'crumb', color: [0xf0e6d2, color], n: 26 },
    object: prototype(`caravan${color}`, (b) => {
      b.box(2.3, 2, 4.6, 0, 0.1, 0, 0xf0e6d2, LOOK.gloss, 0.3).box(2.34, 0.4, 4.64, 0, -0.35, 0, color, LOOK.paint, 0.1).box(2, 0.2, 4, 0, -0.95, 0, 0x4b4e5e, LOOK.rubber, 0.05)
      for (const e of [-1, 1]) b.box(0.06, 0.75, 1.1, e * 1.14, 0.42, 1.1, 0x26344f, LOOK.gloss, 0.05).cyl(0.36, 0.36, 0.22, e * 0.95, -0.98, 0, 0x2b2c38, LOOK.rubber, 14, { rz: Math.PI / 2 })
      b.box(0.08, 1.6, 0.8, 1.15, 0.05, -0.7, color, LOOK.paint, 0.04).box(1.5, 0.7, 0.06, 0, 0.45, 2.3, 0x26344f, LOOK.gloss, 0.05).cyl(0.2, 0.2, 0.7, 0.5, -0.6, 2.55, 0xcf3a2f, LOOK.gloss, 12).cyl(0.06, 0.06, 0.5, -0.5, 1.3, -1, 0x4b4e5e, LOOK.metal, 8)
    }),
  }, () => undefined))
}

/** What there is between the last street and the end of the set. All of it can be ruined. */
export function outskirts(s: Site, herd: Herd): { gardens: Gardens; station: Station } {
  const gardens = new Gardens(s)
  // gardens behind the avenue
  for (const e of [-1, 1] as const) {
    gardens.shed([e * 29, 41, 0], e < 0 ? 0x5f9a8a : 0xc9704a)
    gardens.shed([e * 50, 16, (-e * Math.PI) / 2], e < 0 ? 0xb87a44 : 0x7f8fb0)
    gardens.greenhouse([e * GLASSHOUSE.x, GLASSHOUSE.z, 0])
    trampoline(s, [e * TRAMPOLINE.x, TRAMPOLINE.z])
    gardens.line([e * 35, 22, 0.3 * e])
    gardens.line([e * 33, 50, -0.2 * e])
    for (const [x, z] of [[27, 17], [46, 26], [45, e > 0 ? 38 : 42], [55, 5], [53, e > 0 ? 26 : 31], [30, 58], [42, 54], [58, 16]] as const) tree(s, [e * x, z], x > 45 ? 1.4 : 1.1)
  }
  for (const at of GARDEN_COWS) herd.add(s, at)
  // the petrol station is next to the condemned hotel, which felt efficient
  const station = new Station(s)
  for (const [i, x, z, ry] of [[0, -48, -18, 0.2], [1, -53, -20, 0.1], [2, -58, -22, 0], [3, -49, -29, 1.2], [4, -57, -31, 1.7]] as const) caravan(s, [x, z, ry], [0x3f8f8a, 0xd9583f, 0xe8b23c, 0x7a5f8f, 0x5f9a4a][i] ?? 0)
  board(s, { name: 'Caravan park sign', lines: ['DUNROAMIN', 'CARAVAN PARK'], w: 4, h: 1.5, bg: '#3f6f5a', ink: '#f6ecd2', at: [-52, 2.4, -14], legs: 1.4 })
  // orchards and hay either side of the plaza, football behind the town hall
  for (const e of [-1, 1] as const) {
    for (const [x, z] of APPLES) tree(s, [e * x, z], 1.4)
    for (const [x, z] of [[56, -56], [57.5, -57.5], [56, -72], [54.6, -70.4], [40, -98]] as const) hay(s, [e * x, z])
    for (const [x, z, ry] of ORCHARD_COWS) herd.add(s, [e * x, z, e * ry])
  }
  for (const at of PITCH_COWS) herd.add(s, at)
  for (let i = 0; i < 9; i++) cone(s, [-12 + i * 3, 65.4 + (i % 2) * 3.4])
  // Keep the cabinet on the strip of roof outside the stair rail.
  s.add({ name: 'Filing cabinet', cover: 'street', value: 260, nature: 'loose', at: [6.73, 15.8, 56.5], ry: -0.3, mass: 40, shapes: [{ kind: 'box', half: [0.25, 0.7, 0.32] }], debris: { bit: 'paper', color: [0xf5efe0], n: 40 }, onKnock: (t) => s.sound.play('paper', { at: t.body.translation() }), object: prototype('cabinet', (b) => { b.box(0.5, 1.4, 0.65, 0, 0, 0, 0x7f8a99, LOOK.paint, 0.03); for (let i = 0; i < 3; i++) b.box(0.42, 0.4, 0.03, 0, -0.44 + i * 0.45, -0.33, 0x98a3b2, LOOK.paint, 0.02) }) })
  return { gardens, station }
}
