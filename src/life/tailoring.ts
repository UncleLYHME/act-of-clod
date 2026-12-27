import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

const CREAM = 0xf4eddb, COAL = 0x382d41
const seams = [
  [.301, -.506], [.29, -.433], [.282, -.36], [.272, -.247], [.268, -.12],
  [.266, .012], [.239, .144], [.228, .196], [.132, .301],
] as const

/** Each button sits on a ring of the same coat. Both follow the same
 * fit when the shader cuts the coat for a different build. */
export function overcoat(b: Batch): void {
  // Cut separate panels, with a vent under the buttons and at the back.
  // The opening gives each knee its own hem to lift.
  for (const side of [-1, 1]) {
    const panel = new THREE.LatheGeometry(seams.map(([r, y]) => new THREE.Vector2(r, y)), 10, side < 0 ? Math.PI : 0, Math.PI)
    const p = panel.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const vent = Math.max(0, -.35 - p.getY(i)) * Math.max(0, 1 - Math.abs(p.getX(i)) * 6)
      p.setX(i, p.getX(i) + side * vent * (p.getZ(i) > 0 ? .41 : .18))
      p.setY(i, p.getY(i) + vent * (p.getZ(i) > 0 ? .31 : .09))
    }
    panel.computeVertexNormals()
    b.put(panel, CREAM, LOOK.matte, 0, 0, 0, { s: [1, 1, .86] })
  }
}

export function fastenings(b: Batch): void {
  for (const [r, y] of seams.slice(3, 7)) {
    b.cyl(.022, .022, .012, 0, y, r * .86 + .004, COAL, LOOK.paint, 8, { rx: Math.PI / 2 })
    b.cyl(.011, .011, .006, 0, y, r * .86 + .012, 0xe5b367, LOOK.metal, 6, { rx: Math.PI / 2 })
  }
  b.cyl(.133, .162, .07, 0, .294, 0, COAL, LOOK.matte, 12)
  for (const side of [-1, 1]) {
    b.box(.133, .041, .067, side * .072, .251, .123, COAL, LOOK.matte, .013, { rz: -side * .44, ry: side * .32 })
    b.box(.136, .018, .013, side * .185, -.214, .17, COAL, LOOK.matte, 0, { rz: side * .5, ry: side * .68 })
  }
}

/** Pleats open below the belt. Use a common waist for every panel so
 * the contrasting band remains solid as the fabric moves. */
export function skirt(b: Batch): void {
  const rings = [[.37, -.548], [.333, -.448], [.302, -.343], [.272, -.21], [.255, -.18]]
  const fabric = new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r, y)), 32)
  const p = fabric.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const crease = (Math.floor(i / rings.length) % 2) * Math.max(0, -.25 - p.getY(i))
    p.setXYZ(i, p.getX(i) * (1 - .23 * crease), p.getY(i) + .029 * crease, p.getZ(i) * (1 - .23 * crease))
  }
  fabric.computeVertexNormals()
  b.put(fabric, CREAM, LOOK.matte, 0, 0, 0, { s: [1, 1, .92] })
}

export function sash(b: Batch): void {
  const belt = new THREE.CylinderGeometry(.264, .281, .057, 20)
  const p = belt.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getY(i) > 0 ? .82 : .925))
  belt.computeVertexNormals()
  b.put(belt, CREAM, LOOK.matte, 0, -.18, 0)
}

/** A tie lies against the shirt from the knot to its pointed end. */
export function tie(b: Batch): void {
  const red = 0x9d2940
  const edge = [[.051, .243, .166], [.032, .197, .185], [.029, .15, .194],
    [.038, .02, .214], [.046, -.081, .218], [.048, -.14, .22], [.002, -.184, .219]] as const
  const strip = new THREE.PlaneGeometry(1, 1, 1, edge.length - 1), p = strip.getAttribute('position')
  edge.forEach(([r, y, z], i) => {
    p.setXYZ(2 * i, -r, y, z)
    p.setXYZ(2 * i + 1, r, y, z)
  })
  strip.computeVertexNormals()
  b.put(strip, red, LOOK.matte)
  b.box(.086, .062, .04, 0, .244, .165, red, LOOK.matte, .008, { rx: -.26 })
  for (const e of [-1, 1]) b.box(.11, .05, .035, e * .06, .281, .135, CREAM, LOOK.matte, .008, { rz: e * .5 })
}
