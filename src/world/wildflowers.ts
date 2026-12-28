import * as THREE from 'three'
import { makeRng, TAU } from '../core/math.ts'
import { LOOK, plain, tints } from '../gfx/surface.ts'

/** Each bunch is rooted in a small patch. The vertex height determines
 * how much a blade bends, from a fixed root to a windblown tip. */
export function bunch(kind: number): THREE.InstancedBufferGeometry {
  const pos: number[] = [], normals: number[] = [], rgb: number[] = [], index: number[] = []
  const r = makeRng(2471)
  function vertex(x: number, y: number, z: number, tint: number, nx = 0, nz = 0) {
    pos.push(x, y, z)
    normals.push(nx, 1, nz)
    rgb.push(...new THREE.Color(tint).toArray())
    return pos.length / 3 - 1
  }
  const turn = (i: number, n: number) => i * TAU / n
  function leaves() {
    for (let j = 0; j < 10; ++j) {
      const a = j * 2.4, x = Math.cos(a), z = Math.sin(a)
      const w = r.range(.013, .023), h = r.range(.125, .324), b = r.range(.071, .214)
      const px = x * r.range(.017, .074), pz = z * r.range(.017, .074)
      const mid = r.pick([0x698d3b, 0x5e8940, 0x749845, 0x5b833f] as const)
      const end = r.pick([0xb6bf66, 0x9eba53, 0xc7c863, 0x94b355] as const)
      const start = pos.length / 3
      for (const side of [-1, 1]) vertex(px - z * w * side, 0, pz + x * w * side, 0x46582c, x, z)
      for (const side of [-1, 1]) vertex(px + x * b * .29 - z * w * side * .73, h * .666, pz + z * b * .29 + x * w * side * .73, mid, x * .7, z * .7)
      vertex(px + x * b, h, pz + z * b, end, x * .28, z * .28)
      index.push(start, start + 1, start + 2, start + 1, start + 3, start + 2, start + 2, start + 3, start + 4)
    }
  }
  function stalk(x: number, y: number, z: number) {
    for (const [dx, dz] of [[.009, 0], [0, .009]] as const) {
      const i = vertex(-dx, 0, -dz, 0x385324)
      vertex(dx, 0, dz, 0x385324)
      vertex(x - dx, y, z - dz, 0x899742)
      vertex(x + dx, y, z + dz, 0x899742)
      index.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    }
  }
  function daisy(x: number, y: number, z: number, poppy: boolean) {
    stalk(x, y, z)
    const n = poppy ? 5 : 8
    const root = vertex(x, y + .016, z, poppy ? 0x301d13 : 0xffbe13)
    const around = (a: number, d: number, h: number, tint: number) =>
      vertex(x + Math.cos(a) * d, y + h + Math.cos(a) * d * .36, z + Math.sin(a) * d, tint, -Math.cos(a) * .43, Math.sin(a) * .31)
    for (let j = 0; j < n; j++) {
      const a = turn(j, n), edge = Math.PI / n
      const warm = poppy ? 0xb4231d : 0xfdd04b, paper = poppy ? 0xff4935 : 0xfff6d9
      const i = around(a - edge, .026, .002, warm)
      around(a + edge, .026, .002, warm)
      around(a - edge * .87, .068, poppy ? .039 : .013, paper)
      around(a + edge * .87, .068, poppy ? .038 : .01, paper)
      around(a, r.range(.075, .088), poppy ? .044 : .015, paper)
      index.push(root, i, i + 1, i, i + 1, i + 2, i + 2, i + 1, i + 3, i + 2, i + 3, i + 4)
    }
  }
  function ears() {
    for (let j = 0; j < 3; j++) {
      const x = Math.cos(j * 2.3) * .131, z = Math.sin(j * 2.3) * .123, y = .449 + .06 * j
      stalk(x, y, z)
      const root = vertex(x, y - .035, z, 0xb78046)
      const tip = vertex(x * 1.83, y + .145, z * 1.83, 0xffe6a9)
      const at = pos.length / 3
      for (let k = 0; k < 4; k++) vertex(x * 1.35 + Math.cos(turn(k, 4)) * .031, y + .046, z * 1.35 + Math.sin(turn(k, 4)) * .031, 0xeab251)
      for (let k = 0; k < 4; k++) {
        const next = at + (k + 1) % 4
        index.push(root, at + k, next, tip, next, at + k)
      }
    }
  }
  if (kind === 0) leaves()
  else if (kind === 3) ears()
  else daisy(.071, kind === 2 ? .418 : .362, -.066, kind === 2)
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setIndex(index)
  plain(g, LOOK.matte)
  g.setAttribute('color', tints(Float32Array.from(rgb)))
  return g
}
