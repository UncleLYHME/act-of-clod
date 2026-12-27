import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, surface } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { BOARD } from '../world/rooms/hive.ts'
import type { Suite } from '../world/shell.ts'
import type { Switchboard } from './switchboard.ts'

const { sin, cos, PI, atan2 } = Math, { smoothstep } = THREE.MathUtils
// Takeoff slot, sideways reach, height, depth and resting point along
// the board. The routes cross at different depths and at different times.
const PATHS = [
  [3,  .198, 1.04, .135, .341],
  [5,  .144,  .79, .152, .341],
  [0,  .198, 1.04, .135, .293],
  [1,  .144,  .57, .170, .341],
  [4, -.198, 1.22, .135, .293],
  [2, -.144,  .79, .207, .293],
] as const
const BROWN = 0x351f21
const p = new THREE.Vector3(), scale = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion()
const body = new THREE.Matrix4(), wing = new THREE.Matrix4(), cabinet = new THREE.Matrix4()
const tint = new THREE.Color()

/** Enlarged for the view from the doorway. Head towards +x, pollen on the hind legs. */
function worker(): THREE.BufferGeometry {
  const b = new Batch()
  // Adjacent bands share a rim so there are no overlapping faces as
  // the abdomen turns into the light.
  const amber = 0xffb21c
  const along = { rz: -PI / 2 }
  b.spin([[0, -.036], [.009, -.03], [.012, -.026]], 0, 0, 0, amber, LOOK.paint, 10, along)
  b.spin([[.012, -.026], [.014, -.021]], 0, 0, 0, BROWN, LOOK.matte, 10, along)
  b.spin([[.014, -.021], [.0145, -.014]], 0, 0, 0, amber, LOOK.paint, 10, along)
  b.spin([[.0145, -.014], [.014, -.008]], 0, 0, 0, BROWN, LOOK.matte, 10, along)
  b.spin([[.014, -.008], [.012, -.002]], 0, 0, 0, amber, LOOK.paint, 10, along)
  b.gem(.014, 1, .006, .002, 0, 0xeb8a19, LOOK.matte)
  b.gem(.011, 1, .023, .003, 0, BROWN, LOOK.matte)
  b.spin([[.012, -.002], [.0135, .001], [0, .003]], 0, 0, 0, BROWN, LOOK.matte, 10, along)
  for (const side of [-1, 1]) {
    b.gem(.005, 0, .026, .004, side * .008, 0x191526, LOOK.gloss)
    b.box(.011, .0025, .0025, .035, .009, side * .006, BROWN, LOOK.matte, 0, { rz: .51, ry: -.49 * side })
    b.gem(.005, 0, -.007, -.01, side * .012, 0xffda55, LOOK.paint)
    for (let i = 0; i < 3; i++) b.box(.003, .014, .003, -.008 + .011 * i, -.012, side * .008, BROWN,
      LOOK.matte, 0, { rz: i * .49 - .49, rx: -.34 * side })
  }
  return b.bake()
}

interface Hive { piece: number; thing: Thing; suite: Suite; frame: THREE.Matrix4; scattered: number }

/** Two draws for the whole town. When a hive is knocked over the workers
 * take off from the last stable board instead of rotating with the box. */
export class Bees {
  private readonly hives: Hive[] = []
  private readonly workers: THREE.InstancedMesh
  private readonly wings: THREE.InstancedMesh
  private readonly goods: Site['goods']
  private time = 0

  constructor({ scene, goods }: Site, suites: readonly Suite[]) {
    this.goods = goods
    for (const suite of suites) for (const { put, piece, thing } of suite.goods) {
      if (put.key === 'bees') this.hives.push({ piece, thing, suite, frame: new THREE.Matrix4(), scattered: 1 })
    }
    const n = this.hives.length * PATHS.length
    this.workers = new THREE.InstancedMesh(worker(), surface(), n)
    const b = new Batch()
    b.gem(.01, 1, 0, 0, .018, 0xd7f5f2, LOOK.paint, { s: [1, .26, 1.87] })
    this.wings = new THREE.InstancedMesh(b.bake(), surface(), n * 2)
    for (const mesh of [this.workers, this.wings]) {
      if (n) mesh.setColorAt(0, tint)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.count = 0
      mesh.frustumCulled = false
      scene.add(mesh)
    }
  }

  draw(dt: number, eye: THREE.Vector3, lights: Switchboard): void {
    const { workers, wings } = this
    workers.count = wings.count = 0
    if (!lights.calm) this.time += dt
    for (const h of this.hives) {
      if (!this.goods.attachment(h.piece, eye, 10, cabinet)) {
        h.scattered = 1
        continue
      }
      if (h.thing.displaced) {
        h.scattered = lights.calm ? 1 : Math.min(1, h.scattered + dt / .63)
        if (h.scattered >= 1) continue
      } else {
        h.frame.copy(cabinet)
        h.scattered = 0
      }
      const size = 1 - smoothstep(eye.distanceToSquared(h.thing.home.p), 8 ** 2, 10 ** 2)
      if (!size) continue
      const light = lights.glow(h.suite, h.thing.home.p)
      tint.setScalar(.32 + .68 * Math.min(1, light))
      for (let i = 0; i < PATHS.length; i++) this.flight(i, h, size)
    }
    for (const mesh of [workers, wings]) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }

  private flight(i: number, h: Hive, size: number): void {
    const { workers, wings, time } = this
    const [slot, width, high, depth, rest] = PATHS[i]!
    const phase = (time * .228 + .29 * h.piece + slot / PATHS.length) % 1
    // Slow to rest on the board. Use the tangent of the loop for heading
    // even when stopped, so the turn is continuous across takeoff.
    const lap = 2 * PI * THREE.MathUtils.clamp((phase - .042) / .916, 0, 1)
    const a = lap - .46 * sin(lap) * (1 + cos(lap)), rise = .5 * (1 - cos(a))
    const escape = h.scattered, lift = Math.max(smoothstep(rise, 0, .08), smoothstep(escape, 0, .075))
    const wobble = 17 * time + i * 2.8
    // Expand the entire loop away from the entrance on impact. Sending
    // each bee towards its own perch would make crossing paths collide.
    const spread = 1 + .2 * escape
    const x = ((i - 2.5) * .08 + width * sin(a) + lift * .009 * sin(wobble * .61)) * spread
    const y = BOARD + .019 + high * rise + lift * .011 * cos(wobble) + 1.05 * escape
    // A bee taking off directly from the board has to clear the rim of the lid.
    const z = rest + depth * rise + lift * .008 * sin(wobble * .43) + .065 * escape * (1 - rise)
    const yaw = atan2(-depth * .5 * sin(a), width * cos(a))
    q.setFromEuler(e.set(.2 * lift * cos(a), yaw, .34 * sin(a) + .59 * escape, 'YZX'))
    scale.setScalar(size * (.94 + .06 * (i % 3)) * (1 - smoothstep(escape, .5, 1)))
    body.compose(p.set(x, y, z), q, scale).premultiply(h.frame)
    workers.setMatrixAt(workers.count, body)
    workers.setColorAt(workers.count++, tint)

    // Show the sweep of the wings. Individual beats would strobe. Fold
    // both back along the abdomen while waiting at the entrance.
    const sweep = 1.37 - lift * .98, tilt = .13 + lift * (.36 + .23 * sin(wobble * 1.71))
    for (const sign of [-1, 1]) {
      q.setFromEuler(e.set(-tilt, sign > 0 ? -sweep : PI + sweep, 0, 'YXZ'))
      wing.makeRotationFromQuaternion(q).setPosition(.007, .012, sign * .004).premultiply(body)
      wings.setMatrixAt(wings.count, wing)
      wings.setColorAt(wings.count++, tint)
    }
  }
}
