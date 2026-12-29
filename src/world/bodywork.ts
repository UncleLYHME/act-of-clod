import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { jamb } from './car-door.ts'
import { flasher, reversing } from './cars/signals.ts'
import { underbody } from './cars/underbody.ts'
import { distance } from './cars/views.ts'
import { registration } from './plates.ts'

export const TRIM = 0x262839
const SILVER = 0xcdd4d5, RUBBER = 0x242331

/** Sections of a pressed panel, working from the tail towards the nose. */
type Station = readonly [z: number, halfWidth: number, top: number, skirt: number]
function shell(sections: Station[], view: number): THREE.BufferGeometry {
  const xyz: number[] = [], faces: number[] = []
  let count = 0
  for (const [z, w, top, low] of sections) {
    const depth = top - low, bevel = Math.min(0.12, depth * 0.24)
    const curve = [
      [0, low - 0.01], [w - 0.09, low], [w - 0.035, low + 0.032], [w, low + bevel],
      [w, top - bevel], [w - 0.022, top - bevel * 0.48], [w - 0.072, top - bevel * 0.1],
      [w - .16, top], [(w - .16) * .8, top + .005], [(w - .16) * .6, top + .01],
      [(w - .16) * .4, top + .015], [(w - .16) * .2, top + .02], [0, top + .025],
    ] as const
    const side = view === 2 ? [curve[0], curve[2], curve[4], curve[6], curve[12]]
      : view ? [curve[0], curve[1], curve[3], curve[4], curve[5], curve[7], curve[12]] : curve
    count = 2 * (side.length - 1)
    const start = xyz.length / 3
    for (const [x, y] of side) xyz.push(x, y, z)
    for (const [x, y] of side.slice(1, -1).reverse()) xyz.push(-x, y, z)
    if (start === 0) continue
    for (let j = 0; j < count; j++) {
      const a = start + j, b = start + (j + 1) % count
      faces.push(a - count, b - count, a, b - count, b, a)
    }
  }
  // Duplicate the end rings so the bumper faces don't round the corners of the wings.
  for (const end of [0, sections.length - 1]) {
    const start = xyz.length / 3
    xyz.push(...xyz.slice(end * 3 * count, (end + 1) * 3 * count))
    for (let i = 1; i + 1 < count; i++) {
      if (end) faces.push(start, start + i, start + i + 1)
      else faces.push(start, start + i + 1, start + i)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

/** Body and wheel wells share the same arc. The gap above a tyre stays open even in profile. */
export function wings(b: Batch, paint: number, truck: boolean, flatbed = false): void {
  const view = distance(b), spokes = view === 2 ? 6 : view ? 8 : 12
  const width = truck ? 0.97 : 0.88, sill = truck ? -0.415 : -0.31, r = truck ? 0.445 : 0.406
  const rear = truck ? -1.25 : -1.08, front = truck ? 1.25 : 1.12
  const top = (z: number): number => flatbed && z < .82 ? .132 : truck ? 0.63 - Math.max(0, z - 1.46) * 0.22
    : 0.31 - Math.max(0, z - 0.93) * 0.15 - Math.max(0, -z - 1.38) * 0.14
  const back = truck ? -1.92 : -1.74, nose = truck ? 1.985 : 1.785
  const stations: Station[] = [[back, width - 0.12, top(back) - 0.05, sill + 0.05], [back + 0.08, width - 0.03, top(back + 0.08), sill]]
  for (const z of [rear, front]) {
    const arc: [number, number, number][] = []
    for (let i = 0; i <= spokes; i++) {
      const a = Math.PI * i / spokes, at = z - Math.cos(a) * r, y = sill + Math.sin(a) * r
      stations.push([at, width, top(at), y])
      arc.push([width - 0.01, y + 0.018, at])
    }
    for (const side of [-1, 1]) {
      if (!view) b.pipe(arc.map(([x, y, at]) => [x * side, y, at]), 0.029, RUBBER, LOOK.rubber, 12)
      b.box(0.095, r + 0.05, r * 2.02, side * (width - 0.238), sill + r * 0.5, z, RUBBER, LOOK.rubber, 0)
    }
  }
  stations.push([nose - 0.12, width - 0.036, top(nose - 0.12), sill + 0.01], [nose, width - 0.164, top(nose) - 0.078, sill + 0.08])
  // Stop the body at each jamb. The van has a step above the wheel
  // arch, while the hatch has a low sill and a recessed footwell.
  const cab = jamb(truck), mid = (cab.front + cab.back) / 2, gap = cab.front - cab.back
  const wing = (z: number, roof: number): Station => [z, width, roof, truck ? sill + Math.sqrt(Math.max(0, r ** 2 - (z - front) ** 2)) : sill]
  b.put(shell([...stations.filter(([z]) => z < cab.back), wing(cab.back, top(cab.back))], view), paint, LOOK.gloss)
  b.put(shell([wing(cab.front, top(cab.front)), ...stations.filter(([z]) => z > cab.front)], view), paint, LOOK.gloss)
  if (truck) {
    const lower: Station[] = stations.filter(([z]) => z > cab.back && z < cab.front).map(([z]) => wing(z, .086))
    b.put(shell([wing(cab.back, .086), ...lower, wing(cab.front, .086)], view), paint, LOOK.gloss)
  }
  b.box(width * 1.48, .075, 3.32, 0, sill + .04, 0, TRIM, LOOK.rubber, .024)
  b.box(width * 2, .096, front - rear - 2 * r, 0, sill, 0, TRIM, LOOK.rubber, .025)
  if (!view) b.at(0, sill - .048, 0, 0, () => underbody(b, truck, flatbed, rear, front))
  b.box(2 * width - .08, .059, gap + .014, 0, cab.low - .033, mid, TRIM, LOOK.rubber, .014)
  for (const side of [-1, 1]) {
    b.box(.118, .022, gap - .12, side * (width - .09), cab.low, mid, SILVER, LOOK.metal, .008)
    for (const z of [cab.back, cab.front]) {
      b.box(.14, cab.high - cab.low - .052, .018, side * (width - .088), (cab.low + cab.high) / 2, z, TRIM, LOOK.rubber, .006)
    }
  }
}

/** Deep headlamp housings, a louvred grille, reflectors and a small enamel badge. */
export function nose(b: Batch, truck: boolean, painted?: number): void {
  const z = truck ? 1.985 : 1.785, y = truck ? 0.24 : 0.015
  for (const e of [-1, 1]) flasher(b, e, true, truck, painted !== undefined, false)
  if (painted !== undefined) {
    // Recessed round lamps on the milk float.
    for (const e of [-1, 1]) {
      const u = e * .596
      b.box(.564, .375, .116, u, .172, z - .015, painted, LOOK.gloss, .046)
    }
    return
  }
  b.box(0.79, 0.168, 0.04, 0, y - 0.017, z, TRIM, LOOK.rubber, 0.028)
  for (const h of [-0.063, 0, 0.062]) b.box(0.738, 0.015, 0.021, 0, y + h - 0.017, z + 0.024, h ? SILVER : 0x586475, LOOK.metal, 0)
  b.ring(0.064, 0.013, 0, y - 0.01, z + 0.05, 0xe9b750, LOOK.metal, {}, 12)
}

export function tail(b: Batch, truck: boolean, tag: string, electric = false): void {
  const z = truck ? -1.92 : -1.74, x = truck ? 0.795 : 0.63, y = truck ? 0.188 : 0.077
  b.box(0.596, 0.171, 0.047, 0, y - 0.1, z, TRIM, LOOK.rubber, 0.026)
  b.box(0.5, 0.12, 0.042, 0, y - 0.1, z - 0.028, 0xffce43, LOOK.paint, 0.01)
  if (!distance(b)) registration(b, tag, y - 0.1, z - 0.049)
  if (!truck) {
    b.box(0.82, 0.012, 0.011, 0, -0.127, z - 0.003, TRIM, LOOK.matte, 0)
    b.box(0.31, 0.029, 0.043, 0, 0.078, z - 0.019, SILVER, LOOK.metal, 0.009)
    for (const e of [-1, 1]) {
      b.box(0.013, 0.335, 0.011, e * 0.449, 0.037, z - 0.003, TRIM, LOOK.matte, 0, { rz: -e * 0.244 })
    }
  }
  for (const e of [-1, 1]) {
    b.box(0.252, truck ? 0.43 : 0.226, 0.118, e * x, y, z + 0.013, 0x521f32, LOOK.gloss, 0.05)
    b.box(0.206, truck ? 0.29 : 0.12, 0.059, e * x, y + 0.03, z - 0.03, 0x9d1724, LOOK.gloss, 0.023)
    flasher(b, e, false, truck, false, false)
    reversing(b, e, truck, false)
  }
  if (electric) return
  b.cyl(0.058, 0.058, 0.19, 0.524, truck ? -0.48 : -0.343, z - 0.025, 0x6e7782, LOOK.metal, 10, { rx: Math.PI / 2 })
  b.cyl(0.043, 0.043, 0.02, 0.524, truck ? -0.48 : -0.343, z - 0.12, TRIM, LOOK.rubber, 10, { rx: Math.PI / 2 })
}
