import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK, variant } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'
import type { Spot } from './props.ts'

const PETAL = new THREE.IcosahedronGeometry(1, 0)
const LEAF = new THREE.OctahedronGeometry(1, 0)

/** Terracotta pots on three wires. Geraniums face out and the ivy hangs below the rim. */
function basket(b: Batch): void {
  b.spin([[0, -0.15], [0.104, -0.15], [0.155, -0.025], [0.17, -0.025], [0.17, 0], [0.15, 0]],
    0, 0, 0, 0xc86640, LOOK.matte, 10)
  b.put(PETAL, 0x315838, LOOK.matte, 0, 0.02, 0, { s: [0.2, 0.094, 0.2] })
  for (let i = 0; i < 3; i++) b.at(0, 0, 0, 2.094 * i, () => {
    b.box(0.009, 0.36, 0.009, 0.074, 0.16, 0, 0x38403e, LOOK.metal, 0, { rz: 0.435 })
  })
  for (let i = 0; i < 7; i++) b.at(0, 0, 0, i * Math.PI * 2 / 7, () => {
    const droop = i % 3 === 1
    b.put(LEAF, i % 2 ? 0x478751 : 0x659643, LOOK.matte, 0, 0.036, 0.146, { s: [0.091, 0.053, 0.12], rx: 0.38 })
    if (droop) for (let j = 0; j < 3; j++) {
      b.put(LEAF, j % 2 ? 0x549145 : 0x397341, LOOK.matte, 0.031 * (j % 2), -0.058 - j * 0.065, 0.188,
        { s: [0.06 - j * 0.008, 0.071, 0.028], rz: j % 2 ? 0.57 : -0.32 })
    }
    const y = i % 2 ? 0.117 : 0.08, color = droop ? 0xffe6ad : i % 2 ? 0xe13449 : 0xff8393
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 2 / 5
      b.put(PETAL, color, LOOK.matte, Math.cos(a) * 0.033, y + Math.sin(a) * 0.032, 0.155, { s: [0.035, 0.025, 0.022], rz: a })
    }
    b.put(PETAL, 0xfdd85e, LOOK.matte, 0, y, 0.175, { s: 0.022 })
  })
}

function lantern(b: Batch): void {
  b.spin([[0.26, -2.4], [0.27, -2.2], [0.16, -2.05], [0.13, -1.6], [0.085, -1.5], [0.07, 1.9], [0.12, 1.95], [0.12, 2.05], [0, 2.08]], 0, 0, 0, 0x2f4a55, LOOK.paint, 12)
  b.spin([[0.13, 2.08], [0.27, 2.35], [0.3, 2.72], [0.1, 2.78]], 0, 0, 0, 0xffdf9c, LOOK.lamp, 10)
  b.spin([[0.36, 2.72], [0.3, 2.84], [0.1, 2.98], [0.05, 3.1], [0, 3.12]], 0, 0, 0, 0x2f4a55, LOOK.paint, 12)
  b.pipe([[-0.42, 1.72, 0], [0, 1.8, 0], [0.42, 1.72, 0]], 0.03, 0x2f4a55, LOOK.paint, 8)
  for (const e of [-0.42, 0.42]) b.at(e, 1.4, 0, e, () => basket(b))
}

const Q = new THREE.Quaternion(), EYE = new THREE.Vector3()

/** Normally the lamps share one opaque draw with the rest of the street.
 * When a turn swings the camera through a basket, only that lamp leaves the
 * batch. Fading it without writing depth also keeps its outline off the car. */
export class Streetlight extends THREE.Group {
  private readonly post = prototype('lamp', lantern)
  private readonly near = new THREE.Mesh(this.post.geometry, variant())

  constructor() {
    super()
    this.near.material.transparent = true
    this.near.material.depthWrite = false
    this.near.castShadow = this.near.receiveShadow = true
    this.near.visible = false
    this.userData.stir = 0
    this.add(this.post, this.near)
  }

  view(eye: THREE.Vector3): void {
    // Distance to the pole in its own space, even if somebody has toppled it.
    const p = EYE.subVectors(eye, this.position).applyQuaternion(Q.copy(this.quaternion).invert())
    p.y -= THREE.MathUtils.clamp(p.y, -2.4, 3.1)
    const alpha = THREE.MathUtils.smoothstep(p.length(), 1.35, 2.7)
    this.near.material.opacity = alpha
    if (this.post.visible === (alpha === 1)) return
    this.post.visible = alpha === 1
    this.near.visible = !this.post.visible
    this.userData.stir++
  }
}

export function lamp(s: Site, [x, z, ry = 0]: Spot, ground = KERB): Thing {
  const post = s.add({
    name: 'Lamp post', footprint: [1.08, 1.08], cover: 'street', value: 320, nature: 'bolted', at: [x, ground + 2.4, z], ry, mass: 60, grip: 210,
    shapes: [{ kind: 'post', r: 0.11, h: 4.8 }, { kind: 'ball', r: 0.34, at: [0, 2.5, 0] }], debris: { bit: 'shard', color: [0xffe0a0], n: 10 },
    object: new Streetlight(),
  })
  s.lamps.push(post)
  return post
}
