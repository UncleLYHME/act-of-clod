import * as THREE from 'three'
import { makeRng } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import { build } from '../gfx/tier.ts'
import { sign } from '../gfx/signs.ts'
import { skyDome, SUN } from '../gfx/sky.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'

/** The whole town is indoors. This is the studio: an oval wall with the sky painted on it, and a ceiling with more sky. */
export const STUDIO = { z: -20, rx: 74, rz: 122, wall: 34, top: 80 } as const

/** 1 on the wall, less inside. */
export const reach = (x: number, z: number): number => Math.hypot(x / STUDIO.rx, (z - STUDIO.z) / STUDIO.rz)
/** Point on the oval at angle `t`, `k` of the way out, and the way it faces (inwards). */
const oval = (t: number, k: number): { x: number; z: number; ry: number } => {
  const x = Math.sin(t) * STUDIO.rx * k, z = STUDIO.z + Math.cos(t) * STUDIO.rz * k
  return { x, z, ry: Math.atan2(-Math.sin(t) / STUDIO.rx, -Math.cos(t) / STUDIO.rz) }
}
/** Share of the full width left at height `y`. */
export const taper = (y: number): number => (y <= STUDIO.wall ? 1 : Math.sqrt(Math.max(0, 1 - ((y - STUDIO.wall) / (STUDIO.top - STUDIO.wall)) ** 2)))

const CENTRE = new THREE.Vector3(0, 4, STUDIO.z)
/** Height of the painted ceiling above a spot on the ground. */
const ceiling = (x: number, z: number): number => STUDIO.wall + (STUDIO.top - STUDIO.wall) * Math.sqrt(Math.max(0, 1 - reach(x, z) ** 2))
const RINGS = [-2, 12, 34, 50, 63, 73, 79, 80] as const, SIDES = 56

function shell(): { shapes: Shape[]; geometry: THREE.BufferGeometry } {
  const shapes: Shape[] = [], at = (i: number, y: number, out: number): THREE.Vector3 => {
    const p = oval((i / SIDES) * Math.PI * 2, taper(y))
    return new THREE.Vector3(p.x, y, p.z).add(new THREE.Vector3(p.x, y > STUDIO.wall ? (y - STUDIO.wall) * 2 : 0, p.z - STUDIO.z).normalize().multiplyScalar(out))
  }
  const position: number[] = [], index: number[] = []
  RINGS.forEach((y, r) => {
    for (let i = 0; i <= SIDES; i++) position.push(...at(i, y, 0).toArray())
    if (r === 0) return
    for (let i = 0; i < SIDES; i++) {
      const a = (r - 1) * (SIDES + 1) + i, b = a + SIDES + 1
      index.push(a, b, a + 1, a + 1, b, b + 1)
      const y0 = RINGS[r - 1] ?? 0
      // thick on the outside, so that nobody arrives fast enough to skip it
      shapes.push({ kind: 'hull', points: [0, 5].flatMap((o) => [at(i, y0, o), at(i + 1, y0, o), at(i, y, o), at(i + 1, y, o)]) })
    }
  })
  // where all the wedges meet, one lid over the lot
  shapes.push({ kind: 'box', half: [9, 2, 12], at: [0, STUDIO.top + 1.4, STUDIO.z] })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  return { shapes, geometry }
}

/** A hole in the sky, with the studio showing through. */
function scar(r: ReturnType<typeof makeRng>): THREE.Mesh {
  const b = new Batch(), star = (radius: number, rough: number): THREE.Shape => {
    const s = new THREE.Shape(), n = 15
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, d = radius * (1 + (i % 2 ? -1 : 1) * rough * r.range(0.4, 1))
      if (i) s.lineTo(Math.cos(a) * d, Math.sin(a) * d)
      else s.moveTo(Math.cos(a) * d, Math.sin(a) * d)
    }
    return s
  }
  b.put(new THREE.ShapeGeometry(star(2.1, 0.3)), 0xf5ead2, LOOK.plaster, 0, 0, 0.1).put(new THREE.ShapeGeometry(star(1.55, 0.26)), 0x7a4436, LOOK.brick, 0, 0, 0.14)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r.range(-0.2, 0.2), pts: [number, number, number][] = []
    for (let k = 0; k < 4; k++) pts.push([Math.cos(a + r.range(-0.14, 0.14)) * (1.6 + k * 1.1), Math.sin(a + r.range(-0.14, 0.14)) * (1.6 + k * 1.1), 0.1])
    b.pipe(pts, 0.045, 0x3a3450, LOOK.matte, 6)
  }
  const m = b.mesh(false)
  m.visible = false
  return m
}

/** The studio itself. Returns what puts the sky back together. */
export function studio(s: Site): () => void {
  const r = makeRng(61), { shapes, geometry } = shell(), scars = Array.from({ length: 7 }, () => scar(r)), chunks: Thing[] = []
  s.scene.add(skyDome(geometry, CENTRE), ...scars)
  const bright = (k: number): void => s.events.lights(k)
  const flicker = (): void => {
    s.sound.play('fizz')
    s.sound.play('disco')
    for (let i = 0; i < 14; i++) s.later(i * 0.22, () => bright(i === 13 ? 1 : i % 2 ? 0.75 : 0.12))
  }
  let next = 0, rest = 0
  for (let i = 0; i < 7; i++) {
    const b = new Batch().box(1.7, 1.3, 0.22, 0, 0, 0, 0x86c5d8, LOOK.matte, 0.02, { rz: i }).box(1.5, 1.1, 0.12, 0, 0, -0.12, 0xf5ead2, LOOK.plaster, 0.02, { rz: i })
    chunks.push(s.add({ name: 'Piece of sky', cover: 'building', value: 300, nature: 'loose', offstage: true, rubble: true, at: [0, -30, i * 3], mass: 30, shapes: [{ kind: 'box', half: [0.8, 0.6, 0.13] }], object: b.mesh() }))
  }
  s.add({
    name: 'The sky', cover: 'building', value: 700, nature: 'fixed', at: [0, 0, 0], shapes: [...shapes, ...mural(s)], bounce: 0.35, debris: { bit: 'crumb', color: [0x86c5d8, 0xf5ead2, 0xffd3a1], n: 26 },
    onStrike: (_, hit) => {
      if (hit.speed < 6 || (hit.by && hit.by.mass < 20) || s.time < rest) return 0
      rest = s.time + 0.3
      const out = new THREE.Vector3(-hit.at.x / STUDIO.rx ** 2, hit.at.y > STUDIO.wall ? -(hit.at.y - STUDIO.wall) / (STUDIO.top - STUDIO.wall) ** 2 : 0, -(hit.at.z - STUDIO.z) / STUDIO.rz ** 2).normalize()
      const m = scars[next % scars.length], chunk = chunks[next % chunks.length]
      next++
      if (m) {
        m.position.copy(hit.at).addScaledVector(out, 0.05)
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out)
        m.scale.setScalar(0.7 + Math.min(1, hit.speed / 34) * 0.8)
        m.visible = true
      }
      if (chunk) {
        if (chunk.state !== 'gone') chunk.remove()
        chunk.appear(hit.at.clone().addScaledVector(out, 1.6))
        chunk.body.setLinvel({ x: out.x * 5, y: 2, z: out.z * 5 }, true)
        chunk.body.setAngvel({ x: 2, y: 1, z: 3 }, true)
      }
      s.sound.play('crunch', { at: hit.at })
      s.sound.play('glass', { k: 0.5, at: hit.at })
      if (!hit.by) {
        const lamp = hit.at.clone().sub(CENTRE).normalize().dot(SUN) > 0.985
        s.events.secret(lamp ? 'sun' : 'sky', hit.at.clone(), out)
        if (lamp) flicker()
      }
      return 0
    },
  })
  return () => {
    for (const m of scars) m.visible = false
    bright(1)
  }
}

/** A flat: a street, seen from the front, two centimetres deep. */
function flat(b: Batch, r: ReturnType<typeof makeRng>, w: number, h: number): void {
  const tones = [0xc98f6f, 0xd9b48a, 0xb97a6a, 0xa99aa8, 0xc9a27a, 0x9f8fa0] as const, n = r.int(2, 3)
  let x = -w / 2
  for (let i = 0; i < n; i++) {
    const bw = i === n - 1 ? w / 2 - x : (w / n) * r.range(0.8, 1.2), bh = h * r.range(0.72, 1), c = r.pick(tones)
    b.box(bw, bh, 0.12, x + bw / 2, bh / 2, 0, c, LOOK.towers, 0).box(bw + 0.3, 0.5, 0.22, x + bw / 2, bh, 0, 0xd9c4a5, LOOK.matte, 0)
    if (r.chance(0.5)) b.box(bw * 0.3, 2.4, 0.12, x + bw * 0.4, bh + 1.2, 0, 0x8a5a40, LOOK.wood, 0)
    x += bw
  }
  // the side nobody was supposed to see
  for (const y of [1, h * 0.35, h * 0.66]) b.box(w, 0.14, 0.1, 0, y, -0.12, 0xc79a62, LOOK.wood, 0)
  for (const e of [-1, 0, 1]) b.box(0.14, h * 0.7, 0.1, e * w * 0.42, h * 0.35, -0.12, 0xc79a62, LOOK.wood, 0)
  for (const e of [-1, 1]) b.box(0.12, h * 0.55, 0.12, e * w * 0.3, h * 0.24, -h * 0.1, 0xc79a62, LOOK.wood, 0, { rx: 0.4 })
}

/** The rest of the city. Plywood. Goes over if you lean on it and through if you do not stop. */
export function backdrop(s: Site, busy: (x: number, z: number, pad: number) => boolean): void {
  const r = makeRng(31)
  for (let i = 0; i < 46; i++) {
    const t = (i / 46) * Math.PI * 2, p = oval(t, 0.93), w = r.range(9, 12), h = r.range(13, 25)
    if (Math.abs(p.z + 8) < 9 || busy(p.x, p.z, 5)) continue
    const id = s.goods.of(`flat${i}`, (k) => flat(k, r, w, h), [p.x, 0, p.z], p.ry)
    // the mesh is built from the ground up, the body has its origin in the middle
    const pivot = new THREE.Vector3()
    s.add({
      name: 'Skyline, plywood', cover: 'building', value: 520, nature: 'bolted', at: [p.x, h / 2, p.z], ry: p.ry, mass: 55, grip: 130, friction: 0.8, bounce: 0.05, shapes: [{ kind: 'box', half: [w / 2, h / 2 - 0.05, 0.14] }],
      debris: { bit: 'crumb', color: [0xc79a62, 0xd9b48a, 0xb97a6a], n: 44 }, skin: { place: (q, rot) => s.goods.place(id, pivot.set(0, -h / 2, 0).applyQuaternion(rot).add(q), rot), show: (on) => s.goods.show(id, on) },
      onKnock: (t) => s.sound.play('snap', { at: t.body.translation() }),
      onStrike: (me, hit) => {
        if (hit.speed < 13) return 0
        s.particles.burst('crumb', hit.at, { n: 46, speed: 8, size: 0.34, life: 4, color: [0xc79a62, 0xd9b48a, 0xb97a6a, 0xa99aa8], spread: 2, push: { x: hit.v.x * 0.5, y: hit.v.y * 0.4 + 2, z: hit.v.z * 0.5 } })
        s.particles.burst('puff', hit.at, { n: 6, speed: 4, size: 0.5, life: 1.2, color: 0xe8d9b5, spread: 1.5 })
        s.sound.play('crunch', { at: hit.at })
        s.sound.play('snap', { at: hit.at })
        me.remove()
        return 0.78
      },
    })
  }
}

/** The far side of town is paint on the wall. Returns something solid to put behind every brush stroke. */
function mural(s: Site): Shape[] {
  const r = makeRng(47), b = s.scenery, shapes: Shape[] = [], DEEP = 1.6
  for (let i = 0; i < 64; i++) {
    const t = (i / 64) * Math.PI * 2 + 0.03, p = oval(t, 0.988), w = r.range(8, 13), h = r.range(17, 32), c = new THREE.Color(r.pick([0xb9a5b8, 0xc9b4a8, 0xa99cb8, 0xd0b59a]))
    b.at(p.x, 0, p.z, p.ry, () => b.box(w, h, 0.1, 0, h / 2, 0, c, LOOK.towers, 0).box(w * 0.5, h * 0.22, 0.1, w * 0.1, h * 1.1, 0, c, LOOK.towers, 0))
    for (const [hw, hh, x, y] of [[w / 2, h / 2, 0, h / 2], [w / 4, h * 0.11, w * 0.1, h * 1.1]] as const) {
      const back = 0.05 - DEEP
      shapes.push({ kind: 'box', half: [hw, hh, DEEP], at: [p.x + Math.cos(p.ry) * x + Math.sin(p.ry) * back, y, p.z - Math.sin(p.ry) * x + Math.cos(p.ry) * back], ry: p.ry })
    }
  }
  return shapes
}

/** Where the crossing leaves town. The traffic knows something you do not. */
export function tunnels(s: Site): void {
  const x = 67.5, half = 5.4, tall = 6.6
  for (const e of [-1, 1] as const) {
    const b = new Batch(), rock = 0x9a8578
    b.box(1.4, 11, 5, 0, 5.5, -half - 2.5, rock, LOOK.brick, 0.2).box(1.4, 11, 5, 0, 5.5, half + 2.5, rock, LOOK.brick, 0.2).box(1.4, 4.6, half * 2, 0, tall + 2.2, 0, rock, LOOK.brick, 0.2)
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI
      b.box(1.7, 1, 1.5, 0, 1.4 + Math.sin(a) * 5.2, Math.cos(a) * 5.3, 0xe5d2b5, LOOK.plaster, 0.1, { rx: -a })
    }
    b.box(0.1, tall, half * 2, 0.3 * e, tall / 2, 0, 0x14121f, LOOK.matte, 0)
    const g = new THREE.Group(), text = sign(['TUNNEL', 'PLEASE DO NOT CHECK'], 7.4, 1.5, { bg: '#24345c', ink: '#f6ecd2' })
    text.position.set(-0.76 * e, tall + 2.9, 0)
    text.rotation.y = (-e * Math.PI) / 2
    g.add(b.mesh(), text)
    const slab = (z: number, y: number, hz: number, hy: number): Shape => ({ kind: 'box', half: [0.7, hy, hz], at: [0, y, z] })
    s.add({ name: 'Tunnel, painted on', cover: 'building', value: 900, nature: 'fixed', at: [e * x, 0, -8], object: g, shapes: [slab(-half - 2.5, 5.5, 2.5, 5.5), slab(half + 2.5, 5.5, 2.5, 5.5), slab(0, tall + 2.2, half, 2.3), { kind: 'box', half: [0.3, tall / 2, half], at: [e * 0.35, tall / 2, 0] }], bounce: 0.5, debris: { bit: 'star', color: [0xf2c23a, 0xe5d2b5], n: 24 }, onStrike: (_, hit) => {
      if (!hit.by && hit.at.y < tall && Math.abs(hit.at.z + 8) < half) s.events.secret('tunnel', hit.at.clone(), new THREE.Vector3(-e, 0, 0))
      return 0
    } })
  }
}

/** Clouds, on strings. The big lamp behind them is the sun. */
export function flies(s: Site): void {
  const r = makeRng(9)
  for (let i = 0; i < 11; i++) {
    const t = (i / 11) * Math.PI * 2 + r.range(-0.2, 0.2), p = oval(t, r.range(0.5, 0.74)), y = r.range(41, 53), kind = i % 3
    const g = new THREE.Group()
    g.add(prototypeCloud(kind))
    // thinner than a dot of a phone is a row of dashes
    const string = new Batch(), thick = build.coarse ? 0.09 : 0.05
    for (const e of [-1, 1]) {
      // all the way up, and a bit into the plaster
      const long = ceiling(p.x + Math.cos(p.ry) * e * 2.6, p.z - Math.sin(p.ry) * e * 2.6) - y
      string.cyl(thick, thick, long, e * 2.6, long / 2, 0, 0x6a6478, LOOK.matte, 5).cyl(0.35, 0.35, 0.3, e * 2.6, long - 1.3, 0, 0xc0c4c8, LOOK.metal, 12)
    }
    const lines = string.mesh(false)
    lines.position.set(p.x, y + 1, p.z)
    lines.rotation.y = p.ry
    s.scene.add(lines)
    s.add({
      name: 'Cloud, on a string', cover: 'street', value: 1100, nature: 'bolted', at: [p.x, y, p.z], ry: p.ry, mass: 30, grip: 160, bounce: 0.7, spring: 0.8, friction: 0.9, shapes: [{ kind: 'ball', r: 2.1 }, { kind: 'ball', r: 1.6, at: [3, -0.2, 0] }, { kind: 'ball', r: 1.6, at: [-3, -0.2, 0] }],
      debris: { bit: 'puff', color: [0xfff6e8, 0xf5e6d8], n: 30 }, object: g, onKnock: (me) => { lines.visible = false; s.sound.play('boing', { at: me.home.p }); s.sound.play('snap', { at: me.home.p }); s.events.secret('cloud', p3(p.x, y, p.z), new THREE.Vector3()) }, onReset: () => { lines.visible = true },
    })
  }
}
const p3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
function prototypeCloud(kind: number): THREE.Mesh {
  const r = makeRng(kind + 3), b = new Batch()
  for (let k = 0; k < 9; k++) {
    const t = (k / 8) * 2 - 1, q = 1.1 + (1 - t * t) * 1.5 * r.range(0.8, 1.15)
    b.gem(q, 3, t * 4.6, q * 0.35 - 0.5, r.range(-0.6, 0.6), 0xfff3e2, LOOK.glow, { s: [1, 0.75, 1] })
  }
  return b.mesh()
}
