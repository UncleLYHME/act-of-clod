import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { LOOK, looks, surface, tints, type Look } from './surface.ts'
import { build } from './tier.ts'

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

const shapes = new Map<string, THREE.BufferGeometry>()
/** The town asks for the same window sill, bottle and table leg hundreds of times. Each is worked out once. */
function shape(kind: string, size: readonly number[], make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const key = kind + (coarse() ? '-' : '+') + size.map((n) => n.toFixed(4)).join()
  let g = shapes.get(key)
  if (!g) shapes.set(key, g = tidy(make()))
  return g
}
/** Corners that are the same are only kept once. Some shapes come with three of each. */
function tidy(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.deleteAttribute('uv')
  return g.index && !(g instanceof RoundedBoxGeometry) ? g : mergeVertices(g, 1e-4)
}
/** Fewer sides on a phone, down to a point. */
const sides = (n: number, r: number): number => coarse() ? Math.min(n, r > 1 ? 18 : r > 0.3 ? 11 : 7) : n
/** A block with a soft edge. */
function block(w: number, h: number, d: number, bevel: number): THREE.BufferGeometry {
  // nobody can see a bevel on a window bar, and there are thousands of them
  const r = (Math.min(w, h, d) < 0.14 && Math.max(w, h, d) > 0.6) || (coarse() && bevel < 0.1) ? 0 : Math.min(bevel, w * 0.48, h * 0.48, d * 0.48)
  return shape('box', [w, h, d, r], () => r < 0.004 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r))
}

/** Directions do not need four bytes per axis. */
function facing(n: Float32Array): THREE.BufferAttribute {
  const out = new Int8Array((n.length / 3) * 4)
  for (let i = 0, k = 0; i < n.length; i += 3, k += 4) for (let j = 0; j < 3; j++) out[k + j] = Math.round((n[i + j] ?? 0) * 127)
  return new THREE.BufferAttribute(out, 4, true)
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
  at(x: number, y: number, z: number, ry: number, fill: () => void): this {
    const top = this.frames[this.frames.length - 1]
    const local = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)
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
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal')
    return this.put(new THREE.TubeGeometry(curve, coarse() ? Math.ceil(seg * 0.6) : seg, r, coarse() ? 4 : 7), color, look)
  }
  /** Round, and even all over. */
  gem(r: number, detail: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, look: Look = LOOK.paint, t?: Turn): this {
    if (coarse() && detail > 1) detail--
    return this.put(shape('gem', [r, detail], () => new THREE.IcosahedronGeometry(r, detail)), color, look, x, y, z, t)
  }

  /** What is left of it from a distance: nothing shorter than `long` or narrower than `wide`, and no edges on anything thinner than `flat`. */
  outline({ long, wide, flat }: Detail): THREE.BufferGeometry {
    const all = this.parts
    this.parts = all.flatMap((part) => {
      const { geo, frame: { elements: e } } = part
      if (!geo.boundingBox) geo.computeBoundingBox()
      const box = geo.boundingBox?.getSize(SIZE) ?? SIZE, size = [0, 1, 2].map((k) => box.getComponent(k) * Math.hypot(e[k * 4] ?? 0, e[k * 4 + 1] ?? 0, e[k * 4 + 2] ?? 0)), [thin = 0, middle = 0, most = 0] = size.toSorted((a, b) => a - b)
      if (most < long || middle < wide) return []
      return thin < flat ? [{ ...part, geo: faces(geo, size.indexOf(thin)) }] : [part]
    })
    const out = this.bake()
    this.parts = all
    return out
  }

  bake(): THREE.BufferGeometry {
    let verts = 0
    let indices = 0
    for (const { geo } of this.parts) {
      const n = geo.getAttribute('position').count
      verts += n
      indices += geo.index ? geo.index.count : n
    }
    const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), color = new Float32Array(verts * 3), look = new Float32Array(verts * 4)
    const index = new Uint32Array(indices)
    let v = 0
    let k = 0
    const turn = new THREE.Matrix3()
    for (const { geo, frame, color: c, look: l } of this.parts) {
      const p = geo.getAttribute('position').array, nr = geo.getAttribute('normal').array, count = p.length / 3, m = frame.elements, n = turn.getNormalMatrix(frame).elements
      for (let i = 0; i < count; i++) {
        const a = i * 3, b = (v + i) * 3, d = (v + i) * 4, x = p[a] ?? 0, y = p[a + 1] ?? 0, z = p[a + 2] ?? 0, nx = nr[a] ?? 0, ny = nr[a + 1] ?? 0, nz = nr[a + 2] ?? 0
        position[b] = m[0] * x + m[4] * y + m[8] * z + m[12]
        position[b + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
        position[b + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
        const ux = n[0] * nx + n[3] * ny + n[6] * nz, uy = n[1] * nx + n[4] * ny + n[7] * nz, uz = n[2] * nx + n[5] * ny + n[8] * nz, long = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1
        normal[b] = ux / long
        normal[b + 1] = uy / long
        normal[b + 2] = uz / long
        color[b] = c.r
        color[b + 1] = c.g
        color[b + 2] = c.b
        look[d] = l[0]
        look[d + 1] = l[1]
        look[d + 2] = l[2]
        look[d + 3] = l[3]
      }
      const order = geo.index?.array
      if (order) for (let i = 0; i < order.length; i++) index[k++] = (order[i] ?? 0) + v
      else for (let i = 0; i < count; i++) index[k++] = v + i
      v += count
    }
    this.parts = []
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', new THREE.BufferAttribute(position, 3))
    out.setAttribute('normal', facing(normal))
    out.setAttribute('color', tints(color))
    out.setAttribute('aLook', looks(look))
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

const SIZE = new THREE.Vector3(), FACES = new WeakMap<THREE.BufferGeometry, (THREE.BufferGeometry | undefined)[]>()
/** The front and the back of a slab, without the edges. `axis` is the way it is thin. */
function faces(g: THREE.BufferGeometry, axis: number): THREE.BufferGeometry {
  const had = FACES.get(g) ?? []
  FACES.set(g, had)
  return had[axis] ??= ((): THREE.BufferGeometry => {
    const normal = g.getAttribute('normal'), index = g.index?.array ?? Uint32Array.from({ length: normal.count }, (_, i) => i), place = new Map<number, number>(), out = new THREE.BufferGeometry(), list: number[] = []
    for (let i = 0; i < index.length; i += 3) {
      const tri = [index[i] ?? 0, index[i + 1] ?? 0, index[i + 2] ?? 0]
      if (tri.every((v) => Math.abs(normal.getComponent(v, axis)) > 0.5)) for (const v of tri) {
        if (!place.has(v)) place.set(v, place.size)
        list.push(place.get(v) ?? 0)
      }
    }
    for (const name of ['position', 'normal']) {
      const a = g.getAttribute(name), array = new Float32Array(place.size * 3)
      for (const [from, to] of place) for (let k = 0; k < 3; k++) array[to * 3 + k] = a.getComponent(from, k)
      out.setAttribute(name, new THREE.BufferAttribute(array, 3))
    }
    return out.setIndex(list)
  })()
}
