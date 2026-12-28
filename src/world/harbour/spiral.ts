import * as THREE from 'three'
import { TAU, clamp } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import { DECK, LIGHT } from './chart.ts'

export const RISE = 18, GALLERY = DECK + RISE, START = Math.PI / 4
export const ROUND = 36, ARC = TAU / ROUND
const STEPS = ROUND * 3, UP = RISE / STEPS, TRACK = 2.12
const INNER = 1.06, OUTER = 3.14, BRASS = 0xffc16a
export type Point = [number, number, number]
export const radial = (a: number, y: number, r: number): Point => [Math.sin(a) * r, y, Math.cos(a) * r]

/** A section of annulus, optionally tapered at the top. */
export function wedge(a: number, span: number, lo: number, hi: number, inner: number, outer: number, top = outer): THREE.BufferGeometry {
  const b = a + span
  const corners = [
    radial(a, lo, outer), radial(b, lo, outer), radial(a, hi, top), radial(b, hi, top),
    radial(a, lo, inner), radial(b, lo, inner), radial(a, hi, inner), radial(b, hi, inner),
  ]
  const points: number[] = [], indices: number[] = []
  function quad(i: number, j: number, k: number, l: number) {
    const m = points.length / 3
    for (const u of [i, j, k, l]) points.push(...corners[u]!)
    indices.push(m, m + 1, m + 2, m, m + 2, m + 3)
  }
  quad(0, 1, 3, 2)
  quad(5, 4, 6, 7)
  quad(2, 3, 7, 6)
  quad(4, 5, 1, 0)
  quad(4, 0, 2, 6)
  quad(1, 5, 7, 3)
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** One contiguous rising mesh. Extra rings across the tread keep the
 * slope smooth underfoot even right beside the central column. */
function ramp(): Shape {
  const vertices: number[] = [], faces: number[] = []
  const n = 5
  for (let i = 0; i <= STEPS * 2; i++) {
    const a = START + ARC * i / 2, y = UP * i / 2
    const index = vertices.length / 3
    for (let j = 0; j <= n; j++) {
      const r = OUTER - (OUTER - INNER) * j / n
      vertices.push(...radial(a, y, r))
      if (i && j) {
        const k = index + j, p = k - n - 1
        faces.push(p - 1, k - 1, k, p - 1, k, p)
      }
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)).setIndex(faces)
  return { kind: 'mesh', geometry, treads: { bottom: 0, up: UP, count: STEPS, lip: .01, spiral: { start: START, arc: ARC } } }
}

export function stairwell(shapes: Shape[]): THREE.Mesh {
  const b = new Batch()
  shapes.push(ramp(), { kind: 'post', r: INNER + .073, h: RISE, at: [0, RISE / 2, 0] })
  b.cyl(INNER, INNER, RISE, 0, RISE / 2, 0, 0x255257, [.69, .08, .17, PATTERN.panels], 36)
  const tread = wedge(0, ARC, -UP - .065, 0, INNER - .02, OUTER)
  const brass = wedge(.002, .016, 0, .009, INNER + .15, OUTER - .1)
  const line = wedge(0, ARC, 0, .011, TRACK - .047, TRACK + .047)
  const rail: Point[] = []
  for (let i = 0; i <= STEPS; i++) {
    const a = START + ARC * i, height = UP * i
    rail.push(radial(a, height + .93, INNER + .113))
    if (i === STEPS) break
    const y = height + UP / 2
    b.put(tread, i % 2 ? 0x904931 : 0x9b5137, [.57, .21, .19, PATTERN.diamonds], 0, y, 0, { ry: a })
    b.put(brass, BRASS, [.44, .21, .29, 0], 0, y, 0, { ry: a })
    b.put(line, 0xffce64, LOOK.glow, 0, y, 0, { ry: a })
    b.at(0, y, 0, a, () => {
      b.box(.015, UP, .094, -.004, -UP / 2, TRACK, 0xffbc47, LOOK.glow, 0)
      if (i % 2) return
      b.cyl(.029, .042, .91, 0, .426, INNER + .113, 0x192e39, LOOK.metal, 7)
      b.cyl(.064, .071, .072, 0, .815, INNER + .113, BRASS, LOOK.metal, 8)
      if (i % 6) return
      b.box(.267, .52, .078, 0, 1.889, INNER, 0x193444, LOOK.metal, .032)
      b.box(.173, .386, .082, 0, 1.89, INNER + .06, 0xffdd97, LOOK.lamp, 0)
      for (const dy of [-.13, 0, .13]) b.box(.216, .022, .051, 0, 1.89 + dy, INNER + .106, 0x5d4934, LOOK.metal, 0)
    })
  }
  b.pipe(rail, .045, BRASS, [.39, .31, .27, 0], STEPS * 2)
  return b.mesh()
}

export function inLight(p: THREE.Vector3): boolean {
  if (Math.abs(p.x - LIGHT.x) > 3.7 || Math.abs(p.z - LIGHT.z) > 3.7 || p.y < DECK || p.y > GALLERY + .71) return false
  return Math.hypot(p.x - LIGHT.x, p.z - LIGHT.z) < 3.62
}

/** Signed rise along the line of sight. */
export function incline(p: THREE.Vector3, yaw: number): number | null {
  // The door frame is nearly a metre deep. Begin the approach at its
  // outside edge so the lens is through before the first bend.
  if (p.z - LIGHT.z >= 3.36 && p.z - LIGHT.z < 4.024 && Math.abs(p.x - LIGHT.x) < .907 &&
    p.y > DECK && p.y < DECK + 2.54) return 0
  const x = p.x - LIGHT.x, z = p.z - LIGHT.z
  if (Math.abs(x) > 3.7 || Math.abs(z) > 3.7) return null
  const a = Math.atan2(x, z)
  // Start at the mouth of the stairwell on the return journey. Waiting
  // until below deck leaves no time to get the camera under the rail.
  if (p.y > GALLERY + .69 && p.y < GALLERY + 1.03 && Math.hypot(x, z) < 3.02 &&
    a > START - 16 * ARC && a < START + .721) return 0
  if (!inLight(p)) return null
  return .92 * Math.sin(yaw + a) * clamp((p.y - DECK - .84) * 1.55)
}

/** The last few guided steps are outside, under the lamp. */
export function nearStair(p: THREE.Vector3): boolean {
  return Math.abs(p.x - LIGHT.x) <= 3.2 && Math.abs(p.z - LIGHT.z) <= 3.6 &&
    p.y >= DECK + .74 && p.y <= GALLERY + 1.14
}

/** Follow the gold line with forward or reverse. Looking or sidestepping
 * always takes over. Only adjust the requested stride, never the body. */
export function followStair(p: THREE.Vector3, walk: { x: number; z: number; run: number }, forward: number): number | undefined {
  if (Math.abs(forward) < .12 || !nearStair(p)) return
  const x = p.x - LIGHT.x, z = p.z - LIGHT.z, r = Math.hypot(x, z)
  const height = p.y - DECK - .88, a = Math.atan2(x, z)
  if (r > 3.55 || r < .95) return
  if (height < .19 && (a < -.5 || a > START + .56)) return
  if (height > RISE - .08 && (r > 2.84 || a < START - .34 || a > START + .871)) return
  let dx = z / r, dz = -x / r
  if (height < .19 && a < START) {
    dx = 1.96 - x
    dz = 1.09 - z
  }
  const up = Math.sign(dx * walk.x + dz * walk.z)
  if (height > RISE - .08 && a > START + .39 && up > 0 && walk.z < -.45 * Math.abs(forward)) {
    // Level out on the straight section in front of the fog horn.
    const dx = clamp((2.18 - x) * 1.33, -.35, .35)
    walk.x = dx * Math.abs(forward)
    walk.z = -Math.sqrt(1 - dx * dx) * Math.abs(forward)
    walk.run *= .174
    return forward > 0 ? 0 : Math.PI
  }
  if (height < .16 && a < START && up < 0) {
    if (walk.z < .18 * Math.abs(forward)) return
    dx = x
    dz = z - 3.84
    // Square up to the threshold before the door handoff takes over.
    const out = Math.atan2(dx, -dz) * clamp((2.67 - z) / .81)
    const speed = -Math.abs(forward) / Math.hypot(dx, dz)
    walk.x = dx * speed
    walk.z = dz * speed
    walk.run *= .174
    return out + (forward > 0 ? Math.PI : 0)
  } else if (height < .19 && a < START && z > 2.78) {
    // Leave room for the camera and case to clear the right jamb
    // before committing to the first turn.
    dx = -.63 * x
    dz = -1
  } else if (height > .19 || a >= START) {
    const side = clamp((TRACK - r) * 1.34, -.78, .78) * up
    dx += x / r * side
    dz += z / r * side
  }
  const length = Math.hypot(dx, dz)
  if (length < .001 || (dx * walk.x + dz * walk.z) * up < .25 * length * Math.abs(forward)) return
  const k = up * Math.abs(forward) / length
  walk.x = dx * k
  walk.z = dz * k
  walk.run *= .174
  if (height < .15 && a < START && up > 0 && x < .45 && z < 2.78) {
    return Math.atan2(dx, -dz) * clamp((x - .041) / .41) + (forward < 0 ? Math.PI : 0)
  }
  const lead = height > .2 || a >= START ? up * (forward > 0 ? .48 : .12) : 0
  return Math.atan2(dx, -dz) + (up * forward < 0 ? Math.PI : 0) - lead
}
