import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { jamb } from './car-door.ts'
import { registration } from './plates.ts'

export const TRIM = 0x262839
const SILVER = 0xcdd4d5, RUBBER = 0x242331

/** Sections of a pressed panel, working from the tail towards the nose. */
type Station = readonly [z: number, halfWidth: number, top: number, skirt: number]
function shell(sections: Station[]): THREE.BufferGeometry {
  const xyz: number[] = [], faces: number[] = []
  const count = 16
  for (const [z, w, top, low] of sections) {
    const depth = top - low, bevel = Math.min(0.12, depth * 0.24)
    const side = [
      [0, low - 0.01], [w - 0.09, low], [w - 0.035, low + 0.032], [w, low + bevel],
      [w, top - bevel], [w - 0.022, top - bevel * 0.48], [w - 0.072, top - bevel * 0.1],
      [w - 0.16, top], [0, top + 0.025],
    ] as const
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
  const width = truck ? 0.97 : 0.88, sill = truck ? -0.415 : -0.31, r = truck ? 0.445 : 0.406
  const rear = truck ? -1.25 : -1.08, front = truck ? 1.25 : 1.12
  const top = (z: number): number => flatbed && z < .82 ? .132 : truck ? 0.63 - Math.max(0, z - 1.46) * 0.22
    : 0.31 - Math.max(0, z - 0.93) * 0.15 - Math.max(0, -z - 1.38) * 0.14
  const back = truck ? -1.92 : -1.74, nose = truck ? 1.985 : 1.785
  const stations: Station[] = [[back, width - 0.12, top(back) - 0.05, sill + 0.05], [back + 0.08, width - 0.03, top(back + 0.08), sill]]
  for (const z of [rear, front]) {
    const arc: [number, number, number][] = []
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * i / 12, at = z - Math.cos(a) * r, y = sill + Math.sin(a) * r
      stations.push([at, width, top(at), y])
      arc.push([width - 0.01, y + 0.018, at])
    }
    for (const side of [-1, 1]) {
      b.pipe(arc.map(([x, y, at]) => [x * side, y, at]), 0.029, RUBBER, LOOK.rubber, 12)
      b.box(0.095, r + 0.05, r * 2.02, side * (width - 0.238), sill + r * 0.5, z, RUBBER, LOOK.rubber, 0)
    }
  }
  stations.push([nose - 0.12, width - 0.036, top(nose - 0.12), sill + 0.01], [nose, width - 0.164, top(nose) - 0.078, sill + 0.08])
  // Stop the body at each jamb. The van has a step above the wheel
  // arch, while the hatch has a low sill and a recessed footwell.
  const cab = jamb(truck), mid = (cab.front + cab.back) / 2, gap = cab.front - cab.back
  const wing = (z: number, roof: number): Station => [z, width, roof, truck ? sill + Math.sqrt(Math.max(0, r ** 2 - (z - front) ** 2)) : sill]
  b.put(shell([...stations.filter(([z]) => z < cab.back), wing(cab.back, top(cab.back))]), paint, LOOK.gloss)
  b.put(shell([wing(cab.front, top(cab.front)), ...stations.filter(([z]) => z > cab.front)]), paint, LOOK.gloss)
  if (truck) {
    const lower: Station[] = stations.filter(([z]) => z > cab.back && z < cab.front).map(([z]) => wing(z, .086))
    b.put(shell([wing(cab.back, .086), ...lower, wing(cab.front, .086)]), paint, LOOK.gloss)
  }
  b.box(width * 1.48, .075, 3.32, 0, sill + .04, 0, TRIM, LOOK.rubber, .024)
  b.box(width * 2, .096, front - rear - 2 * r, 0, sill, 0, TRIM, LOOK.rubber, .025)
  b.box(2 * width - .08, .059, gap + .014, 0, cab.low - .033, mid, TRIM, LOOK.rubber, .014)
  for (const side of [-1, 1]) {
    b.box(.118, .022, gap - .12, side * (width - .09), cab.low, mid, SILVER, LOOK.metal, .008)
    for (const z of [cab.back, cab.front]) {
      b.box(.14, cab.high - cab.low - .052, .018, side * (width - .088), (cab.low + cab.high) / 2, z, TRIM, LOOK.rubber, .006)
    }
  }
}

/** Each part follows the same axis, so the chrome surrounds the whole lens. */
function lamp(profile: [number, number][]): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, d]) => new THREE.Vector2(r, d)), 24).rotateX(Math.PI / 2)
}
const SOCKET = lamp([[0, -0.071], [0.16, -0.06], [0.16, 0.012], [0.15, 0.023], [0, 0.023]])
const BEZEL = lamp([[0.144, 0.022], [0.145, 0.03], [0.135, 0.044], [0.12, 0.046], [0.116, 0.032]])
const LENS = lamp([[0.122, 0.032], [0.12, 0.046], [0.1, 0.061], [0.055, 0.07], [0, 0.072]])

export function roundIndicator(b: Batch, side: number, lit: boolean): void {
  b.cyl(.049, .049, .022, side * .795, .167, lit ? 2.055 : 2.036, lit ? 0xffc441 : 0xd95612, lit ? LOOK.lamp : LOOK.gloss, 14, { rx: Math.PI / 2 })
}

/** Deep headlamp housings, a louvred grille, reflectors and a small enamel badge. */
export function nose(b: Batch, truck: boolean, tag: string, painted?: number): void {
  const z = truck ? 1.985 : 1.785, y = truck ? 0.24 : 0.015, x = truck ? 0.698 : 0.592
  if (painted !== undefined) {
    // Recessed round lamps and the folded edge of a painted steel bumper.
    for (const e of [-1, 1]) {
      const u = e * .596
      b.box(.564, .375, .116, u, .172, z - .015, painted, LOOK.gloss, .046)
        .put(SOCKET, TRIM, LOOK.rubber, u, .174, z + .043)
        .put(BEZEL, SILVER, LOOK.metal, u, .174, z + .043)
        .put(LENS, 0xffefc6, LOOK.glow, u, .174, z + .043)
      roundIndicator(b, e, false)
    }
    b.box(1.947, .185, .248, 0, -.322, z - .048, painted, LOOK.gloss, .031)
      .box(1.956, .048, .257, 0, -.207, z - .044, painted, LOOK.gloss, .009)
      .box(1.824, .016, .031, 0, -.248, z + .073, 0xa06222, LOOK.gloss, .004)
      .box(.569, .131, .022, 0, -.337, z + .082, 0xfff5dc, LOOK.paint, .008)
    registration(b, tag, -.337, z + .094)
    return
  }
  for (const e of [-1, 1]) {
    const t = { s: [1.09, 0.725, 1] as const, rz: e * 0.16, ry: e * 0.21 }
    b.put(SOCKET, TRIM, LOOK.rubber, e * x, y, z + 0.006, t)
    b.put(BEZEL, SILVER, LOOK.metal, e * x, y, z + 0.006, t)
    b.put(LENS, 0xffefc6, LOOK.glow, e * x, y, z + 0.006, t)
    b.box(0.144, 0.035, 0.045, e * (x + 0.035), y - 0.131, z - 0.005, 0xff9c35, LOOK.gloss, 0.015)
  }
  b.box(0.79, 0.168, 0.04, 0, y - 0.017, z, TRIM, LOOK.rubber, 0.028)
  for (const h of [-0.063, 0, 0.062]) b.box(0.738, 0.015, 0.021, 0, y + h - 0.017, z + 0.024, h ? SILVER : 0x586475, LOOK.metal, 0)
  b.ring(0.064, 0.013, 0, y - 0.01, z + 0.05, 0xe9b750, LOOK.metal, {}, 12)
  const bumper = truck ? -0.32 : -0.225
  b.box(truck ? 1.93 : 1.72, truck ? 0.29 : 0.163, 0.24, 0, bumper, z - 0.062, 0x353746, LOOK.rubber, 0.08)
  b.box(0.55, 0.121, 0.037, 0, bumper, z + 0.07, 0xfff5dc, LOOK.paint, 0.01)
  registration(b, tag, bumper, z + 0.089)
  for (const e of [-1, 1]) b.box(0.32, 0.051, 0.03, e * 0.56, bumper, z + 0.052, 0x131828, LOOK.matte, 0.01)
}

export function tail(b: Batch, truck: boolean, tag: string): void {
  const z = truck ? -1.92 : -1.74, x = truck ? 0.795 : 0.63, y = truck ? 0.188 : 0.077
  b.box(truck ? 1.96 : 1.69, 0.178, 0.21, 0, truck ? -0.35 : -0.234, z + 0.043, 0x343746, LOOK.rubber, 0.08)
  b.box(0.596, 0.171, 0.047, 0, y - 0.1, z, TRIM, LOOK.rubber, 0.026)
  b.box(0.5, 0.12, 0.042, 0, y - 0.1, z - 0.028, 0xffce43, LOOK.paint, 0.01)
  registration(b, tag, y - 0.1, z - 0.049)
  if (!truck) {
    b.box(0.82, 0.012, 0.011, 0, -0.127, z - 0.003, TRIM, LOOK.matte, 0)
    b.box(0.31, 0.029, 0.043, 0, 0.078, z - 0.019, SILVER, LOOK.metal, 0.009)
    for (const e of [-1, 1]) {
      b.box(0.013, 0.335, 0.011, e * 0.449, 0.037, z - 0.003, TRIM, LOOK.matte, 0, { rz: -e * 0.244 })
      b.box(0.24, 0.061, 0.017, e * 0.599, -0.231, z - 0.061, 0x171626, LOOK.matte, 0.008)
      b.box(0.186, 0.026, 0.01, e * 0.599, -0.231, z - 0.072, 0xb02b34, LOOK.gloss, 0)
    }
  }
  for (const e of [-1, 1]) {
    b.box(0.252, truck ? 0.43 : 0.226, 0.118, e * x, y, z + 0.013, 0x521f32, LOOK.gloss, 0.05)
    b.box(0.206, truck ? 0.29 : 0.12, 0.059, e * x, y + 0.03, z - 0.03, 0xd8282b, LOOK.glow, 0.023)
    b.box(0.19, 0.037, 0.05, e * x, y - (truck ? 0.151 : 0.066), z - 0.029, 0xffbc40, LOOK.gloss, 0.012)
  }
  b.cyl(0.058, 0.058, 0.19, 0.524, truck ? -0.48 : -0.343, z - 0.025, 0x6e7782, LOOK.metal, 10, { rx: Math.PI / 2 })
  b.cyl(0.043, 0.043, 0.02, 0.524, truck ? -0.48 : -0.343, z - 0.12, TRIM, LOOK.rubber, 10, { rx: Math.PI / 2 })
}
