import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { makeRng, TAU } from '../core/math.ts'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { bough } from './canopy.ts'

/** Rings follow the bends in a branch, thinning all the way to a single bud.
 * Snow only rests on the upward-facing arc of the thicker limbs. */
export class Wood {
  private readonly verts: number[] = []
  private readonly faces: number[] = []

  grow(path: Vector3[], radii: number[], sides: number, ice = false): void {
    const normal = new Vector3(), across = new Vector3(), up = new Vector3()
    const start = this.verts.length / 3, n = ice ? 5 : sides
    path.forEach((p, j) => {
      const radius = radii[j] ?? 0, row = start + j * n
      normal.subVectors(path[j + 1] ?? p, path[j - 1] ?? p).normalize()
      // Carry the previous cross section around the bend without twisting it.
      if (!j) {
        if (Math.abs(normal.y) > 0.985) up.set(1, 0, 0)
        else up.set(0, 1, 0)
      }
      across.crossVectors(normal, up).normalize()
      up.crossVectors(across, normal)
      if (!radius) this.verts.push(p.x, p.y, p.z)
      for (let i = 0; i < n; i++) {
        const a = ice ? (i - 2) * 0.55 : TAU * i / n
        const r = radius * (ice ? 1.55 - 0.18 * (i - 2) ** 2 : 1)
        const x = r * Math.sin(a), y = r * Math.cos(a)
        if (radius) this.verts.push(p.x + across.x * x + up.x * y, p.y + across.y * x + up.y * y, p.z + across.z * x + up.z * y)
        if (!j || (ice && i === n - 1)) continue
        const next = (i + 1) % n
        this.faces.push(row - n + i, row - n + next, radius ? row + i : row)
        if (radius) this.faces.push(row + i, row - n + next, row + next)
      }
    })
  }

  geometry(): BufferGeometry {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.verts, 3))
    geo.setIndex(this.faces)
    geo.computeVertexNormals()
    return geo
  }
}

export function trunk(b: Batch, size: number): void {
  const wood = new Wood()
  wood.grow([new Vector3(), new Vector3(0.02, 0.32, 0), new Vector3(0.06, 0.69, 0.02), new Vector3(0.09, 1.44, 0.037),
    new Vector3(-0.015, 2.18, 0), new Vector3(-0.056, 2.66, 0), new Vector3(-0.08, 2.95, 0)],
  [0.345, 0.239, 0.186, 0.154, 0.145, 0.17, 0], 9)
  // Small buttress roots emerge from the trunk and taper into the soil.
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6, x = Math.sin(a), z = Math.cos(a)
    const length = .502 + Math.sin(i * 5) * .093
    wood.grow([new Vector3(x * .112, .356, z * .112), new Vector3(x * .279, .112, z * .279),
      new Vector3(x * length, .027, z * length), new Vector3(x * (length + .19), -.026, z * (length + .19))],
    [.092, .101, .04, 0], 5)
  }
  b.put(wood.geometry(), 0x775341, LOOK.wood, 0, 0, 0, { s: size })
}

/** Six spreading boughs and one upright leader follow the fans of leaves.
 * The local seed keeps the same forks when the rest of town changes season. */
export function branches(b: Batch, size: number, kind: number, snow?: number): void {
  const rng = makeRng(837 + kind * 113), wood = new Wood()
  const bud = (p: Vector3, a: number, reach: number, rise: number): Vector3 =>
    new Vector3(p.x + Math.sin(a) * reach, p.y + rise, p.z + Math.cos(a) * reach)
  for (let i = 0; i < 7; i++) {
    const { angle, reach, height } = bough(i, kind), leader = i === 6, a = angle + rng.range(-0.13, 0.13)
    const r = leader ? 0.17 : reach + rng.range(0.19, 0.43), h = height + (leader ? 0.48 : rng.range(0.11, 0.34))
    const root = new Vector3(-0.044, leader ? -0.36 : rng.range(-0.48, -0.17), 0)
    const elbow = bud(root, a + 0.22, r * 0.26, h * 0.29)
    const knee = bud(root, a - 0.06, r * 0.55, h * 0.46)
    const fork = bud(root, a + rng.range(-0.19, 0.19), r * 0.77, h * 0.75)
    const tip = bud(root, a, r * 0.92, h + 0.09)
    const top = bud(tip, a + 0.33, 0.105, rng.range(0.21, 0.41))
    if (!snow || !leader) wood.grow([root, elbow, knee, fork, tip, top], [leader ? 0.143 : 0.104, 0.079, 0.065, 0.044, 0.025, 0], 7, !!snow)
    for (const [j, origin] of [elbow, knee, fork, tip].entries()) {
      const side = (j + i) % 2 ? -1 : 1
      const twist = a + (leader ? j * 2.4 : side * rng.range(0.51, 1.08))
      const len = rng.range(0.38, 0.6) * (1 - j * 0.145)
      const join = bud(origin, twist, len * 0.56, rng.range(0.09, 0.26))
      const split = bud(join, twist + side * 0.34, len * 0.51, rng.range(0.12, 0.32))
      const end = bud(split, twist - 0.12, len * 0.26, rng.range(0.1, 0.245))
      const scale = 1 - j * 0.18
      if (!snow || j < 2) wood.grow([origin, join, split, end], [0.05 * scale, 0.037 * scale, 0.022 * scale, 0], 5, !!snow)
      for (const [k, base] of [join, split].entries()) {
        const angle = twist + side * (k ? 0.94 : -0.93)
        const bend = bud(base, angle, len * 0.36, rng.range(0.063, 0.18))
        const twig = bud(bend, angle + 0.31, len * 0.17, rng.range(0.1, 0.21))
        if (!snow) wood.grow([base, bend, twig], [0.021 * scale, 0.013 * scale, 0], 4)
      }
    }
  }
  b.put(wood.geometry(), snow ?? 0x7a5540, snow ? LOOK.matte : LOOK.wood, 0, 0, 0, { s: size })
}
