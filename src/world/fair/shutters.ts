import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { glass, LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'

const { PI } = Math
const CREAM = 0xffedd1, PAINT = 0xd43338, GOLD = 0xf7af32, RUBBER = 0x213248
const SLIDE = -1.198, Y = 1.114
const panes = glass(.022)
panes.side = THREE.DoubleSide
panes.forceSinglePass = true

/** A light reflection lets the view through while indicating that
 * the cabin has glazing above the waist rail, even on the sides. */
export function windows(first: boolean): THREE.Mesh {
  const frame = new Batch()
  const pane = (width: number, x: number, z: number, ry = 0) =>
    frame.put(new THREE.PlaneGeometry(width, 1.148), 0xb4d6dd, LOOK.gloss, x, 1.635, z, { ry })
  pane(2.715, 0, 1.068)
  if (!first) pane(2.715, 0, -1.068, PI)
  for (const side of [-1, 1]) {
    pane(2.097, side * 1.365, 0, side * PI / 2)
    if (first) pane(.641, side * 1.042, -1.068, PI)
  }
  return new THREE.Mesh(frame.bake(), panes)
}

/** Two sliding doors run just outside the drop bar. The top edges of
 * the clear panes meet without a mullion across the middle of the view. */
export class Shutters {
  private readonly slides: { mesh: THREE.Group; side: number; index: number }[] = []

  constructor(group: THREE.Group, shapes: Shape[]) {
    const rail = new Batch().box(2.82, .089, .119, 0, .009, SLIDE, RUBBER, LOOK.rubber, .018)
      .box(2.806, .029, .078, 0, .051, SLIDE, GOLD, LOOK.metal, .008).mesh()
    group.add(rail)
    for (const side of [-1, 1]) {
      const mesh = new THREE.Group(), b = new Batch()
      b.box(.686, .895, .048, 0, -.596, 0, PAINT, LOOK.gloss, .019)
      b.box(.691, .052, .061, 0, -.878, 0, GOLD, LOOK.metal, .01)
      b.box(.691, .09, .064, 0, -.127, 0, CREAM, LOOK.gloss, .02)
      b.box(.692, .073, .055, 0, 1.047, 0, CREAM, LOOK.gloss, .014)
      b.box(.032, 2.089, .055, side * .329, .012, 0, GOLD, LOOK.metal, .008)
      b.box(.017, .87, .05, -side * .336, -.606, 0, RUBBER, LOOK.rubber, .006)
      b.box(.288, .048, .066, -side * .064, -.28, 0, 0xffda83, LOOK.glow, .004)
      const clear = new Batch().put(new THREE.PlaneGeometry(.67, 1.132), 0xb4d6dd, LOOK.gloss, -side * .012, .469, 0)
      mesh.add(b.mesh(), new THREE.Mesh(clear.bake(), panes))
      const x = side * 1.046
      mesh.position.set(x, Y, SLIDE)
      this.slides.push({ mesh, side, index: shapes.length })
      shapes.push({ kind: 'box', half: [.347, 1.06, .032], at: [x, Y, SLIDE], massless: true })
      group.add(mesh)
    }
  }

  close(shut: number, car: Thing): void {
    for (const { mesh, side, index } of this.slides) {
      mesh.position.x = side * (1.046 - .699 * shut)
      car.colliders[index]!.setTranslationWrtParent(mesh.position)
    }
  }
}
