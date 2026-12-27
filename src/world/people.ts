import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { KERB } from './ground.ts'
import type { Site } from './context.ts'

/** Ten skittles on strike. They want better odds. */
export function picket(s: Site, cx: number, cz: number): Thing[] {
  const out: Thing[] = []
  for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) {
    const x = cx + (i - row / 2) * 1.35, z = cz - row * 1.2, tilt = ((row * 7 + i * 3) % 5) * 0.06 - 0.12
    out.push(s.add({
      name: 'Striking skittle', cover: 'people', value: 360, nature: 'loose', at: [x, KERB + 0.95, z], ry: tilt, mass: 9, friction: 0.6,
      shapes: [{ kind: 'post', r: 0.3, h: 1.2, at: [0, -0.35, 0] }, { kind: 'ball', r: 0.24, at: [0, 0.6, 0] }, { kind: 'box', half: [0.36, 0.23, 0.03], at: [0.38, 1.2, 0.1], massless: true }],
      debris: { bit: 'star', color: [0xf2c23a, 0xcf3a2f], n: 6 },
      object: prototype(`skittle${(row + i) % 2}`, (b) => {
        b.spin([[0, -0.95], [0.22, -0.94], [0.3, -0.6], [0.34, -0.3], [0.27, 0.05], [0.17, 0.3], [0.17, 0.4], [0.24, 0.6], [0.2, 0.8], [0.09, 0.9], [0, 0.91]], 0, 0, 0, 0xefe6d2, LOOK.gloss, 20)
        for (const [y, r] of [[0.3, 0.176], [0.4, 0.176]] as const) b.ring(r, 0.022, 0, y, 0, 0xcf3a2f, LOOK.gloss, { rx: Math.PI / 2 })
        for (const e of [-1, 1]) {
          b.ball(0.05, e * 0.085, 0.64, 0.2, 0x1d1b2b, LOOK.gloss, { s: [0.8, 1.2, 0.5] })
          b.box(0.12, 0.03, 0.03, e * 0.09, 0.74, 0.2, 0x5a3420, LOOK.matte, 0.01, { rz: -e * 0.4 })
        }
        b.ball(0.05, 0, 0.53, 0.215, 0x7a2a2a, LOOK.matte, { s: [1, 0.7, 0.5] })
        b.cyl(0.02, 0.02, 1.5, 0.38, 0.35, 0.1, 0xb87a44, LOOK.wood, 6)
        b.pipe([[0.26, 0.05, 0.05], [0.33, 0.02, 0.1], [0.38, 0.06, 0.1]], 0.045, 0xefe6d2, LOOK.gloss, 5)
        b.box(0.72, 0.46, 0.04, 0.38, 1.2, 0.1, (row + i) % 2 ? 0xf2c23a : 0xf5efe0, LOOK.matte, 0.02, { rz: 0.07 })
        for (let k = 0; k < 3; k++) b.box(0.5 - (k % 2) * 0.16, 0.055, 0.01, 0.38, 1.31 - k * 0.11, 0.126, 0xcf3a2f, LOOK.matte, 0, { rz: 0.07 })
      }),
    }))
  }
  return out
}
