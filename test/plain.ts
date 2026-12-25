import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Batch, Detail } from '../src/gfx/batch.ts'
import { looks, tints } from '../src/gfx/surface.ts'

/**
 * The plain way to do what `Kit.finish` does with lists of corners: every view of every piece baked by itself, glued to
 * its neighbours, taken apart by the way its faces look, and every part with corners of its own. Slow, takes a lot of
 * room, and there is nothing in it to get wrong. Only here to be compared with.
 */
export interface PlainSide { geometry: THREE.BufferGeometry; way: readonly number[] | null; from: number }

interface Part { geo: THREE.BufferGeometry; frame: THREE.Matrix4; color: THREE.Color; look: readonly [number, number, number, number] }
const partsOf = (b: Batch): readonly Part[] => (b as unknown as { parts: readonly Part[] }).parts

/** One piece from close by, and what is left of it in each view. Before `bake`, which empties the batch. */
export function plainPiece(b: Batch, views: readonly Detail[]): THREE.BufferGeometry[] {
  const parts = partsOf(b)
  return [bake(parts), ...views.map((v) => bake(parts.flatMap((p) => left(p, v))))]
}

function left(part: Part, { long, wide, flat }: Detail): Part[] {
  const { geo, frame: { elements: e } } = part
  geo.computeBoundingBox()
  const box = geo.boundingBox?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(), size = [0, 1, 2].map((k) => box.getComponent(k) * Math.hypot(e[k * 4] ?? 0, e[k * 4 + 1] ?? 0, e[k * 4 + 2] ?? 0)), [thin = 0, middle = 0, most = 0] = size.toSorted((a, b) => a - b)
  if (most < long || middle < wide) return []
  return thin < flat ? [{ ...part, geo: slab(geo, size.indexOf(thin)) }] : [part]
}

/** Only the triangles that look along `axis`, each with three corners to itself. */
function slab(g: THREE.BufferGeometry, axis: number): THREE.BufferGeometry {
  const all = g.index ? g.toNonIndexed() : g, p = all.getAttribute('position'), n = all.getAttribute('normal'), place: number[] = [], normal: number[] = []
  for (let i = 0; i < p.count; i += 3) {
    const tri = [i, i + 1, i + 2]
    if (tri.every((v) => Math.abs(n.getComponent(v, axis)) > 0.5)) for (const v of tri) {
      place.push(p.getX(v), p.getY(v), p.getZ(v))
      normal.push(n.getX(v), n.getY(v), n.getZ(v))
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(place, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
}

function bake(parts: readonly Part[]): THREE.BufferGeometry {
  const place: number[] = [], normal: number[] = [], color: number[] = [], look: number[] = [], index: number[] = [], V = new THREE.Vector3(), turn = new THREE.Matrix3()
  for (const { geo, frame, color: c, look: l } of parts) {
    const p = geo.getAttribute('position'), n = geo.getAttribute('normal'), first = place.length / 3
    turn.getNormalMatrix(frame)
    for (let i = 0; i < p.count; i++) {
      place.push(...V.fromBufferAttribute(p, i).applyMatrix4(frame).toArray())
      const k = turn.elements, x = n.getX(i), y = n.getY(i), z = n.getZ(i)
      V.set(k[0] * x + k[3] * y + k[6] * z, k[1] * x + k[4] * y + k[7] * z, k[2] * x + k[5] * y + k[8] * z)
      normal.push(...V.divideScalar(V.length() || 1).toArray())
      color.push(c.r, c.g, c.b)
      look.push(...l)
    }
    for (let i = 0; i < (geo.index?.count ?? p.count); i++) index.push(first + (geo.index?.getX(i) ?? i))
  }
  const from = Float32Array.from(normal), facing = new Int8Array((normal.length / 3) * 4)
  from.forEach((x, i) => { facing[Math.floor(i / 3) * 4 + (i % 3)] = Math.round(x * 127) })
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(place, 3)).setAttribute('normal', new THREE.BufferAttribute(facing, 4, true))
    .setAttribute('color', tints(Float32Array.from(color))).setAttribute('aLook', looks(Float32Array.from(look))).setIndex(index)
}

const WAYS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const
/** Pieces glued together and taken apart by the way their faces look: a way with fewer than 40 triangles goes with whatever is crooked. */
export function plainSides(pieces: readonly THREE.BufferGeometry[]): PlainSide[] {
  const g = mergeGeometries([...pieces]).toNonIndexed(), n = g.getAttribute('normal'), p = g.getAttribute('position'), groups: number[][] = WAYS.map(() => []), rest: number[] = []
  for (let i = 0; i < n.count; i += 3) {
    const k = WAYS.findIndex((w) => [i, i + 1, i + 2].every((v) => n.getX(v) * w[0] + n.getY(v) * w[1] + n.getZ(v) * w[2] > 0.999))
    ;(groups[k] ?? rest).push(i, i + 1, i + 2)
  }
  const pick = (list: readonly number[]): THREE.BufferGeometry => {
    const out = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(g.attributes)) {
      const array = a.array.slice(0, list.length * a.itemSize)
      list.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) array[i * a.itemSize + k] = a.array[v * a.itemSize + k] ?? 0 })
      out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize, a.normalized))
    }
    return out
  }
  const out: PlainSide[] = []
  groups.forEach((list, k) => {
    const way = WAYS[k]
    if (!way || list.length < 40 * 3) rest.push(...list)
    else out.push({ geometry: pick(list), way, from: Math.min(...list.map((v) => p.getX(v) * way[0] + p.getY(v) * way[1] + p.getZ(v) * way[2])) })
  })
  if (rest.length) out.push({ geometry: pick(rest), way: null, from: -Infinity })
  return out
}
