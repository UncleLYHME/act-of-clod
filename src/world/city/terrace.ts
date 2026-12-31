import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { TREADS, UNDERFOOT } from '../../physics/physics.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'

const rise = .438, depth = 1.29, front = 4.54
const point = (r: number, a: number) => new Vector3(Math.sin(a) * r, 0, Math.cos(a) * r)
const horizontal = [0, 1, 2, 0, 2, 3, 4, 7, 6, 4, 6, 5], vertical: number[] = []
for (let a = 0; a < 4; a++) {
  const b = (a + 1) % 4
  vertical.push(a, a + 4, b, b, a + 4, b + 4)
}

/** The tread, brickwork and collider share the chords, including the
 * narrow inside edge of each step. No overlapping boxes at the corners. */
function wedge(b: Batch, shapes: Shape[], a: number, c: number, r: number, d: number, height: number, stair: boolean) {
  const lower = [point(r, a), point(r, c), point(r + d, c), point(r + d, a)]
  const points = [...lower, ...lower.map(p => p.clone().setY(height))]
  shapes.push({ kind: 'hull', points })
  for (const face of [horizontal, vertical]) {
    const data = new Float32BufferAttribute(face.flatMap(i => points[i]!.toArray()), 3)
    const geo = new BufferGeometry().setAttribute('position', data)
    geo.computeVertexNormals()
    b.put(geo, stair ? 0xc88865 : 0xae5c42, face === horizontal ? LOOK.setts : LOOK.brick, 0, 0, 0)
  }
  const ry = (a + c) / 2, half = (c - a) / 2
  const p = point((r + .062) * Math.cos(half), ry)
  b.box(2 * (r + .06) * Math.sin(half), .068, .135, p.x, height - .031, p.z,
    stair ? 0xf5d49c : 0xe09869, LOOK.brick, 0, { ry })
}

// Vehicles and loose props meet the nine real edges. The walking
// capsule follows a continuous slope and Stride plants shoes on the steps.
function aisle(side: number): Shape {
  const count = 9, up = rise / 3, going = depth / 3
  const vertices: number[] = [], indices: number[] = []
  const ring = (r: number, y: number) => {
    for (const i of [-1, 0, 1]) vertices.push(...point(r, (side * 7 + i) * .129).setY(y).toArray())
  }
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d)
  ring(front - .7 * going, -.2 * up)
  ring(front + (count - .5) * going, count * up)
  ring(front + count * going, count * up)
  ring(front + count * going, -.17)
  for (const i of [0, 1]) {
    for (const a of [i, i + 3, i + 6]) quad(a, a + 3, a + 4, a + 1)
    quad(i + 9, i, i + 1, i + 10)
  }
  quad(0, 9, 6, 3)
  quad(2, 5, 8, 11)
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3)).setIndex(indices)
  return { kind: 'mesh', geometry, smooth: true, treads: { up, count, bottom: 0, lip: up / 2 + .003 } }
}

export function terraces(s: Site, x: number, z: number) {
  const b = s.scenery, shapes: Shape[] = [], steps: Shape[] = []
  const places: { p: Vector3; yaw: number }[] = []
  b.at(x, 0, z, 0, () => {
    for (const e of [-1, 1]) for (let i = 0; i < 10; ++i) {
      const a = (e > 0 ? i + 2 : -i - 3) * .129, c = a + .129, angle = (a + c) / 2
      for (let row = 0; row < 3; ++row) {
        const r = front + row * depth
        if (i === 4 || i === 5) {
          for (let j = 0; j < 3; ++j) wedge(b, steps, a, c, r + j * depth / 3, depth / 3, rise * (row + (j + 1) / 3), true)
        } else {
          const y = (row + 1) * rise
          wedge(b, shapes, a, c, r, depth, y, false)
          places.push({ p: point(r + .175, angle).setY(y + .009), yaw: angle + Math.PI })
        }
      }
    }
  })
  const ramp = s.add({ name: 'Terrace stairs', nature: 'fixed', value: 0, at: [x, 0, z], cover: 'street', stairs: true,
    groups: UNDERFOOT, shapes: [aisle(-1), aisle(1)] })
  for (const collider of ramp.colliders) collider.setSolverGroups(0)
  s.add({ name: 'Brick steps', nature: 'fixed', value: 0, at: [x, 0, z], cover: 'street', groups: TREADS, shapes: steps })
  const seats = s.add({ name: 'Brick terraces', onKnock: t => { t.knocked = false }, nature: 'fixed', value: 2600, at: [x, 0, z], cover: 'street', shapes })
  for (const { p, yaw } of places) s.fixtures.add(seats, 'seat', p.x, p.y, p.z).yaw = yaw
  return seats
}
