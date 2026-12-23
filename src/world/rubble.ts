import * as THREE from 'three'
import { LOOK, looks, surface, tints } from '../gfx/surface.ts'
import { BITS } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'

const MOST = 110
/** Half a brick, several bricks, most of a wall. */
const SIZES = [[0.24, 0.16, 0.2], [0.34, 0.2, 0.28], [0.5, 0.18, 0.34], [0.42, 0.3, 0.36], [0.66, 0.2, 0.42], [0.3, 0.26, 0.24]] as const satisfies readonly (readonly [number, number, number])[]
const M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(), V = new THREE.Vector3(), DIR = new THREE.Vector3()

/** Lumps of whatever just broke, solid enough to trip over. One pool for the whole town; the oldest are used again. */
export class Rubble {
  private readonly things: Thing[] = []
  private readonly mesh: THREE.InstancedMesh
  private readonly site: Site
  private next = 0
  /** Seconds since each was thrown. */
  private readonly age = new Map<number, number>()
  private readonly lying = new Set<number>()

  constructor(site: Site) {
    this.site = site
    const mesh = this.mesh = new THREE.InstancedMesh(lump(), surface(), MOST)
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = true
    for (let i = 0; i < MOST; i++) {
      const [x, y, z] = SIZES[i % SIZES.length] ?? SIZES[0]
      mesh.setMatrixAt(i, M.makeScale(0, 0, 0))
      mesh.setColorAt(i, C.set(0xffffff))
      this.things.push(site.add({
        name: 'Lump of building', cover: 'building', value: 90, nature: 'loose', offstage: true, rubble: true, at: [i % 12, -40, Math.floor(i / 12)], mass: 12 + x * y * z * 260, friction: 0.9, bounce: 0.06, damping: 1.6, groups: BITS, shapes: [{ kind: 'box', half: [x * 0.92, y * 0.92, z * 0.92] }],
        skin: {
          place: (p, q) => { mesh.setMatrixAt(i, M.compose(p, q, S.set(x, y, z))); mesh.instanceMatrix.needsUpdate = true },
          show: (on) => {
            if (on) this.lying.add(i)
            else {
              this.lying.delete(i)
              this.age.delete(i)
            }
            mesh.visible = this.lying.size > 0
            if (on) return
            mesh.setMatrixAt(i, M.makeScale(0, 0, 0))
            mesh.instanceMatrix.needsUpdate = true
          },
        },
      }))
    }
    site.scene.add(mesh)
  }

  /** `n` lumps from around `at`, moving with `v` and apart from each other. */
  toss(at: { x: number; y: number; z: number }, n: number, o: { v?: { x: number; y: number; z: number }; speed?: number; spread?: number; color: readonly number[] }): void {
    const { rng } = this.site, { v = { x: 0, y: 0, z: 0 }, speed = 3, spread = 1 } = o
    for (let k = 0; k < Math.max(1, Math.round(n * this.site.mess)); k++) {
      const i = this.next, t = this.things[i]
      this.next = (i + 1) % MOST
      if (!t) continue
      DIR.set(rng.range(-1, 1), rng.range(-0.3, 1), rng.range(-1, 1))
      t.appear(V.set(at.x, at.y, at.z).addScaledVector(DIR, spread).setY(Math.max(0.5, at.y + DIR.y * spread * 0.6)))
      t.body.setLinvel({ x: v.x + DIR.x * speed, y: v.y + DIR.y * speed, z: v.z + DIR.z * speed }, true)
      t.body.setAngvel({ x: rng.range(-7, 7), y: rng.range(-7, 7), z: rng.range(-7, 7) }, true)
      this.age.set(i, 0)
      this.mesh.setColorAt(i, C.set(o.color[k % o.color.length] ?? 0xffffff))
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }

  /** Left alone they rock to and fro for half a minute, and a hundred of them at it is most of what a collapse costs. */
  step(h: number): void {
    for (const [i, was] of this.age) {
      const t = this.things[i], age = was + h
      this.age.set(i, age)
      if (!t || age < 0.9 || (t.before.lengthSq() > (age > 3 ? 1.2 : 0.35) && age < 9)) continue
      t.rest()
      this.age.delete(i)
    }
  }
}

/** A box that has been in an argument. */
function lump(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(2, 2, 2, 2, 2, 2).toNonIndexed(), p = g.getAttribute('position'), n = p.count
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5, off = 0.74 + (k - Math.floor(k)) * 0.36
    p.setXYZ(i, x * off, y * off, z * off)
  }
  g.computeVertexNormals()
  g.setAttribute('color', tints(new Float32Array(n * 3).fill(1)))
  const look = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) look.set(LOOK.matte, i * 4)
  g.setAttribute('aLook', looks(look))
  return g
}
