import * as THREE from 'three'
import { breathe } from '../core/breathe.ts'
import { bounds } from './bounds.ts'
import { Distant, type Copy } from './distant.ts'
import { surface } from './surface.ts'
import { LAYER } from './layers.ts'
import { rest, type Rest } from './rest.ts'
import { Roll } from './roll.ts'
import { simplifier } from './simplify.ts'
import type { Tier } from './tier.ts'

/** Below this it is not worth a pool of its own. */
const FEW = 12
/** Don't make extra copies of large meshes unless they already have lighter drawings. */
const HUGE = 12000

/** The size of a pixel, in metres, once something is out of reach, again from down the road, and again from right across town. The second will also do for a shadow. */
const CELLS = [0.05, 0.12, 0.36] as const
/** How many times further away than the first the other two start. */
const DOWN_THE_ROAD = 2.5, ACROSS_TOWN = 5
/** Metres from which a ball of one metre has no shadow worth mentioning. */
const SHADOW = 90
/** A few shapes, such as sprays of leaves, disappear if their corners
 * are welded together. Their artist supplies the three smaller views. */
export const silhouettes = new WeakMap<THREE.BufferGeometry, readonly [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry]>()

/** Some ordinary stock also needs to stay with its parent. A signal
 * without its lights would give a driver the wrong message. */
const integral = new WeakSet<THREE.BufferGeometry>()
export function keepWithParent(mesh: THREE.Mesh): THREE.Mesh {
  integral.add(mesh.geometry)
  return mesh
}

/** `shapes`: whole, out of reach, down the road, across town. Null is too small to see from there. */
interface Member {
  mesh: THREE.Mesh
  geometry: THREE.BufferGeometry
  id: number
  seen: boolean
  tiny: boolean
  kept: boolean
  copy?: Copy
  separate: boolean
  shapes: readonly (number | null)[]
  r: number
  level: number
  /** What it hangs from, if that hardly ever moves, and the last thing heard from there. */
  rest: Rest | null
  news: number
}
interface Tub { material: THREE.Material; all: Roll; members: Member[] }

const V = new THREE.Vector3()

const layout = (g: THREE.BufferGeometry): string => (g.index ? Object.entries(g.attributes).map(([k, a]) => `${k}${a.itemSize}${a.array.constructor.name}`).sort().join() : '')

/**
 * Draws every ordinary mesh in a scene in one go. A phone minds being asked a thousand times far more than it minds
 * a thousand things. The meshes stay where they are and are moved, hidden and thrown about as ever; they are only
 * not drawn by themselves any more.
 */
export class Pool {
  /** Damaged or repainted pieces drawing independently of the shared shapes. */
  readonly separate = new Set<THREE.Mesh>()
  private readonly scene: THREE.Scene
  private readonly tubs: Tub[] = []
  private frame = 0
  private readonly eye = new THREE.Vector3(Infinity, 0, 0)
  /** Metres within which everything has all its corners. */
  fine = 90
  private sharp = 260

  set care({ fine, sharp }: Pick<Tier, 'fine' | 'sharp'>) {
    this.fine = fine
    this.sharp = sharp
    this.eye.set(Infinity, 0, 0)
  }

  constructor(scene: THREE.Scene) {
    this.scene = scene
    // a scene that has its own place worked out again tells everything in it to do the same
    scene.matrixAutoUpdate = false
    // after everything has been put in its place, before anything is drawn
    const before = scene.onBeforeRender
    scene.onBeforeRender = (...args) => {
      before.apply(scene, args)
      if (scene.matrixWorldAutoUpdate) this.sync(V.setFromMatrixPosition(args[2].matrixWorld))
    }
  }

  /**
   * Take over everything in the scene that can be taken over. `quiet` are the objects in it that have no moving parts.
   * `told` hears how far along it is, 0 to 1.
   */
  async collect(quiet: ReadonlySet<THREE.Object3D>, told: (done: number) => Promise<void> = async () => {}): Promise<void> {
    const { scene } = this, groups = new Map<string, THREE.Mesh[]>()
    scene.updateMatrixWorld()
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o instanceof THREE.BatchedMesh || o instanceof THREE.SkinnedMesh) return
      const { material, geometry } = o as THREE.Mesh
      if (Array.isArray(material) || material.transparent || !(geometry instanceof THREE.BufferGeometry) || !geometry.index) return
      if (geometry.getAttribute('position').count > HUGE && !silhouettes.has(geometry)) return
      if (o.renderOrder !== 0 || !o.frustumCulled || geometry.groups.length || Object.keys(geometry.morphAttributes).length) return
      const key = `${material.uuid} ${layout(geometry)}`, had = groups.get(key)
      if (had) had.push(o)
      else groups.set(key, [o])
    })
    const many = [...groups.values()].filter((l) => l.length >= FEW), shapes = [...new Set(many.flat().map((m) => m.geometry))], small = new Map<THREE.BufferGeometry, ReturnType<typeof levels>>()
    for (const g of shapes) {
      if (small.size % 8 === 0) await told(small.size / shapes.length)
      small.set(g, levels(g))
      await breathe()
    }
    const rests = new Map([...quiet].filter((o) => o.parent === scene).map((o) => [o, rest(o)]))
    for (const meshes of many) {
      this.fill(meshes, small, rests)
      await breathe()
    }
  }

  private fill(meshes: readonly THREE.Mesh[], small: ReadonlyMap<THREE.BufferGeometry, ReturnType<typeof levels>>, rests: ReadonlyMap<THREE.Object3D, Rest>): void {
    const [first] = meshes
    if (!first || Array.isArray(first.material)) return
    const shapes = new Map([...new Set(meshes.map((m) => m.geometry))].map((g) => [g, small.get(g) ?? [g]]))
    let corners = 0, index = 0
    for (const g of new Set([...shapes.values()].flat())) {
      corners += g?.getAttribute('position').count ?? 0
      index += g?.index?.count ?? 0
    }
    const all = new Roll(meshes.length, corners, index, first.material), added = new Map<THREE.BufferGeometry, number>()
    const add = (g: THREE.BufferGeometry): number => {
      const had = added.get(g) ?? all.addGeometry(g.boundingBox && g.boundingSphere ? g : bounds(g))
      added.set(g, had)
      return had
    }
    const ids = new Map([...shapes].map(([g, list]) => [g, list.map((l) => l && add(l))]))
    // A parked fleet has hundreds of the same tyres, lights and doors.
    // Only group an artist's last drawing, on the standard material.
    const distant = new Distant()
    if (first.material === surface()) {
      const uses = new Map<THREE.BufferGeometry, number>()
      for (const { geometry } of meshes) uses.set(geometry, (uses.get(geometry) ?? 0) + 1)
      for (const [g, count] of uses) {
        const far = silhouettes.get(g)?.[2]
        if (far && count >= FEW) distant.register(g.id, far, 0)
      }
    }
    const members = meshes.map((mesh): Member => {
      const shapes = ids.get(mesh.geometry) ?? [0], id = all.addInstance(shapes[0] ?? 0)
      all.setMatrixAt(id, mesh.matrixWorld)
      mesh.layers.enable(LAYER.pooled)
      mesh.layers.disable(LAYER.shown)
      return { mesh, geometry: mesh.geometry, id, seen: true, tiny: false, kept: silhouettes.has(mesh.geometry) || integral.has(mesh.geometry),
        copy: distant.copy(mesh.geometry.id, mesh.matrixWorld), separate: false, shapes, r: (mesh.geometry.boundingSphere?.radius ?? 1) * mesh.matrixWorld.getMaxScaleOnAxis(),
        level: -1, rest: rests.get(top(mesh)) ?? null, news: -1 }
    })
    all.castShadow = all.receiveShadow = true
    this.tubs.push({ material: first.material, all, members })
    this.scene.add(all)
    distant.finish(this.scene)
  }

  private sync(eye: THREE.Vector3): void {
    const frame = this.frame++, cut = this.eye.distanceToSquared(eye) > 9
    this.eye.copy(eye)
    for (const { all, members, material } of this.tubs) for (let i = members.length - 1; i >= 0; i--) {
      const m = members[i]
      if (!m) continue
      // nothing new, and the distance to it can wait a moment
      if (!cut && m.rest && m.rest.news === m.news && (frame + i) % 6) continue
      if (m.rest) m.news = m.rest.news
      const { mesh, copy } = m
      if (copy) copy.visible = false
      // A dented panel is drawn separately. Keep its place in the
      // batch for the original pressing when the garage refits it.
      if (mesh.geometry !== m.geometry || mesh.material !== material) {
        if (m.separate) continue
        m.separate = true
        this.separate.add(mesh)
        m.seen = false
        all.seen(m.id, false, false)
        mesh.layers.disable(LAYER.pooled)
        if (!mesh.layers.isEnabled(LAYER.away)) mesh.layers.enable(LAYER.shown)
        continue
      }
      if (m.separate) {
        m.separate = false
        this.separate.delete(mesh)
        mesh.layers.enable(LAYER.pooled)
        mesh.layers.disable(LAYER.shown)
      }
      m.seen = !mesh.layers.isEnabled(LAYER.away) && this.shows(mesh)
      if (!m.seen) {
        all.seen(m.id, false, false)
        continue
      }
      const { elements: e } = mesh.matrixWorld, far = Math.hypot((e[12] ?? 0) - eye.x, (e[13] ?? 0) - eye.y, (e[14] ?? 0) - eye.z) - m.r
      const level = far < this.fine ? 0 : far < this.fine * DOWN_THE_ROAD ? 1 : far < this.fine * ACROSS_TOWN ? 2 : 3, shape = m.shapes[level] ?? null, shade = m.shapes[2] ?? null
      if (level !== m.level) all.shape(m.id, shape ?? 0, shade ?? 0)
      m.level = level
      all.setMatrixAt(m.id, mesh.matrixWorld)
      // Keep signals and silhouettes together until Distance hides the
      // whole object. The wheels and lights belong to the car's outline.
      const margin = m.tiny ? .95 : 1
      m.tiny = !m.kept && !all.within(m.id, eye, 2 * this.fine * margin, 2 * this.sharp * margin)
      if (copy && level === 3) {
        if (!copy.matrix.equals(mesh.matrixWorld)) copy.place(mesh.matrixWorld)
        copy.visible = true
      }
      all.seen(m.id, !copy?.visible && !m.tiny && shape !== null, !m.tiny && shade !== null && mesh.castShadow && far < m.r * SHADOW)
    }
  }
  private shows(mesh: THREE.Object3D): boolean {
    let top = mesh
    for (let o: THREE.Object3D | null = mesh; o; o = o.parent) {
      if (!o.visible) return false
      top = o
    }
    return top === this.scene
  }
  get size(): number {
    return this.tubs.reduce((n, t) => n + t.members.length, 0)
  }
}

/** What it hangs from, right under the scene. */
function top(o: THREE.Object3D): THREE.Object3D {
  while (o.parent?.parent) o = o.parent
  return o
}

/** How far it is from one corner of it to the other. */
function span(g: THREE.BufferGeometry): number {
  if (!g.boundingBox) bounds(g)
  return g.boundingBox && !g.boundingBox.isEmpty() ? g.boundingBox.getSize(V).length() : 0
}
/** A shape, and what is left of it from further and further away. The same one again if there was nothing to leave out, or if that would leave out something long and thin, such as string. */
export function levels(g: THREE.BufferGeometry): (THREE.BufferGeometry | null)[] {
  const drawn = silhouettes.get(g)
  if (drawn) return [g, ...drawn]
  const out: (THREE.BufferGeometry | null)[] = [g], simpler = simplifier(g), size = (x: THREE.BufferGeometry | null): number => x?.index?.count ?? 0
  for (const cell of CELLS) {
    const last = out.at(-1) ?? null, less = simpler(cell)
    out.push(last === null || (size(less) === 0 && span(g) < CELLS[1] * 3) ? null : size(less) > 0 && size(less) < size(last) * 0.8 && span(g) - span(less) < cell * 3 ? less : last)
  }
  return out
}
