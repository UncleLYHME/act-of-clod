import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { jamb } from './car-door.ts'
import { flasher, reversing } from './cars/signals.ts'
import { underbody } from './cars/underbody.ts'
import { distance } from './cars/views.ts'
import { plate } from './cars/covers.ts'

export const TRIM = 0x262839
const SILVER = 0xcdd4d5, RUBBER = 0x242331

/** Sections of a pressed panel, working from the tail towards the nose. */
type Station = readonly [z: number, halfWidth: number, top: number, skirt: number]
function shell(sections: Station[], view: number, well = false): THREE.BufferGeometry {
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
    // Drop the centre of the stamping below the removable skin.
    // Leave a lip on the wing and a short return above the wheel.
    const recess = well && (z < 0 || z > .976 && z < 1.718)
    const rim = z < 0 ? .421 : Math.min(.594, w - .124)
    const deck = z < 0 ? Math.max(low + .016, -.111) : Math.max(low + .011, .011)
    const span = depth - 2 * bevel
    const side = view === 2 ? [curve[0], curve[2], curve[4], curve[6], curve[12]]
      : view ? [curve[0], curve[1], curve[3], curve[4], curve[5], curve[7], curve[12]]
        : [curve[0], ...[.25, .5, .75].map(k => [(w - .09) * k, low - .01 * (1 - k)] as const),
          ...curve.slice(1, 4), [w, low + bevel + span * .35], [w, low + bevel + span * .68], ...curve.slice(4)] as const
    const outline = well ? [
      ...side.slice(0, view === 2 ? 4 : view ? 5 : -6),
      [rim, top], [rim - .044, recess ? deck : top], [0, recess ? deck : top + .006],
    ] as const : side
    count = 2 * (outline.length - 1)
    const start = xyz.length / 3
    for (const [x, y] of outline) xyz.push(x, y, z)
    for (const [x, y] of outline.slice(1, -1).reverse()) xyz.push(-x, y, z)
    if (start === 0) continue
    for (let j = 0; j < count; j++) {
      const a = start + j, b = start + (j + 1) % count
      faces.push(a - count, b - count, a, b - count, b, a)
    }
  }
  // Duplicate the end rings so the bumper faces don't round the corners of the wings.
  for (const end of [0, sections.length - 1]) {
    let start = xyz.length / 3
    xyz.push(...xyz.slice(end * 3 * count, (end + 1) * 3 * count))
    // Keep a front or rear blow local to the metal behind it. A single
    // fan pulled the entire grille flat between the wings.
    const [z, , top, low] = sections[end]!
    if (!view && Math.abs(z) > 1.7) {
      const rim = start, centre = well && z < 0 ? low + .052 : (top + low) / 2
      for (const k of [.76, .52, .28]) {
        const ring = xyz.length / 3
        for (let j = 0; j < count; j++) {
          const v = (rim + j) * 3
          xyz.push(xyz[v]! * k, centre + (xyz[v + 1]! - centre) * k, z)
          const n = (j + 1) % count, a = end ? j : n, b = end ? n : j
          faces.push(start + a, start + b, ring + a, start + b, ring + b, ring + a)
        }
        start = ring
      }
    }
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
  // Follow the wheel lips and the short van nose exactly. On a van
  // the panel between the arches also has to bend with its long trim.
  if (!view) for (let i = stations.length - 1; i > 0; i--) {
    const a = stations[i - 1]!, b = stations[i]!
    const side = truck && a[0] < 0 && b[0] > 0
    if (!side && a[0] < (truck ? 1.6 : .94) && b[0] > -1.39) continue
    const cuts = Math.ceil((b[0] - a[0]) / (side ? .148 : truck ? .044 : .062))
    for (let n = 1; n < cuts; n++) {
      const at = (j: number) => THREE.MathUtils.lerp(a[j]!, b[j]!, n / cuts)
      stations.splice(i + n - 1, 0, [at(0), at(1), at(2), at(3)])
    }
  }
  // Stop the body at each jamb. The van has a step above the wheel
  // arch, while the hatch has a low sill and a recessed footwell.
  const cab = jamb(truck), mid = (cab.front + cab.back) / 2, gap = cab.front - cab.back
  const wing = (z: number, roof: number): Station => [z, width, roof, truck ? sill + Math.sqrt(Math.max(0, r ** 2 - (z - front) ** 2)) : sill]
  const end = jamb(truck, !truck).back
  const lip = truck ? wing(end, top(end)) : [end, width, top(end), sill + Math.sqrt(r ** 2 - (end - rear) ** 2)] as const
  b.put(shell([...stations.filter(([z]) => z < end), lip], view, !truck), paint, LOOK.enamel)
  if (!truck) {
    // The rear door clears the wheel arch. Close off the tyre behind it.
    for (const side of [-1, 1]) {
      b.box(.086, .256, .369, side * .656, -.04, -.899, TRIM, LOOK.rubber, .027)
      b.box(.148, .523, .063, side * .788, .024, cab.back, TRIM, LOOK.rubber, .016)
      b.box(.118, .022, .27, side * .79, cab.low, -.49, SILVER, LOOK.metal, .007)
    }
  }
  b.put(shell([wing(cab.front, top(cab.front)), ...stations.filter(([z]) => z > cab.front)], view, !truck), paint, LOOK.enamel)
  if (truck) {
    const lower: Station[] = stations.filter(([z]) => z > cab.back && z < cab.front).map(([z]) => wing(z, .086))
    b.put(shell([wing(cab.back, .086), ...lower, wing(cab.front, .086)], view), paint, LOOK.enamel)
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
      b.box(.564, .375, .116, u, .172, z - .015, painted, LOOK.enamel, .046)
    }
    return
  }
  if (truck) return
  if (distance(b)) {
    b.box(.79, .168, .04, 0, y - .017, z, TRIM, LOOK.rubber, 0)
    for (const h of [-.063, 0, .062]) b.box(.738, .015, .021, 0, y + h - .017, z + .024, h ? SILVER : 0x586475, LOOK.metal, 0)
  } else {
    b.put(new THREE.BoxGeometry(.79, .168, .04, 10, 2), TRIM, LOOK.rubber, 0, y - .017, z)
    for (const h of [-.063, 0, .062]) {
      b.put(new THREE.BoxGeometry(.738, .015, .021, 10), h ? SILVER : 0x586475, LOOK.metal, 0, y + h - .017, z + .024)
    }
  }
  b.ring(0.064, 0.013, 0, y - 0.01, z + 0.05, 0xe9b750, LOOK.metal, {}, 12)
}

export function tail(b: Batch, truck: boolean, tag: string, electric = false): void {
  const z = truck ? -1.92 : -1.74, x = truck ? 0.795 : 0.63, y = truck ? 0.188 : 0.077
  if (truck) plate(b, tag, y - .1, z)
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
