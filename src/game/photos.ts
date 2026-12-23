import * as THREE from 'three'
import { Doll } from '../actor/doll.ts'
import { hair } from '../actor/hair.ts'
import { outfitOf } from '../actor/outfits.ts'
import { accessories } from '../actor/wardrobe.ts'
import type { Person } from '../core/save.ts'
import { Batch, fine } from '../gfx/batch.ts'
import { LOOK, surfaceUniforms } from '../gfx/surface.ts'
import type { Item } from '../rules/catalogue.ts'
import type { PersonId } from '../rules/people.ts'
import { stageOf } from '../rules/wear.ts'

const SIZE = 224, UP = { rx: Math.PI / 2 }

/** Things in the shop that nobody wears. */
const PROPS = {
  bomb: (b) => {
    b.box(0.5, 0.36, 0.14, 0, 0, 0, 0x8a5227, LOOK.paint, 0.03).box(0.506, 0.02, 0.146, 0, 0.07, 0, 0x5b3216, LOOK.paint, 0.006).pipe([[-0.09, 0.18, 0], [-0.07, 0.25, 0], [0.07, 0.25, 0], [0.09, 0.18, 0]], 0.016, 0x3c2212, LOOK.paint, 10)
    for (let i = 0; i < 3; i++) b.cyl(0.045, 0.045, 0.3, 0, -0.1 + i * 0.09, 0.115, 0xd9303a, LOOK.matte, 14, { rz: Math.PI / 2 })
    for (const x of [-0.09, 0.09]) b.box(0.03, 0.3, 0.1, x, -0.01, 0.115, 0x22242e, LOOK.rubber, 0.005)
    b.cyl(0.075, 0.075, 0.04, 0, -0.01, 0.175, 0xf5f2ea, LOOK.gloss, 24, UP).ring(0.075, 0.012, 0, -0.01, 0.195, 0xd9b04a, LOOK.metal).box(0.01, 0.055, 0.01, 0, 0.012, 0.2, 0x14121f, LOOK.matte, 0).box(0.04, 0.01, 0.01, 0.017, -0.01, 0.2, 0x14121f, LOOK.matte, 0).pipe([[0.15, 0.08, 0.12], [0.22, 0.2, 0.14], [0.31, 0.24, 0.1]], 0.01, 0xf0e6d2, LOOK.matte, 8).ball(0.035, 0.32, 0.25, 0.1, 0xffb04a, LOOK.glow)
  },
  rage: (b) => {
    for (const [x, z, r] of [[-0.24, -0.1, 0.1], [0.22, -0.1, 0.1], [0, 0.08, 0.13]] as const) b.cyl(r, r * 0.76, r * 2.4, x, r * 1.2 - 0.2, z, 0xf5f2ea, LOOK.paint, 22).cyl(r * 0.94, r * 0.84, r * 1.05, x, r * 1.15 - 0.2, z + 0.004, 0xb9763f, LOOK.matte, 22, { s: [1.06, 1, 1.06] }).cyl(r * 1.1, r * 1.1, r * 0.2, x, r * 2.45 - 0.2, z, 0x22242e, LOOK.gloss, 22)
    for (const s of [-1, 1]) b.box(0.07, 0.018, 0.02, s * 0.042, 0, 0.215, 0x22242e, LOOK.matte, 0, { rz: -s * 0.5 }).ball(0.014, s * 0.04, -0.03, 0.212, 0x22242e, LOOK.gloss)
  },
  bribe: (b) => {
    b.cyl(0.33, 0.24, 0.05, 0, -0.17, 0, 0x8fc6d8, LOOK.gloss, 30)
    for (const [i, [x, y, z]] of [[-0.14, -0.12, 0.06], [0.13, -0.12, 0.08], [0, -0.12, -0.12], [-0.05, -0.065, 0.05], [0.07, -0.06, -0.03], [0, 0, 0.02]].entries()) {
      b.cyl(0.115, 0.115, 0.045, x ?? 0, y ?? 0, z ?? 0, i % 2 ? 0xc98a4a : 0xd9a05c, LOOK.matte, 18, { rx: i * 0.09, rz: i * 0.05 })
      for (let k = 0; k < 6; k++) b.ball(0.017, (x ?? 0) + Math.cos(k * 1.05 + i) * 0.065, (y ?? 0) + 0.026, (z ?? 0) + Math.sin(k * 1.05 + i) * 0.065, 0x4a2a1a, LOOK.gloss)
    }
  },
  tape: (b) => { b.ring(0.2, 0.085, 0, 0, 0, 0xcf2f26, LOOK.gloss, { s: [1, 1, 1.3] }, 36).ring(0.135, 0.03, 0, 0, 0, 0xc79a62, LOOK.wood, { s: [1, 1, 3.4] }, 32).box(0.4, 0.03, 0.2, 0.18, -0.27, 0.02, 0xcf2f26, LOOK.gloss, 0.006, { rz: -0.06 }).box(0.03, 0.05, 0.2, 0.385, -0.285, 0.02, 0xf5f2ea, LOOK.metal, 0.004) },
  temper: (b) => {
    b.ball(0.25, 0, 0, 0, 0xe0392e, LOOK.rubber, { s: [1.08, 0.94, 1] })
    for (const s of [-1, 1]) b.ball(0.062, s * 0.095, 0.03, 0.21, 0xfffaf0, LOOK.gloss, { s: [1, 1, 0.6] }).ball(0.026, s * 0.085, 0.02, 0.25, 0x14121f, LOOK.gloss).box(0.13, 0.034, 0.04, s * 0.1, 0.105, 0.225, 0x3a1410, LOOK.matte, 0.01, { rz: s * 0.45 }).ball(0.05, s * 0.26, 0.2, -0.02, 0xf5f2ea, LOOK.matte).ball(0.035, s * 0.32, 0.27, -0.02, 0xf5f2ea, LOOK.matte)
    b.box(0.15, 0.05, 0.03, 0, -0.1, 0.235, 0xf5f2ea, LOOK.gloss, 0.008)
    for (const x of [-0.045, 0, 0.045]) b.box(0.007, 0.05, 0.034, x, -0.1, 0.237, 0x3a1410, LOOK.matte, 0)
  },
  premium: (b) => { b.box(0.62, 0.39, 0.02, 0, 0, 0, 0xe8b23c, LOOK.metal, 0.02, { rz: 0.12 }).box(0.62, 0.07, 0.024, 0, 0.11, 0.001, 0x22242e, LOOK.gloss, 0, { rz: 0.12 }).box(0.09, 0.07, 0.03, -0.19, 0.0, 0.002, 0xf5f2ea, LOOK.metal, 0.01, { rz: 0.12 }); for (let i = 0; i < 4; i++) b.box(0.09, 0.022, 0.026, -0.17 + i * 0.12, -0.1 + i * 0.0145, 0.002, 0x8a5a10, LOOK.matte, 0, { rz: 0.12 }) },
  hospital: (b) => { b.box(0.52, 0.38, 0.2, 0, -0.02, 0, 0x2f9a68, LOOK.gloss, 0.04).box(0.09, 0.26, 0.02, 0, -0.02, 0.105, 0xf5f2ea, LOOK.matte, 0.004).box(0.26, 0.09, 0.022, 0, -0.02, 0.105, 0xf5f2ea, LOOK.matte, 0.004).pipe([[-0.1, 0.17, 0], [-0.08, 0.25, 0], [0.08, 0.25, 0], [0.1, 0.17, 0]], 0.02, 0xf5f2ea, LOOK.gloss, 10).cyl(0.1, 0.1, 0.13, 0.27, -0.14, 0.17, 0xf5f0e4, LOOK.matte, 22, UP).ring(0.05, 0.012, 0.27, -0.14, 0.236, 0xd9d0bc, LOOK.matte).box(0.03, 0.02, 0.13, 0.27, -0.24, 0.17, 0xe8a5a0, LOOK.matte, 0) },
} satisfies Record<string, (b: Batch) => void>
export type PropId = keyof typeof PROPS

/** Small pictures of everything in the shop, taken the first time they are asked for. */
export class Photos {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20)
  private readonly film = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, type: THREE.HalfFloatType })
  private readonly album = new Map<string, string>()
  /** The last portrait of everybody. Older ones are thrown away, or a long day of accidents fills the memory. */
  private readonly latest = new Map<PersonId, string>()

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer
    const key = new THREE.DirectionalLight(0xfff0dc, 2.5), rim = new THREE.DirectionalLight(0xbfd8ff, 0.9)
    key.position.set(-2, 3, 4)
    rim.position.set(3, 1.5, -2)
    this.scene.add(key, rim, new THREE.HemisphereLight(0xeaf2ff, 0xb09a80, 1.35))
  }

  item(i: Item): string {
    return this.take(i.id, () => {
      const g = new THREE.Group(), o = outfitOf(i.who)
      if (i.slot === 'hair' || i.slot === 'eyes') {
        // a shop dummy, so that it is clear which way up it goes
        const b = new Batch().ball(0.24, 0, 0.02, 0, 0xe9e2d4, LOOK.matte, { s: [0.96, 1.08, 1] }).cyl(0.075, 0.09, 0.2, 0, -0.3, -0.02, 0xe9e2d4, LOOK.matte, 18).cyl(0.15, 0.16, 0.03, 0, -0.41, -0.02, 0x5b3216, LOOK.wood, 24)
        if (i.slot === 'hair') hair(b, i.id, o.hair)
        g.add(b.mesh(false))
      }
      if (i.slot !== 'hair') for (const { part, mesh } of accessories({ [i.slot]: i.id }, o)) {
        // a pair goes side by side
        if (part.endsWith('L')) mesh.position.x += 0.13
        if (part.endsWith('R')) mesh.position.x -= 0.13
        g.add(mesh)
      }
      return { g, turn: i.slot === 'back' ? Math.PI + 0.5 : i.slot === 'feet' ? 0.65 : 0.42 }
    })
  }
  prop(id: PropId): string {
    return this.take(`prop ${id}`, () => {
      const b = new Batch()
      PROPS[id](b)
      return { g: b.mesh(false), turn: id === 'temper' || id === 'premium' ? 0.2 : 0.45 }
    })
  }
  /** As they are today, clothes, bandages and all. */
  person(id: PersonId, p: Person): string {
    const look = JSON.stringify([p.worn, Object.entries(p.wear).map(([k, v]) => [k, stageOf(v)])])
    const name = `${id} ${look}`, old = this.latest.get(id)
    if (old && old !== name) this.album.delete(old)
    this.latest.set(id, name)
    return this.take(name, () => {
      const d = fine(() => new Doll(outfitOf(id), p.worn))
      d.treat(p.wear)
      return { g: d.bust(), turn: 0.3, face: true }
    })
  }

  private take(name: string, pose: () => { g: THREE.Object3D; turn: number; face?: boolean }): string {
    const old = this.album.get(name)
    if (old) return old
    const { g, turn, face } = pose(), { renderer: r, scene, camera, film } = this
    scene.add(g)
    const box = new THREE.Box3()
    g.updateMatrixWorld(true)
    g.traverseVisible((o) => { if (o instanceof THREE.Mesh) box.expandByObject(o, true) })
    const at = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
    // people from the shoulders up, however tall the hat is
    const reach = face ? size.y * 0.36 : size.length() * 0.41
    if (face) at.y = box.max.y - size.y * 0.33
    const far = reach / Math.sin((camera.fov * Math.PI) / 360)
    camera.position.set(at.x + Math.sin(turn) * far, at.y + far * (face ? 0.03 : 0.2), at.z + Math.cos(turn) * far)
    camera.lookAt(at)
    // the weather stays outside
    const u = surfaceUniforms, was = { lit: u.uLit.value, wet: u.uWet.value, snow: u.uSnow.value, peep: u.uPeep.value.clone() }, back = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), target = r.getRenderTarget()
    u.uLit.value = 1
    u.uWet.value = u.uSnow.value = 0
    u.uPeep.value.set(0, 0, 0, 0)
    r.setClearColor(0, 0)
    r.setRenderTarget(film)
    r.clear()
    r.render(scene, camera)
    const raw = new Uint16Array(SIZE * SIZE * 4)
    r.readRenderTargetPixels(film, 0, 0, SIZE, SIZE, raw)
    r.setRenderTarget(target)
    r.setClearColor(back, alpha)
    u.uLit.value = was.lit
    u.uWet.value = was.wet
    u.uSnow.value = was.snow
    u.uPeep.value.copy(was.peep)
    scene.remove(g)
    g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    const url = develop(raw)
    this.album.set(name, url)
    return url
  }
}

/** Light into ink. */
function develop(raw: Uint16Array): string {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')
  canvas.width = canvas.height = SIZE
  if (!c) return ''
  const out = c.createImageData(SIZE, SIZE), half = THREE.DataUtils.fromHalfFloat
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const from = ((SIZE - 1 - y) * SIZE + x) * 4, to = (y * SIZE + x) * 4, a = half(raw[from + 3] ?? 0)
    if (a <= 0) continue
    for (let k = 0; k < 3; k++) {
      // edges come out mixed with nothing: take the nothing back out
      const v = half(raw[from + k] ?? 0) / a, soft = v / (1 + v * 0.22)
      out.data[to + k] = 255 * Math.min(1, soft <= 0.0031308 ? soft * 12.92 : 1.055 * soft ** (1 / 2.4) - 0.055)
    }
    out.data[to + 3] = 255 * Math.min(1, a)
  }
  c.putImageData(out, 0, 0)
  return canvas.toDataURL('image/png')
}
