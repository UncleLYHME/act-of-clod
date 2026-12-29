import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing, ThingSpec } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { CREAM, NAVY } from './cornet.ts'

export const TOP = .799, SEAT = .472, WIDTH = 1.24
const BASE = .42, STRUT = .842, IRON = 0x394248, BRASS = 0xe4a949, DARK = 0x905231
const PLANKS = [0xd89a60, 0xc7894f, 0xd49150, 0xe4a463, 0xd18b4e] as const
const ARC = TAU / 10

/** A triangular panel bows a little between the supporting ribs.
 * Carry the same seam over the edge and into the scalloped valance. */
function panel(skirt: boolean, lining: boolean) {
  const positions: number[] = [], indices: number[] = []
  const steps = 8, rows = skirt ? 1 : 3
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= steps; j++) {
    const t = j / steps, sag = Math.sin(Math.PI * t), a = t * ARC
    const r = skirt ? 1.64 : .05 + i * .53
    const y = (skirt ? 2.37 - i * (.102 + .133 * sag) :
      2.37 + .443 * (1 - (i / 3) ** 1.39)) - .037 * sag * r / 1.64
    positions.push(Math.sin(a) * r, y - BASE, Math.cos(a) * r)
    const k = i * (steps + 1) + j, b = k + steps + 1
    if (i < rows && j < steps) indices.push(k, b, k + 1, b, b + 1, k + 1)
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(lining ? indices.reverse() : indices)
  g.computeVertexNormals()
  return g
}

function parasol(b: Batch, color: number): void {
  b.cyl(.032, .049, 2.03, 0, 1.811 - BASE, 0, DARK, LOOK.wood, 10)
    .cyl(.073, .087, .066, 0, TOP - BASE + .035, 0, IRON, LOOK.metal, 12)
    .cyl(.076, .046, .182, 0, 2.154 - BASE, 0, BRASS, LOOK.metal, 10)
    .cyl(.068, .305, .103, 0, 2.842 - BASE, 0, color, LOOK.paint, 20)
    .ball(.078, 0, 2.919 - BASE, 0, BRASS, LOOK.gloss)
  const outside = [panel(false, false), panel(true, false)]
  const inside = [panel(false, true), panel(true, true)]
  for (let i = 0; i < 10; i++) {
    b.at(0, 0, 0, i * ARC, () => {
      for (const g of outside) b.put(g, i % 2 ? CREAM : color, LOOK.matte)
      for (const g of inside) b.put(g, i % 2 ? 0xffdda7 : color, LOOK.matte)
      b.pipe([[0, 2.754 - BASE, 0], [0, 2.666 - BASE, .622], [0, 2.531 - BASE, 1.1],
        [0, 2.333 - BASE, 1.619]], .017, DARK, LOOK.wood, 7)
        .cyl(.011, .011, .914, 0, 2.399 - BASE, .405, IRON, LOOK.metal, 6, { rx: 1.115 })
        .ball(.037, 0, 2.312 - BASE, 1.637, BRASS, LOOK.metal)
    })
  }
}

function timbers(b: Batch): void {
  for (const [i, shade] of PLANKS.entries())
    b.box(2 * WIDTH, .066, .145, 0, TOP - BASE - .033, (i - 2) * .152, shade, LOOK.wood, 0)
  const end = { rz: Math.PI / 2 }
  for (const e of [-1, 1]) {
    for (const j of [-1, 1]) b.box(2 * WIDTH, .059, .144, 0, SEAT - BASE - .0295,
      e * (.754 + .076 * j), j > 0 ? 0xd49554 : 0xc8894e, LOOK.wood, 0)
    const x = e * STRUT
    b.box(.096, .103, 1.826, x, -.062, 0, DARK, LOOK.wood, 0)
      .box(.132, .086, .723, x, .272, 0, DARK, LOOK.wood, 0)
      .box(.757, .082, .088, .424 * e, .105, 0, 0xad653b, LOOK.wood, 0, { rz: -.456 * e })
    for (const j of [-1, 1]) {
      b.box(.109, .793, .119, x - e * .094, -.063, j * .406, 0xba7744, LOOK.wood, 0, { rx: -j * .499 })
        .box(.127, .043, .165, x - e * .094, -.385, j * .576, IRON, LOOK.metal, 0)
      for (const [y, z] of [[-.062, .407], [.268, .241]] as const)
        b.cyl(.025, .025, .046, x + .055 * e, y, z * j, IRON, LOOK.metal, 6, end)
      b.cyl(.017, .017, .007, x, SEAT - BASE, j * .828, IRON, LOOK.metal, 7)
    }
  }
}

export function table(s: Site, x: number, z: number, ry: number, stripe: number | undefined, onSmack: ThingSpec['onSmack']): Thing {
  const object = prototype('park bench ' + stripe, b => {
    timbers(b)
    if (stripe) parasol(b, stripe)
  })
  const shapes: Shape[] = [{ kind: 'box', half: [WIDTH, .033, .378], at: [0, TOP - BASE - .033, 0] }]
  for (const e of [-1, 1]) {
    shapes.push({ kind: 'box', half: [WIDTH, .03, .147], at: [0, SEAT - BASE - .03, .754 * e] })
    for (const j of [-1, 1])
      shapes.push({ kind: 'box', half: [.081, .391, .061], at: [.768 * e, -.062, j * .406], rx: -j * .499 })
  }
  if (stripe) {
    shapes.push({ kind: 'post', r: .045, h: 1.86, at: [0, 1.31, 0] })
    // The whole fabric roof is a single light contact above the pole.
    const points = [new THREE.Vector3(0, 2.81 - BASE, 0)]
    for (let i = 0; i < 10; i++) points.push(new THREE.Vector3(1.635 * Math.sin(i * ARC), 2.32 - BASE, 1.635 * Math.cos(i * ARC)))
    shapes.push({ kind: 'hull', points })
  }
  return s.add({ name: stripe ? 'Parasol table' : 'Picnic table', nature: 'bolted', cover: 'street',
    at: [x, BASE, z], ry, object, shapes, value: stripe ? 370 : 245, mass: stripe ? 51 : 46,
    grip: 84, bounce: .118, friction: .81, footprint: [2.86, 2.08],
    debris: { bit: 'crumb', color: [DARK, NAVY, PLANKS[1]], n: 9 },
    onSmack, onKnock: t => s.sound.play('clatter', { at: t.body.translation(), k: .74 }) })
}
