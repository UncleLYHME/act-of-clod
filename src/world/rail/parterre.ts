import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { Batch, fine } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import { bedding, leaf } from '../bedding.ts'
import type { Site } from '../context.ts'
import { bench } from '../props.ts'
import { RAIL } from './line.ts'
import { pansy } from './pansies.ts'

const QUARTER = Math.PI / 2, INNER = 2.428, OUTER = 5.854, PATH = 1.131
const MID = (INNER + OUTER) / 2, RISE = .252
export const CENTRE = { x: RAIL.x, z: 82.7 }
const MARIGOLD = [0xfe9138, 0xffc134, 0xf1592d] as const
const VERBENA = [0x8851c9, 0xa951bd, 0xde69bf] as const
const ROSE = [0xfff5ce, 0xffe5cf, 0xffb9a4] as const

/** Four lobes of a knot garden. Keep the walks a constant width
 * between the hedges, even on the inside of the curve. */
const arc = (d: number, gap: number): number => Math.PI / 4 - Math.asin(gap / d)
const point = (d: number, a: number, y: number) => new THREE.Vector3(d * Math.sin(a), y - RISE, d * Math.cos(a) - MID)

function contour(inset: number, y: number, n: number) {
  const path: THREE.Vector3[] = []
  for (const e of [1, -1]) {
    const d = e === 1 ? OUTER - inset : INNER + inset
    const a = arc(d, PATH + inset)
    for (let i = 0; i <= n; ++i) path.push(point(d, e * a * (2 * i / n - 1), y))
  }
  return path
}

// Outer arc, end, inner arc in reverse, and the other end.
function segment(k: number, n: number): number {
  const section = k < n ? k : k === n ? n - 1 : Math.max(0, 2 * n - k)
  return Math.floor(section * 3 / n)
}

function rim(profile: number[][], n: number, third?: number) {
  const p: number[] = [], faces: number[] = []
  const len = 2 * n + 2, rows = profile.map(([d, y]) => contour(d!, y!, n))
  const index = new Map<THREE.Vector3, number>()
  const face = (...verts: THREE.Vector3[]) => {
    for (const v of verts) {
      if (!index.has(v)) { index.set(v, p.length / 3); p.push(v.x, v.y, v.z) }
      faces.push(index.get(v)!)
    }
  }
  for (let j = 1; j < rows.length; ++j) {
    const here = rows[j]!, below = rows[j - 1]!
    for (let k = 0; k < len; ++k) {
      if (third !== undefined && segment(k, n) !== third) continue
      const i = (k + 1) % len
      face(below[k]!, below[i]!, here[k]!, below[i]!, here[i]!, here[k]!)
    }
  }
  if (third !== undefined) {
    // A tyre can tear out just the middle or either end of the border.
    // Close each cut underneath the leaves, including the inner arc.
    for (const edge of [third, third + 1]) {
      if (!edge || edge === 3) continue
      for (const k of [edge * n / 3, len - 1 - edge * n / 3]) {
        const cap = rows.map(row => row[k]!.clone())
        if ((edge === third) !== (k <= n)) cap.reverse()
        for (let i = 2; i < cap.length; i++) face(cap[0]!, cap[i - 1]!, cap[i]!)
      }
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(faces)
  g.computeVertexNormals()
  return g
}

function floor(n: number, height: number) {
  const p = contour(.133, height, n).flatMap(v => v.toArray())
  const f: number[] = []
  for (let i = 0; i < n; ++i) {
    const j = 2 * n + 1 - i
    f.push(i, i + 1, j, i + 1, j - 1, j)
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(f)
  g.computeVertexNormals()
  return g
}

function border(third: number) {
  return bedding(192, (b, r, detail) => {
    const n = detail ? 15 : 9
    b.put(rim([[.042, .114], [.012, .44], [.068, .513], [.278, .501], [.335, .422], [.321, .119]], n, third), 0x46722a, LOOK.boxwood)
    if (!detail) return
    const edge = contour(.114, .506, n)
    for (let i = 0; i < edge.length; i++) {
      if (segment(i, n) !== third) continue
      const a = edge[i]!, c = edge[(i + 1) % edge.length]!, count = a.distanceTo(c) * (detail === 1 ? 2.64 : 7.23)
      for (let j = 0; j < count; ++j) {
        const p = a.clone().lerp(c, j / count)
        leaf(b, p.x + r.range(-.07, .07), p.y + r.range(-.034, .022), p.z + r.range(-.06, .06),
          r.range(.063, .107), r.range(0, 6), r.pick([0x517a31, 0x4a7225, 0x6d9032, 0x789834]))
      }
    }
  })
}

function ribbons(warm: boolean, third: number) {
  return bedding(warm ? 674 : 378, (b, r, detail) => {
    for (const [d, n] of [[3, 6], [3.479, 9], [3.93, 14], [4.4, 16], [4.898, 19], [5.31, 21]] as const) {
      const a = arc(d, PATH + .45), band = warm ? MARIGOLD : VERBENA
      for (let i = 0; i < n; ++i) {
        const u = (i + .5) / n * 2 - 1
        const p = point(d + r.range(-.076, .076), a * u + r.range(-.021, .021), r.range(.44, .536))
        const tint = Math.abs(d - 4.21 - .432 * Math.cos(Math.PI * u)) < .376 ? r.pick(ROSE) : r.pick(band)
        const yaw = 24 * u, w = r.range(.126, .166)
        const row = (d - INNER) / (OUTER - INNER)
        const cut = THREE.MathUtils.lerp(INNER * Math.sin(arc(INNER, PATH) / 3), OUTER * Math.sin(arc(OUTER, PATH) / 3), row)
        if ((p.x < -cut ? 0 : p.x > cut ? 2 : 1) !== third) continue
        pansy(b, detail, p, w, yaw, tint)
        if (detail === 2) {
          leaf(b, p.x, p.y - .129, p.z, w * 1.54, yaw, i % 2 ? 0x698431 : 0x36722a)
          leaf(b, p.x - .079, p.y - .106, p.z + .091, w * 1.35, yaw + 1.48, i % 2 ? 0x809c3a : 0x6c8f33)
        }
      }
    }
  })
}

function slabs(third?: number, offset = new THREE.Vector3()): Shape[] {
  const shapes: Shape[] = []
  for (let i = 0; i < 6; i++) {
    if (third !== undefined && Math.floor(i / 2) !== third) continue
    const points = []
    for (const u of [i / 3 - 1, (i + 1) / 3 - 1]) {
      for (const h of third === undefined ? [0, .135] : [.136, .501]) for (const d of [INNER, OUTER]) points.push(point(d, arc(d, PATH) * u, h).sub(offset))
    }
    shapes.push({ kind: 'hull', points })
  }
  return shapes
}

export function parterre(s: Site): void {
  const { x, z } = CENTRE
  s.yards.circle(x, z, 7.573)
  s.yards.paving(x, z - 9.617, 1.802, 5.146)
  const surface = new Batch()
  fine(() => {
    surface.cyl(7.573, 7.573, .023, 0, -.003, 0, 0xb39b77, LOOK.plaster, 96)
    surface.cyl(7.407, 7.407, .033, 0, -.002, 0, 0xe2c596, LOOK.asphalt, 96)
    surface.box(1.802, .024, 5.146, 0, .008, -9.617, 0xe2c596, LOOK.asphalt, 0)
    surface.cyl(1.589, 1.696, .061, 0, -.004, 0, 0xbb977c, LOOK.setts, 48)
    surface.cyl(.955, .991, .081, 0, -.004, 0, 0xb77e54, LOOK.brick, 36)
  })
  const walk = surface.mesh(false)
  walk.position.set(x, 0, z)
  s.scene.add(walk)
  plant(s)
  const r = makeRng(2535)
  for (const e of [1, -1]) {
    for (const side of [1, -1]) {
      bench(s, [x + e * 5.741, (side > 0 ? z : 51.7) + side * 5.916, Math.atan2(-e, -side) + r.range(-.026, .026)])
    }
  }
}

/** The curb and soil stay put. Each planting has three independently
 * crushable sections, light enough to scatter under a tyre. */
function plant(s: Site): void {
  const { x, z } = CENTRE
  const soil = new Batch()
  soil.put(rim([[.139, -.009], [0, .035], [0, .138], [.168, .141]], 15), 0x9f8262, LOOK.brick)
  soil.put(floor(15, .142), 0x704328, LOOK.asphalt)
  const r = makeRng(825)
  for (let j = 0; j < 84; ++j) {
    const d = r.range(INNER + .32, OUTER - .32), p = point(d, r.range(-1, 1) * arc(d, PATH + .31), .147)
    const size = r.range(.033, .101)
    if (j % 3) soil.gem(size, 0, p.x, p.y, p.z, r.pick([0x64391c, 0x915636, 0x80432a]), LOOK.matte, { s: [1, .53, .83] })
    else {
      leaf(soil, p.x, p.y, p.z, size, j, 0x658238)
      leaf(soil, p.x + size * .71, p.y, p.z - size, size * .874, j + .962, 0x558434)
    }
  }
  const earth = soil.mesh(false)
  const root = slabs(), thirds = [0, 1, 2].map(k => {
    const offset = point(MID, arc(MID, PATH) * (k - 1) / 1.5, .324)
    const trim = border(k), cool = ribbons(false, k), warm = ribbons(true, k)
    for (const mesh of [trim, cool, warm]) mesh.position.sub(offset)
    return { shapes: slabs(k, offset), offset, trim, cool, warm }
  })
  for (let j = 0; j < 4; j++) {
    const angle = (j + .5) * QUARTER
    const at = [x + MID * Math.sin(angle), RISE, z + MID * Math.cos(angle)] as const
    const color = [...(j % 2 ? VERBENA : MARIGOLD), ...ROSE]
    s.add({ name: 'Flower bed', nature: 'fixed', value: 0, cover: 'street', shapes: root, object: earth.clone(), at, ry: angle })
    for (const part of thirds) {
      const mesh = new THREE.Group()
      mesh.add(part.trim.clone(), (j % 2 ? part.cool : part.warm).clone())
      const where = part.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle).add(new THREE.Vector3(...at))
      s.add({
        name: 'Knot garden', nature: 'bolted', value: 140, cover: 'street',
        mass: 29, grip: 240, bounce: .09, friction: .94,
        object: mesh, shapes: part.shapes, at: [where.x, where.y, where.z], ry: angle,
        onStrike: (t, hit) => {
          if (t.state === 'home' && !hit.by && hit.speed > 3) {
            s.sound.play('paper', { at: hit.at, k: .61 })
            s.particles.burst('leaf', hit.at, { n: 9, color, spread: .17, speed: 1.7, size: .093, life: 1.1 })
          }
          return 0
        },
        onTread: (at, k) => {
          s.sound.play('paper', { at, k: .21 + .39 * k })
          s.particles.burst('leaf', at, { n: Math.ceil(k * 13), color, spread: .123, life: 1.375, size: .072,
            speed: .854 + k, push: { x: 0, y: 1.251 * k, z: 0 } })
        },
        onSmack: (t, hit) => {
          if (t.state !== 'home') return
          s.sound.play('paper', { at: hit.at, k: .61 })
          s.particles.burst('leaf', hit.at, { n: 19, color, spread: .19, life: 1.55, size: .091, speed: 1.251,
            push: { x: hit.v.x * .143, y: 1.257, z: hit.v.z * .143 } })
        },
        onKnock: t => {
          if (t.state === 'home') { t.knocked = false; return }
          t.remove()
          s.sound.play('snap', { at: where, k: .69 })
          s.particles.burst('leaf', where, { n: 42, color, spread: 1.2, speed: 4, size: .178, life: 2.9 })
          s.particles.burst('crumb', where, { n: 17, color: [0x558434, 0x815235], spread: 1, speed: 2.5, size: .159, life: 1.8 })
        },
      })
    }
  }
}
