import * as THREE from 'three'
import type { Cut } from './batch.ts'
import { bounds } from './bounds.ts'
import { extent, facets, facing, together, type Facet } from './facets.ts'
import type { Roll } from './roll.ts'

/** Something that can come loose, and what is left of it in each view from further away. */
export interface Piece { geo: THREE.BufferGeometry; cuts: readonly (readonly Cut[])[] }
/** One side of the lot of them. `shape` is its number in the mesh. */
export interface Face extends Pick<Facet, 'way'> { shape: number; from: number }

/** Put sides that can be seen together next to one another in the
 * index buffer. Opposite sides stay apart, curved trim in the middle. */
function order({ way }: Facet): number {
  if (!way) return 3
  const axis = way[0] ? 0 : way[1] ? 1 : 2
  return axis + (way[axis] > 0 ? 0 : 4)
}

/**
 * Puts pieces that are mostly drawn as one in a mesh. Every corner goes in once, next to the corners that are drawn with
 * it; the pieces and all the sides of all the views are lists of them.
 */
export class Packer {
  private readonly mesh: Roll
  /** Kept from one bundle to the next. */
  private looks = new Int8Array(0)
  private list = new Uint32Array(0)
  private room = new Int32Array(0)

  constructor(mesh: Roll) {
    this.mesh = mesh
  }

  /** The shape of each piece, and the sides of the lot: from close by, and then for each of the `cuts`. */
  add(pieces: readonly Piece[]): { shapes: number[]; views: Face[][] } {
    const { mesh } = this, start: number[] = [], far = pieces[0]?.cuts.length ?? 0
    let n = 0, near = 0, all = 0
    for (const { geo, cuts } of pieces) {
      start.push(n)
      n += geo.getAttribute('position').count
      near += geo.index?.count ?? 0
      for (const view of cuts) for (const c of view) all += c.corners.length
    }
    if (this.looks.length < n) this.looks = new Int8Array(n)
    if (this.list.length < near) this.list = new Uint32Array(near)
    if (this.room.length < near + all) this.room = new Int32Array(near + all)
    const { looks, list, room } = this, views: Facet[][] = []
    pieces.forEach(({ geo }, i) => { looks.set(facing(geo.getAttribute('normal')), start[i]) })
    for (let view = -1, used = 0; view < far; view++) {
      let m = 0
      pieces.forEach(({ geo, cuts }, i) => {
        for (const { corners, from } of view < 0 ? [{ corners: geo.index?.array ?? [], from: 0 }] : cuts[view] ?? []) for (let j = 0, first = (start[i] ?? 0) + from; j < corners.length; j++) list[m++] = (corners[j] as number) + first
      })
      views.push(facets(list.subarray(0, m), looks, room.subarray(used, used += m)))
    }
    const to = together(views, n), whole = this.lay(pieces, start, to, n), place = whole.getAttribute('position').array as Float32Array, base = mesh.getGeometryRangeAt(mesh.addGeometry(whole))?.vertexStart ?? 0
    const faces = views.map((sides) => sides.sort((a, b) => order(a) - order(b)).map((side): Face => {
      const { corners, way } = side
      for (let i = 0; i < corners.length; i++) corners[i] = to[corners[i] as number] as number
      const { box, ball, from } = extent(side, place)
      return { shape: mesh.addView(corners, base, box, ball), way, from }
    }))
    const shapes = pieces.map(({ geo }, i) => {
      const { boundingBox, boundingSphere } = bounds(geo), order = geo.index?.array ?? [], corners = room.subarray(0, order.length), first = start[i] ?? 0
      for (let j = 0; j < order.length; j++) corners[j] = to[(order[j] as number) + first] as number
      return mesh.addView(corners, base, boundingBox ?? new THREE.Box3(), boundingSphere ?? new THREE.Sphere())
    })
    return { shapes, views: faces }
  }

  /** The corners of all pieces in their new places, which are already in the mesh, without triangles. */
  private lay(pieces: readonly Piece[], start: readonly number[], to: Uint32Array, n: number): THREE.BufferGeometry {
    const out = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(new Uint32Array(0), 1))
    for (const [name, { array, itemSize, normalized }] of Object.entries(pieces[0]?.geo.attributes ?? {})) {
      // everything about a corner comes in fours of bytes, whatever is in them
      const place = this.mesh.next(name, n) ?? new (array.constructor as new (n: number) => THREE.TypedArray)(n * itemSize), size = (itemSize * array.BYTES_PER_ELEMENT) / 4, into = words(place)
      pieces.forEach(({ geo }, i) => { spread(words(geo.getAttribute(name).array), into, size, to, start[i] ?? 0) })
      out.setAttribute(name, new THREE.BufferAttribute(place, itemSize, normalized))
    }
    return out
  }
}

const words = (a: THREE.TypedArray): Uint32Array => new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4)
/** One loop for each size there is: this goes past every corner in town. */
function spread(from: Uint32Array, into: Uint32Array, size: number, to: Uint32Array, first: number): void {
  const n = from.length / size
  if (size === 1) for (let i = 0; i < n; i++) into[to[first + i] as number] = from[i] as number
  else if (size === 2) for (let i = 0, k = 0; i < n; i++, k += 2) {
    const at = (to[first + i] as number) * 2
    into[at] = from[k] as number
    into[at + 1] = from[k + 1] as number
  }
  else if (size === 3) for (let i = 0, k = 0; i < n; i++, k += 3) {
    const at = (to[first + i] as number) * 3
    into[at] = from[k] as number
    into[at + 1] = from[k + 1] as number
    into[at + 2] = from[k + 2] as number
  }
  else throw new Error(`No corner has ${size} words of anything`)
}
