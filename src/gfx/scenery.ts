import type { Batch } from './batch.ts'
import { bounds } from './bounds.ts'
import { Roll } from './roll.ts'
import { surface } from './surface.ts'

/** The roads, paving, tree grates and fixed landmarks all share a
 * material and never move. Let the camera and sun each skip sections
 * out of view, then join adjacent visible sections back into one draw. */
export function scenery(batch: Batch, name = 'Fixed scenery', cracked = true): Roll {
  const sections = batch.sections(18, 108)
  let vertices = 0, indices = 0
  for (const g of sections) {
    vertices += g.getAttribute('position').count
    indices += g.index!.count
  }
  const mesh = new Roll(sections.length, vertices, indices, surface(cracked))
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  for (const g of sections) mesh.addInstance(mesh.addGeometry(bounds(g)))
  mesh.join(0, sections.length)
  return mesh
}
