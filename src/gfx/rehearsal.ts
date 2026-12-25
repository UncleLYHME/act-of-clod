import * as THREE from 'three'
import { LAYER } from './layers.ts'
import { pierced } from './surface.ts'

/** Pictures to leave alone first: the loading screen is still flying off, and the last shaders may not be ready. */
const REST = 40
/** Pictures that everybody stays for. Some graphics cards do the last of the work the second time. */
const STAY = 2
/** Things to look at in one go. */
const HANDFUL = 24

/** Three keeps to itself whether the pieces of a `BatchedMesh` have colours of their own. `speed-peep` checks that it is still called that. */
const coloured = (m: THREE.BatchedMesh): boolean => Boolean((m as unknown as { _colorsTexture: unknown })._colorsTexture)
/** What three makes a shader of its own for, besides the material and whether there is shade on it. */
export const kind = (o: THREE.Object3D): string => (o instanceof THREE.BatchedMesh ? `batch ${coloured(o)}` : o instanceof THREE.InstancedMesh ? `many ${o.instanceColor !== null}` : 'one')
const shared = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): boolean => a instanceof THREE.InstancedBufferAttribute
const layout = (g: THREE.BufferGeometry): string => Object.entries(g.attributes).map(([k, a]) => `${k}${a.itemSize}${a.array.constructor.name}${a.normalized}${shared(a)}`).sort().join()

/** Three corners in one spot, put together like the real thing. */
function speck(from: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  for (const [k, a] of Object.entries(from.attributes)) {
    const Numbers = a.array.constructor as new (n: number) => THREE.TypedArray
    g.setAttribute(k, shared(a) ? new THREE.InstancedBufferAttribute(new Numbers(a.itemSize), a.itemSize, a.normalized) : new THREE.BufferAttribute(new Numbers(a.itemSize * 3), a.itemSize, a.normalized))
  }
  return from.index ? g.setIndex([0, 1, 2]) : g
}

/** Drawn like `o` in every way, with nothing to see of it. */
function double(o: THREE.Mesh, material: THREE.Material): THREE.Mesh {
  const g = speck(o.geometry), many = o instanceof THREE.InstancedMesh ? new THREE.InstancedMesh(g, material, 1) : null
  let m: THREE.Mesh = many ?? new THREE.Mesh(g, material)
  if (many && o instanceof THREE.InstancedMesh && o.instanceColor) many.setColorAt(0, new THREE.Color())
  if (o instanceof THREE.BatchedMesh) {
    const batch = m = new THREE.BatchedMesh(1, 3, 3, material), id = batch.addInstance(batch.addGeometry(g))
    if (coloured(o)) batch.setColorAt(id, new THREE.Color())
    batch.perObjectFrustumCulled = batch.sortObjects = false
  }
  m.receiveShadow = o.receiveShadow
  m.frustumCulled = m.matrixAutoUpdate = false
  return m
}

/**
 * Walls that open are drawn with shaders of their own, and a graphics card leaves half the work on those until something
 * is drawn with them. So while nobody is doing anything, each of them is drawn with twice, with stand-ins that hide in
 * the ordinary picture: one small thing every time. Whoever starts to play before it is over does the rest the first time.
 */
export class Rehearsal {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.Camera
  private readonly stage: { m: THREE.Mesh; left: number }[] = []
  /** Kept, because a shader goes when the last thing that needs it does. */
  private readonly costumes = new Map<THREE.Material, THREE.Material>()
  private script: Generator<undefined, void> | null = null

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer
    this.scene = scene
    this.camera = camera
  }
  get over(): boolean {
    return !this.script && !this.stage.length
  }
  /** From the top. */
  start(): void {
    this.script = null
    for (const { m } of this.stage.splice(0)) strike(m)
    for (const c of this.costumes.values()) c.dispose()
    this.costumes.clear()
    this.script = this.play()
  }
  /** Before a picture, with the renderer set up for it. */
  enter(): void {
    if (this.script?.next().done) this.script = null
    for (const { m } of this.stage) this.scene.add(m)
  }
  /** After it. A picture that never came does not count. */
  leave(drawn: boolean): void {
    for (const s of this.stage) {
      this.scene.remove(s.m)
      if (drawn && --s.left <= 0) strike(s.m)
    }
    this.stage.splice(0, this.stage.length, ...this.stage.filter((s) => s.left > 0))
  }

  /** Every `yield` is one picture. */
  private *play(): Generator<undefined, void> {
    for (let i = 0; i < REST; i++) yield
    const { renderer, scene, camera, costumes } = this, found: { o: THREE.Mesh; own: THREE.Material }[] = [], cast = new Map<string, (typeof found)[number]>()
    // whoever is drawn by a pool never goes on by themselves
    scene.traverse((o) => { if (o instanceof THREE.Mesh && !o.layers.isEnabled(LAYER.pooled) && !Array.isArray(o.material)) found.push({ o, own: o.material as THREE.Material }) })
    for (const [i, f] of found.entries()) {
      if (i % HANDFUL === 0) yield
      cast.set([kind(f.o), f.o.receiveShadow, f.own.uuid, layout(f.o.geometry)].join(), f)
    }
    const all: THREE.Mesh[] = []
    for (const { o, own } of cast.values()) {
      const costume = costumes.get(own) ?? pierced(own)
      if (!costume) continue
      yield
      costumes.set(own, costume)
      const m = double(o, costume)
      all.push(m)
      renderer.compile(m, camera, scene)
    }
    // only these: somebody may start on another one meanwhile, such as the store for a portrait, and asking that one anything would mean waiting for it
    const made = [...renderer.info.programs ?? []], waiting = new Set(made)
    do yield
    while (busy(renderer, waiting))
    for (const p of made) {
      // it may have gone since
      if (!renderer.info.programs?.includes(p)) continue
      const t = performance.now()
      p.getUniforms()
      // most of them have been asked before
      if (performance.now() - t > 0.3) yield
    }
    for (const m of all) {
      this.stage.push({ m, left: STAY })
      yield
    }
  }
}

/** Whether any of these is still being made, where the browser can say so without waiting for it. Forgets the ones that are ready. */
export function busy(renderer: THREE.WebGLRenderer, programs: Set<THREE.WebGLProgram>): boolean {
  const gl = renderer.getContext(), can = gl.getExtension('KHR_parallel_shader_compile'), all = renderer.info.programs ?? []
  // not false is ready, or gone together with the graphics card
  for (const p of programs) if (!can || !all.includes(p) || gl.getProgramParameter(p.program as WebGLProgram, can.COMPLETION_STATUS_KHR) !== false) programs.delete(p)
  return programs.size > 0
}

function strike(m: THREE.Mesh): void {
  if (m instanceof THREE.InstancedMesh || m instanceof THREE.BatchedMesh) m.dispose()
  m.geometry.dispose()
}
