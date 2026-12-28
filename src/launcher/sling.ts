import * as THREE from 'three'
import { clamp, damp, wrap } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

export const ROOF = 15
const FORK_X = 1.55, FORK_Z = 50, TOP = ROOF + 3.55
/** Where the pencils stand while it points at the town. */
export const FORK = { x: FORK_X, z: FORK_Z } as const
/** Where the pouch hangs when nobody is pulling. */
export const REST = new THREE.Vector3(0, ROOF + 2.75, FORK_Z + 0.3)
export const PITCH = [-0.42, 0.86] as const

const D = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
const SEGMENTS = 14

/** A strip of office red tape stretched between two points. */
class Tape {
  readonly mesh: THREE.Mesh
  private readonly pos: THREE.BufferAttribute

  constructor() {
    const g = new THREE.BufferGeometry(), n = (SEGMENTS + 1) * 2
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.pos)
    const index: number[] = []
    for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd6332a, roughness: 0.5, side: THREE.DoubleSide, flatShading: true }))
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
  }

  stretch(from: THREE.Vector3, to: THREE.Vector3, tension: number, ripple: number): void {
    const width = 0.17 - tension * 0.07
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS
      A.lerpVectors(from, to, t)
      A.y -= Math.sin(t * Math.PI) * (0.32 * (1 - tension)) - Math.sin(t * Math.PI * 3) * ripple
      A.x += Math.sin(t * Math.PI * 2) * ripple * 0.7
      this.pos.setXYZ(i * 2, A.x, A.y + width, A.z)
      this.pos.setXYZ(i * 2 + 1, A.x, A.y - width, A.z)
    }
    this.pos.needsUpdate = true
  }
}

/** Two giant pencils, a lot of red tape, and an office chair cushion. */
export class Sling {
  yaw = 0
  pitch = 0.22
  /** 0 = slack, 1 = regrettable. */
  pull = 0
  readonly pouch = REST.clone()
  private readonly tapes: [Tape, Tape]
  private readonly seat: THREE.Mesh
  /** Pencils and planks, on a turntable. */
  private readonly table: THREE.Mesh
  private readonly upgrades: THREE.Mesh[] = []
  private ripple = 0
  private phase = 0
  private snapping = false
  private released = 0
  private readonly speed = new THREE.Vector3()
  /** Out of the way when somebody wants to see the back of the claimant. */
  set shown(on: boolean) {
    for (const o of [this.seat, this.table, ...this.tapes.map((t) => t.mesh)]) o.visible = on
  }

  constructor(scene: THREE.Scene) {
    this.tapes = [new Tape(), new Tape()]
    scene.add(this.tapes[0].mesh, this.tapes[1].mesh)
    this.seat = new Batch().box(0.75, 0.14, 0.6, 0, -0.2, -0.05, 0x24345c, LOOK.matte, 0.06).box(0.8, 0.62, 0.12, 0, 0.08, 0.3, 0x24345c, LOOK.matte, 0.06, { rx: 0.12 }).mesh()
    scene.add(this.seat)
    const frame = this.frame()
    frame.position.set(REST.x, 0, REST.z)
    scene.add(frame, new Batch().cyl(3.5, 3.6, 0.12, 0, ROOF + 0.05, REST.z, 0x7f8a99, LOOK.metal, 40).mesh())
    this.table = frame
    // Both attachments turn with the pencils. Leave the opening and the aiming arc alone.
    const springs = new Batch(), jets = new Batch()
    for (const side of [-1, 1]) {
      const x = FORK_X * side, z = FORK_Z - REST.z
      for (let j = 0; j < 10; j++) springs.ring(0.28, 0.047, x, ROOF + 1.12 + j * 0.18, z, 0xffbe36, LOOK.metal, { rx: Math.PI / 2, rz: side * 0.12 }, 16)
      jets.cyl(0.32, 0.32, 1.7, x, ROOF + 2.25, z, 0x238994, LOOK.gloss, 12)
      jets.cyl(0.02, 0.34, 0.83, x, ROOF + 3.6, z, 0xe34632, LOOK.gloss, 12)
      jets.cyl(0.22, 0.43, 0.54, x, ROOF + 1.17, z, 0x354461, LOOK.metal, 12)
      jets.box(0.42, 0.6, 0.1, x + side * 0.37, ROOF + 1.78, z, 0xe34632, LOOK.gloss, 0.05, { rz: side * 0.36 })
      for (const e of [-1, 1]) jets.ring(0.15, 0.035, x, ROOF + 2.52, z + e * 0.31, 0xffd566, LOOK.metal)
    }
    this.upgrades.push(springs.mesh(), jets.mesh())
    frame.add(...this.upgrades)
    this.upgrade(1)
  }

  upgrade(rank: number): void {
    this.upgrades.forEach((m, i) => { m.visible = i === 0 ? rank >= 2 && rank < 6 : rank >= 6 })
  }

  private frame(): THREE.Mesh {
    const b = new Batch(), wood = 0xe8b23c, BACK = FORK_Z - REST.z
    for (const e of [-1, 1]) {
      const x = e * FORK_X
      b.cyl(0.2, 0.2, 2.9, x, ROOF + 1.75, BACK, wood, LOOK.gloss, 6)
      for (let i = 0; i < 6; i += 2) b.box(0.025, 2.88, 0.02, x + Math.sin(i * 1.047 + 0.52) * 0.178, ROOF + 1.75, BACK + Math.cos(i * 1.047 + 0.52) * 0.178, 0xc9932a, LOOK.gloss, 0, { ry: i * 1.047 + 0.52 })
      b.cyl(0.05, 0.2, 0.6, x, ROOF + 3.5, BACK, 0xe8c99a, LOOK.wood, 12)
      b.cyl(0, 0.055, 0.17, x, ROOF + 3.88, BACK, 0x2b2c38, LOOK.gloss, 10)
      b.cyl(0.215, 0.215, 0.32, x, ROOF + 0.42, BACK, 0xc0c4c8, LOOK.metal, 14)
      for (const y of [0.32, 0.42, 0.52]) b.ring(0.215, 0.018, x, ROOF + y, BACK, 0xa0a5ad, LOOK.metal, { rx: Math.PI / 2 }, 14)
      b.cyl(0.2, 0.22, 0.28, x, ROOF + 0.14, BACK, 0xe88a9a, LOOK.rubber, 14)
      b.cyl(0.235, 0.235, 0.36, x, TOP - 0.42, BACK, 0xd6332a, LOOK.matte, 14)
      b.pipe([[x, ROOF + 1.9, BACK], [x + e * 0.5, ROOF + 0.9, BACK - 0.3], [x + e * 0.9, ROOF + 0.05, BACK - 0.9]], 0.05, 0x7f8a99, LOOK.metal, 6)
      b.pipe([[x, ROOF + 1.9, BACK], [x + e * 0.3, ROOF + 0.9, BACK + 0.9], [x + e * 0.5, ROOF + 0.05, BACK + 1.7]], 0.05, 0x7f8a99, LOOK.metal, 6)
    }
    // a ruler to hold it together, because somebody asked for bracing
    b.box(FORK_X * 2 + 0.9, 0.3, 0.07, 0, ROOF + 0.95, BACK - 0.2, 0xe0c080, LOOK.wood, 0.02)
    for (let i = 0; i < 38; i++) b.box(0.014, i % 5 ? 0.07 : 0.13, 0.01, -FORK_X - 0.36 + i * 0.103, ROOF + 1.06, BACK - 0.243, 0x4a3424, LOOK.matte, 0)
    b.cyl(3.4, 3.4, 0.12, 0, ROOF + 0.13, 0, 0xb87a44, LOOK.wood, 40)
    for (let i = -4; i <= 4; i++) b.box(Math.sqrt(3.4 ** 2 - (i * 0.75) ** 2) * 2, 0.02, 0.03, 0, ROOF + 0.195, i * 0.75, 0x7a4a26, LOOK.wood, 0)
    for (let i = 0; i < 7; i++) b.box(0.42, 0.02, 0.5, -1.95 + i * 0.65, ROOF + 0.2, BACK - 1.6, i % 2 ? 0x2b2c38 : 0xe8b23c, LOOK.paint, 0)
    return b.mesh()
  }

  direction(out: THREE.Vector3): THREE.Vector3 {
    return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))
  }
  /** Better tape, earned the hard way. */
  boost = 1
  get launchSpeed(): number {
    return (13 + 35 * this.pull) * this.boost
  }

  turn(dx: number, dy: number): void {
    // The cushion turns with the pencils. Only the stretch of the
    // tape should lag behind a quick change of aim.
    if (dx) this.pouch.sub(REST).applyAxisAngle(UP, -dx).add(REST)
    this.yaw = wrap(this.yaw + dx)
    this.pitch = clamp(this.pitch - dy, PITCH[0], PITCH[1])
  }

  /** Where the seat is and which way it faces. */
  seatPose(q: THREE.Quaternion): THREE.Vector3 {
    q.setFromEuler(new THREE.Euler(-this.pitch * 0.55, Math.PI - this.yaw, 0, 'YXZ'))
    return this.pouch
  }

  release(): void {
    this.snapping = true
    this.released = 0
    this.ripple = 0.5
    this.direction(D)
    this.speed.copy(D).multiplyScalar(26 * (0.3 + this.pull))
    this.pull = 0
  }

  update(dt: number, loaded: boolean): void {
    this.phase += dt * 46
    this.ripple = damp(this.ripple, 0, 3.4, dt)
    if (loaded) {
      this.snapping = false
      this.direction(D)
      A.copy(REST).addScaledVector(D, -(0.35 + this.pull * 3.7))
      A.y = Math.max(A.y, ROOF + 0.75)
      this.pouch.lerp(A, 1 - Math.exp(-24 * dt))
      if (dt) this.pouch.x += Math.sin(this.phase * 1.7) * 0.012 * this.pull
    } else if (this.snapping) {
      // a loose spring around the rest point
      N.subVectors(REST, this.pouch).multiplyScalar(190).addScaledVector(this.speed, -5.5)
      this.speed.addScaledVector(N, dt)
      this.pouch.addScaledVector(this.speed, dt)
    }
    if (this.snapping) this.released += dt
    const clear = this.table.visible && (!this.snapping || this.released > 0.48)
    this.seat.visible = clear
    for (const tape of this.tapes) tape.mesh.visible = clear
    this.seat.position.copy(this.pouch)
    this.seat.rotation.set(-this.pitch * 0.55, -this.yaw, 0, 'YXZ')
    this.table.rotation.y = -this.yaw
    this.tapes.forEach((t, i) => {
      const e = i ? 1 : -1
      X.set(e * FORK_X, 0, FORK_Z - REST.z).applyAxisAngle(UP, -this.yaw)
      A.set(REST.x + X.x, TOP - 0.42, REST.z + X.z)
      X.set(Math.cos(this.yaw), 0, Math.sin(this.yaw)).multiplyScalar(e * 0.4)
      B.copy(this.pouch).add(X)
      t.stretch(A.clone(), B.clone(), clamp(A.distanceTo(B) / 4), Math.sin(this.phase) * this.ripple * 0.4)
    })
  }
}
