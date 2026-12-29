import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { glass, LOOK, pane, surface, type Look } from '../gfx/surface.ts'
import type { Site } from '../world/context.ts'
import type { Suite } from '../world/shell.ts'
import type { Switchboard } from './switchboard.ts'

const WATER: Look = [0.24, 0.04, 0.49, 0]
const ORANGE = 0xff821a, PEARL = 0xffdd9a, FIN = 0xffac32
const cabinet = new THREE.Matrix4(), m = new THREE.Matrix4(), tail = new THREE.Matrix4()
const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), scale = new THREE.Vector3()
const tint = new THREE.Color(), stone = new THREE.IcosahedronGeometry(1, 0)
const { cos, sin, atan2 } = Math

/** Swim along local +x. The tail turns independently at the narrow part of the body. */
function fish(): THREE.BufferGeometry {
  const b = new Batch()
  b.ball(0.055, 0, 0, 0, ORANGE, WATER, { s: [1.55, 0.88, 0.65] })
  b.ball(0.038, 0.008, -0.016, 0, PEARL, WATER, { s: [1.66, 0.9, 0.836] })
  b.put(stone, FIN, WATER, -0.025, 0.046, 0, { s: [0.043, 0.024, 0.007], rz: -0.43 })
  for (const side of [-1, 1]) {
    b.put(stone, FIN, WATER, -0.014, -0.023, side * 0.035, { s: [0.031, 0.014, 0.008], ry: side * 0.57, rz: 0.58 })
    b.gem(0.015, 1, 0.05, 0.012, side * 0.028, 0xfff4cf, WATER)
    b.gem(0.01, 1, 0.054, 0.012, side * 0.036, 0x24172c, LOOK.gloss)
  }
  return b.bake()
}

function fins(): THREE.BufferGeometry {
  const b = new Batch()
  for (const side of [-1, 1]) {
    b.put(stone, FIN, WATER, -0.036, side * 0.019, 0, { s: [0.057, 0.022, 0.009], rz: -side * 0.51 })
  }
  b.put(stone, ORANGE, WATER, -0.02, 0, 0, { s: [0.038, 0.022, 0.012] })
  return b.bake()
}

function bubbles(): THREE.BufferGeometry {
  const b = new Batch()
  b.ring(0.011, 0.0019, 0, 0, 0, 0x75d8d7, WATER, {}, 9)
  b.gem(0.0043, 0, -0.007, 0.008, 0, 0xeafffe, LOOK.glow)
  return b.bake()
}

interface Tank { piece: number; suite: Suite; lobster: boolean; moved: () => boolean }

/** The market's saltwater tanks are deeper and sit a little lower. */
const saltwater = new THREE.Matrix4().makeScale(1, .544 / .48, .658 / .438).setPosition(0, .256 - .276 * .544 / .48, 0)

/** A school for all the tanks. Everything in a sealed aquarium goes with it,
 * even if the player has taken the entire cabinet through the window. */
export class Fish {
  private readonly tanks: Tank[]
  private readonly bodies: THREE.InstancedMesh
  private readonly tails: THREE.InstancedMesh
  private readonly water: THREE.InstancedMesh
  private readonly air: THREE.InstancedMesh
  private readonly meshes: THREE.InstancedMesh[]
  private readonly goods: Site['goods']
  private time = 0

  constructor({ scene, goods }: Site, suites: readonly Suite[]) {
    this.goods = goods
    this.tanks = suites.flatMap(suite => suite.goods.filter(g => g.put.key === 'tank' || g.put.key === 'lobster')
      .map(({ piece, thing, put }) => ({ piece, suite, lobster: put.key === 'lobster', moved: () => thing.displaced })))
    const n = this.tanks.length
    this.bodies = new THREE.InstancedMesh(fish(), surface(), n * 3)
    this.tails = new THREE.InstancedMesh(fins(), surface(), n * 3)
    this.air = new THREE.InstancedMesh(bubbles(), surface(), n * 8)
    // Include the coloured instance shader in the initial warm-up.
    if (n) for (const mesh of [this.bodies, this.tails]) mesh.setColorAt(0, tint)
    const film = glass(0.14)
    film.color.setHex(0x78dae8)
    this.water = new THREE.InstancedMesh(pane(new THREE.BoxGeometry(1.133, 0.48, 0.438).translate(0, 0.276, 0)), film, n)
    this.meshes = [this.bodies, this.tails, this.water, this.air]
    for (const mesh of this.meshes) {
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      scene.add(mesh)
    }
  }

  draw(dt: number, eye: THREE.Vector3, lights: Switchboard): void {
    if (!lights.calm) this.time += dt
    const { bodies, tails, water, air } = this
    bodies.count = water.count = air.count = 0
    for (const { piece, suite, lobster, moved } of this.tanks) {
      if (!this.goods.attachment(piece, eye, 19, cabinet)) continue
      water.setMatrixAt(water.count++, lobster ? m.multiplyMatrices(cabinet, saltwater) : cabinet)
      const power = lights.powered(suite) && !moved(), light = power && lights.mood(suite) !== 'off' ? 1 : 0.48
      if (power && p.setFromMatrixPosition(cabinet).distanceToSquared(eye) < 8 ** 2) for (let i = 0; i < 8; i++) {
        const u = (this.time * 0.68 + i * 0.125 + piece * 0.167) % 1
        const r = Math.min(1, u * 14, (1 - u) * 13) * (0.58 + (i % 3) * 0.24)
        m.makeScale(r, r, r).setPosition((lobster ? -.349 : -.114) + .022 * sin(13 * u + i),
          lobster ? .078 + .444 * u : .115 + .39 * u, -.068 + .016 * cos(17 * u))
        air.setMatrixAt(air.count++, m.premultiply(cabinet))
      }
      if (lobster) continue
      for (let i = 0; i < 3; i++) {
        const phase = 2.1 * i + 0.91 * piece
        const a = this.time * (0.61 + 0.117 * i) + phase
        const x = 0.383 * sin(a), y = 0.209 + 0.111 * i + 0.027 * sin(a * 2 + i), z = 0.021 + 0.074 * cos(a)
        // Follow the tangent round each end. Slow down to turn, keeping
        // the nose inside the glass and the tail out of the gravel.
        const flutter = sin(this.time * (12 + i) + phase)
        const yaw = atan2(0.074 * sin(a), 0.383 * cos(a)) + flutter * 0.079
        q.setFromEuler(e.set(0, yaw, 0.11 * cos(2 * a + i), 'YXZ'))
        m.compose(p.set(x, y, z), q, scale.setScalar(0.98 - 0.129 * i)).premultiply(cabinet)
        const j = bodies.count++
        bodies.setMatrixAt(j, m)
        tail.makeRotationY(flutter * 0.49).setPosition(-0.071, 0, 0)
        tails.setMatrixAt(j, tail.premultiply(m))
        tint.setRGB(light, light * (i === 1 ? 0.59 : 1), light * (i === 2 ? 0.5 : 1))
        bodies.setColorAt(j, tint)
        tails.setColorAt(j, tint)
      }
    }
    tails.count = bodies.count
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
