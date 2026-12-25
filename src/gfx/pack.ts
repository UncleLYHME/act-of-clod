import * as THREE from 'three'
import type { Cut } from './batch.ts'
import { bounds } from './bounds.ts'
import { extent, facets, facing, together, type Facet } from './facets.ts'
import type { Roll } from './roll.ts'

/** Something that can come loose, and what is left of it in each view from further away. */
export interface Piece { geo: THREE.BufferGeometry; cuts: readonly (readonly Cut[])[] }
/** One side of the lot of them. `shape` is its number in the mesh. */
export interface Face extends Pick<Facet, 'way'> { shape: number; from: number }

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
  private readonly words = new Map<string, Uint32Array>()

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
      for (const c of cuts.flat()) all += c.corners.length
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
    const faces = views.map((sides) => sides.map((side): Face => {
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

  /** The corners of all pieces in their new places, without triangles. */
  private lay(pieces: readonly Piece[], start: readonly number[], to: Uint32Array, n: number): THREE.BufferGeometry {
    const out = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(new Uint32Array(0), 1))
    for (const [name, { array, itemSize, normalized }] of Object.entries(pieces[0]?.geo.attributes ?? {})) {
      // everything about a corner comes in fours of bytes, whatever is in them
      const size = (itemSize * array.BYTES_PER_ELEMENT) / 4
      let into = this.words.get(name)
      if (!into || into.length < n * size) this.words.set(name, into = new Uint32Array(n * size))
      pieces.forEach(({ geo }, i) => {
        const a = geo.getAttribute(name).array
        spread(new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4), into, size, to, start[i] ?? 0)
      })
      out.setAttribute(name, new THREE.BufferAttribute(new (array.constructor as new (b: ArrayBufferLike, from: number, n: number) => THREE.TypedArray)(into.buffer, 0, n * itemSize), itemSize, normalized))
    }
    return out
  }
}

function spread(from: Uint32Array, into: Uint32Array, size: number, to: Uint32Array, first: number): void {
  for (let i = 0, v = first; i < from.length; v++) for (let k = 0, at = (to[v] as number) * size; k < size; k++) into[at++] = from[i++] as number
}
