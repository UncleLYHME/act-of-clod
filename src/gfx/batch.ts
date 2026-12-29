import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { LOOK, surface, type Look } from './surface.ts'
import { build } from './tier.ts'
import { simplify } from './simplify.ts'

interface Part {
  /** Shared with every other part of the same shape: read it, never change it. */
  geo: THREE.BufferGeometry
  frame: THREE.Matrix4
  color: THREE.Color
  look: Look
}
export interface Turn {
  rx?: number
  ry?: number
  rz?: number
  s?: number | readonly [number, number, number]
}

let careful = 0
/** Things that people get a good look at keep their curves on a phone too: there are not many of them, and they are simpler from a distance. */
export function fine<T>(make: () => T): T {
  careful++
  try { return make() } finally { careful-- }
}
const coarse = (): boolean => build.coarse && !careful

/** A shape, and the numbers it was asked for with. */
interface Made { size: readonly number[]; shape: THREE.BufferGeometry; next: Made | undefined }
const exact = new Map<string, Map<number, Made>>(), NUMBER = new Float64Array(1), HALVES = new Int32Array(NUMBER.buffer)
/** What was made the last time somebody asked for exactly this. */
function once(kind: string, size: readonly number[], make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const key = coarse() ? `${kind}-` : kind
  let all = exact.get(key), hash = 0
  if (!all) exact.set(key, all = new Map())
  for (let i = 0; i < size.length; i++) {
    NUMBER[0] = size[i] as number
    hash = Math.imul(hash ^ (HALVES[0] as number), 0x9e3779b1) ^ (HALVES[1] as number)
    hash ^= hash >>> 15
  }
  const first = all.get(hash)
  for (let m = first; m; m = m.next) if (same(m.size, size)) return m.shape
  const shape = make()
  all.set(hash, { size, shape, next: first })
  return shape
}
function same(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

const shapes = new Map<string, THREE.BufferGeometry>()
const simpler = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>()
/** The town asks for the same window sill, bottle and table leg hundreds of times. Each is worked out once. Nearly the same is good enough, but writing that down takes longer than finding what has been here before. */
const shape = (kind: string, size: readonly number[], make: () => THREE.BufferGeometry): THREE.BufferGeometry => once(kind, size, () => {
  const key = kind + (coarse() ? '-' : '+') + size.map((n) => n.toFixed(4)).join()
  let g = shapes.get(key)
  if (!g) shapes.set(key, g = tidy(make()))
  return g
})
/** Corners that are the same are only kept once. Some shapes come with three of each. */
function tidy(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.deleteAttribute('uv')
  return g.index && !(g instanceof RoundedBoxGeometry) ? g : mergeVertices(g, 1e-4)
}
/** Fewer sides on a phone, down to a point. */
const sides = (n: number, r: number): number => coarse() ? Math.min(n, r > 1 ? 18 : r > 0.3 ? 11 : 7) : n
/** Every plain box is this one, stretched: the same corners in the same order, looking the same way. */
const CUBE = new THREE.BoxGeometry(2, 2, 2), CORNERS = CUBE.getAttribute('position').array
function cube(w: number, h: number, d: number): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2], place = new Float32Array(CORNERS.length)
  for (let i = 0; i < place.length; i++) place[i] = (CORNERS[i] as number) * (half[i % 3] as number)
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(place, 3)).setAttribute('normal', CUBE.getAttribute('normal')).setIndex(CUBE.index)
}
/** A block with a soft edge. */
function block(w: number, h: number, d: number, bevel: number): THREE.BufferGeometry {
  // nobody can see a bevel on a window bar, and there are thousands of them
  const r = (Math.min(w, h, d) < 0.14 && Math.max(w, h, d) > 0.6) || (coarse() && bevel < 0.1) ? 0 : Math.min(bevel, w * 0.48, h * 0.48, d * 0.48)
  return shape('box', [w, h, d, r], () => r < 0.004 ? cube(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r))
}

/** Collects coloured shapes and bakes them into a single mesh. */
export class Batch {
  private parts: Part[] = []
  private frames: THREE.Matrix4[] = [new THREE.Matrix4()]
  /** Room this belongs to, for the lights. 0 is outdoors. */
  private room = 0

  /** Everything added inside `fill` is lit by the lights of a room. */
  inside(room: number, fill: () => void): this {
    const was = this.room
    this.room = room
    fill()
    this.room = was
    return this
  }

  /** Everything added inside `fill` is placed relative to this spot. */
  at(x: number, y: number, z: number, ry: number, fill: () => void, scale = 1): this {
    const top = this.frames[this.frames.length - 1]
    const local = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)
    if (scale !== 1) local.scale(new THREE.Vector3(scale, scale, scale))
    this.frames.push(top ? top.clone().multiply(local) : local)
    fill()
    this.frames.pop()
    return this
  }

  put(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, look: Look, x = 0, y = 0, z = 0, t: Turn = {}): this {
    const s = t.s ?? 1
    const scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2])
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0)), scale)
    const top = this.frames[this.frames.length - 1]
    this.parts.push({ geo, frame: top ? m.premultiply(top) : m, color: new THREE.Color(color), look: this.room ? [look[0], look[1], look[2], look[3] + 32 * this.room] : look })
    return this
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, bevel = 0.04, t?: Turn): this {
    return this.put(block(w, h, d, bevel), color, look, x, y, z, t)
  }
  cyl(top: number, bottom: number, h: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, seg = 14, t?: Turn): this {
    seg = sides(seg, Math.max(top, bottom))
    return this.put(shape('cyl', [top, bottom, h, seg], () => new THREE.CylinderGeometry(top, bottom, h, seg)), color, look, x, y, z, t)
  }
  ball(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, t?: Turn): this {
    return this.put(shape('ball', [r], () => coarse() ? new THREE.SphereGeometry(r, r > 0.5 ? 14 : r > 0.12 ? 10 : 6, r > 0.5 ? 9 : r > 0.12 ? 7 : 4) : new THREE.SphereGeometry(r, r > 0.06 ? 16 : 10, r > 0.06 ? 11 : 7)), color, look, x, y, z, t)
  }
  ring(r: number, tube: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, t?: Turn, seg = 22): this {
    seg = sides(seg, r)
    return this.put(shape('ring', [r, tube, seg], () => new THREE.TorusGeometry(r, tube, coarse() ? 5 : 9, seg)), color, look, x, y, z, t)
  }
  /** Outline of [radius, height] pairs spun around y. */
  spin(profile: readonly (readonly [number, number])[], x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, seg = 18, t?: Turn): this {
    seg = sides(seg, Math.max(...profile.map(([r]) => r)))
    return this.put(shape('spin', [seg, ...profile.flat()], () => new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg)), color, look, x, y, z, t)
  }
  /** Cable, pipe or limb through a list of points. */
  pipe(points: readonly (readonly [number, number, number])[], r: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, seg = 16): this {
    return this.put(once('pipe', [seg, r, ...points.flat()], () => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal')
      return tidy(new THREE.TubeGeometry(curve, coarse() ? Math.ceil(seg * 0.6) : seg, r, coarse() ? 4 : 7))
    }), color, look)
  }
  /** Round, and even all over. */
  gem(r: number, detail: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, t?: Turn): this {
    if (coarse() && detail > 1) detail--
    return this.put(shape('gem', [r, detail], () => new THREE.IcosahedronGeometry(r, detail)), color, look, x, y, z, t)
  }

  /**
   * What is left of it from a distance, for each of `views`: nothing shorter than `long` or narrower than `wide`, and no edges
   * on anything thinner than `flat`. Ask before `bake`: these are lists of the corners that it is about to make.
   */
  outlines(views: readonly Detail[]): Cut[][] {
    const out = views.map((): Cut[] => [])
    let from = 0
    for (const { geo, frame: { elements: e } } of this.parts) {
      if (!geo.boundingBox) geo.computeBoundingBox()
      const box = geo.boundingBox?.getSize(SIZE) ?? SIZE, x = box.x * Math.hypot(e[0], e[1], e[2]), y = box.y * Math.hypot(e[4], e[5], e[6]), z = box.z * Math.hypot(e[8], e[9], e[10])
      const thin = Math.min(x, y, z), most = Math.max(x, y, z), middle = Math.max(Math.min(x, y), Math.min(Math.max(x, y), z))
      views.forEach(({ long, wide, flat }, i) => {
        if (most >= long && middle >= wide) out[i]?.push({ from, corners: thin < flat ? faces(geo, x === thin ? 0 : y === thin ? 1 : 2) : order(geo) })
      })
      from += geo.getAttribute('position').count
    }
    return out
  }

  /** Through a window from across the street. Work on the shared parts, so
   * the hundredth chair costs no more to simplify than to colour. */
  distant(): THREE.BufferGeometry | null {
    const draft = new Batch()
    let full = 0, small = 0
    for (const p of this.parts) {
      const count = order(p.geo).length
      full += count
      let geo = p.geo
      if (count > 60 && p.frame.getMaxScaleOnAxis() < 2.4) {
        const had = simpler.get(geo)
        if (had) geo = had
        else {
          geo = simplify(p.geo, 0.091)
          simpler.set(p.geo, geo)
        }
      }
      if (!order(geo).length) continue
      draft.parts.push({ ...p, geo })
      small += order(geo).length
    }
    return full > 600 && small && small < full * 0.55 ? draft.bake() : null
  }

  /** Split a run of scenery between parts, retaining the order of
   * overlapping surfaces. Bundle cheap strips of road paint even if
   * they are far apart. Skipping a dozen triangles isn't worth a draw. */
  sections(span: number, cheap: number): THREE.BufferGeometry[] {
    const out: THREE.BufferGeometry[] = [], section = new Batch()
    const range = new THREE.Box3(), next = new THREE.Box3(), both = new THREE.Box3(), size = new THREE.Vector3()
    let indices = 0
    for (const part of this.parts) {
      const { geo, frame } = part
      const count = geo.index?.count ?? geo.getAttribute('position').count
      if (!count) continue
      if (!geo.boundingBox) geo.computeBoundingBox()
      next.copy(geo.boundingBox!).applyMatrix4(frame)
      both.copy(range).union(next).getSize(size)
      if (indices && indices + count > 3 * cheap && Math.max(size.x, size.y, size.z) > span) {
        out.push(section.bake())
        range.makeEmpty()
        indices = 0
      }
      range.union(next)
      indices += count
      section.parts.push(part)
    }
    if (section.parts.length) out.push(section.bake())
    this.parts = []
    return out
  }

  /** Straight into the small numbers that the graphics card gets: directions in bytes, colours and looks in shorts (as in `tints` and `looks`). */
  bake(): THREE.BufferGeometry {
    let verts = 0
    let indices = 0
    for (const { geo } of this.parts) {
      const n = geo.getAttribute('position').count
      verts += n
      indices += geo.index ? geo.index.count : n
    }
    const position = new Float32Array(verts * 3), normal = new Int8Array(verts * 4), color = new Uint16Array(verts * 4), look = new Uint16Array(verts * 4)
    const index = new Uint32Array(indices)
    let v = 0
    let k = 0
    const turn = new THREE.Matrix3()
    for (const { geo, frame, color: c, look: l } of this.parts) {
      const p = geo.getAttribute('position').array, nr = geo.getAttribute('normal').array, count = p.length / 3, m = frame.elements, n = turn.getNormalMatrix(frame).elements
      const red = short(c.r), green = short(c.g), blue = short(c.b), rough = thousandths(l[0]), metal = thousandths(l[1]), glow = thousandths(l[2]), pattern = Math.round(l[3])
      for (let i = 0, a = 0, b = v * 3, d = v * 4; i < count; i++, a += 3, b += 3, d += 4) {
        const x = p[a] ?? 0, y = p[a + 1] ?? 0, z = p[a + 2] ?? 0, nx = nr[a] ?? 0, ny = nr[a + 1] ?? 0, nz = nr[a + 2] ?? 0
        position[b] = m[0] * x + m[4] * y + m[8] * z + m[12]
        position[b + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
        position[b + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
        const ux = n[0] * nx + n[3] * ny + n[6] * nz, uy = n[1] * nx + n[4] * ny + n[7] * nz, uz = n[2] * nx + n[5] * ny + n[8] * nz, long = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1
        normal[d] = Math.round(Math.fround(ux / long) * 127)
        normal[d + 1] = Math.round(Math.fround(uy / long) * 127)
        normal[d + 2] = Math.round(Math.fround(uz / long) * 127)
        color[d] = red
        color[d + 1] = green
        color[d + 2] = blue
        color[d + 3] = 65535
        look[d] = rough
        look[d + 1] = metal
        look[d + 2] = glow
        look[d + 3] = pattern
      }
      // Patterned geometry can provide a packed finish per corner, e.g. a
      // different number of storeys and bays on each face of a city block.
      const perCorner = geo.getAttribute('aLook')
      if (perCorner) look.set(perCorner.array, v * 4)
      const order = geo.index?.array
      if (order) for (let i = 0; i < order.length; i++) index[k++] = (order[i] ?? 0) + v
      else for (let i = 0; i < count; i++) index[k++] = v + i
      v += count
    }
    this.parts = []
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', new THREE.BufferAttribute(position, 3))
    out.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true))
    out.setAttribute('color', new THREE.BufferAttribute(color, 4, true))
    out.setAttribute('aLook', new THREE.BufferAttribute(look, 4))
    out.setIndex(new THREE.BufferAttribute(index, 1))
    return out
  }

  mesh(cast = true, cracked = false): THREE.Mesh {
    return solid(this.bake(), cast, cracked)
  }
}

export function solid(geo: THREE.BufferGeometry, cast = true, cracked = false): THREE.Mesh {
  const m = new THREE.Mesh(geo, surface(cracked))
  m.castShadow = cast
  m.receiveShadow = true
  return m
}

/** Geometry for things that exist many times: built on first use, then shared. */
const prototypes = new Map<string, THREE.BufferGeometry>()
export function prototype(key: string, build: (b: Batch) => void): THREE.Mesh {
  let g = prototypes.get(key)
  if (!g) {
    const b = new Batch()
    fine(() => build(b))
    g = b.bake()
    prototypes.set(key, g)
  }
  return solid(g)
}

/** What can be left out from how far away, in metres. */
export interface Detail { long: number; wide: number; flat: number }

/** Triangles of one part of a batch: its corners, counted from `from`. */
export interface Cut { from: number; corners: ArrayLike<number> }

/** Colours and looks in two bytes, rounded as `tints` and `looks` do it. */
const short = (x: number): number => Math.round(Math.min(1, Math.max(0, Math.fround(x))) * 65535), thousandths = (x: number): number => Math.round(Math.fround(x) * 1000)

const SIZE = new THREE.Vector3(), ORDER = new WeakMap<THREE.BufferGeometry, ArrayLike<number>>(), FACES = new WeakMap<THREE.BufferGeometry, (ArrayLike<number> | undefined)[]>()
/** All of its triangles. */
function order(g: THREE.BufferGeometry): ArrayLike<number> {
  let had = g.index?.array ?? ORDER.get(g)
  if (!had) ORDER.set(g, had = Uint32Array.from({ length: g.getAttribute('position').count }, (_, i) => i))
  return had
}
/** The front and the back of a slab, without the edges. `axis` is the way it is thin. */
function faces(g: THREE.BufferGeometry, axis: number): ArrayLike<number> {
  const had = FACES.get(g) ?? []
  FACES.set(g, had)
  return had[axis] ??= ((): Uint32Array => {
    const normal = g.getAttribute('normal'), all = order(g), out: number[] = []
    for (let i = 0; i < all.length; i += 3) {
      const tri = [all[i] ?? 0, all[i + 1] ?? 0, all[i + 2] ?? 0]
      if (tri.every((v) => Math.abs(normal.getComponent(v, axis)) > 0.5)) out.push(...tri)
    }
    return Uint32Array.from(out)
  })()
}
