import * as THREE from 'three'
import { column, steering, TILT } from '../actor/steering.ts'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { BLADE } from './windscreen.ts'
import type { Axles } from './axles.ts'
import type { Pane } from './cabins.ts'

type Window = { pane: Pane; local: THREE.Matrix4; broken: number }
const TRIM = 0x262536

/** All the close-up moving fittings hang off the sprung part of the car. */
export class Dashboard {
  private readonly parts = new THREE.Group()
  private readonly spokes: THREE.Mesh
  private readonly blades: { glass: Window; arm: THREE.Mesh; rear: boolean }[] = []
  /** Keep the first pair of strokes distinct from later pairs so
   * unswept glass stays wet until the blade reaches it. */
  phase = 0
  parked = 1

  constructor(axles: Axles, windows: Window[]) {
    this.spokes = prototype('steering', b => {
      b.box(0.25, 0.027, 0.02, 0, 0, 0, TRIM, LOOK.rubber, 0)
      b.box(0.027, 0.125, 0.02, 0, -0.062, 0, TRIM, LOOK.rubber, 0)
      b.cyl(0.045, 0.045, 0.049, 0, 0, 0, 0x433f54, LOOK.rubber, 9, { rx: Math.PI / 2 })
    })
    this.spokes.position.set(...column(axles.truck))
    this.spokes.rotation.x = TILT
    this.spokes.castShadow = false
    this.parts.add(this.spokes)
    for (const glass of windows) {
      const { pane, local } = glass
      if (!pane.lean) continue
      const rear = !pane.screen
      const mount = new THREE.Group()
      mount.applyMatrix4(local)
      this.parts.add(mount)
      for (const x of rear ? [0] : [-BLADE.offset * pane.w, 0]) {
        const arm = prototype('wiper', b => {
          b.cyl(0.032, 0.032, 0.069, 0, 0, -0.005, TRIM, LOOK.rubber, 10, { rx: Math.PI / 2 })
          b.box(0.355, 0.022, 0.018, 0.175, 0.009, 0.015, 0x424153, LOOK.metal, 0, { rz: 0.05 })
          b.box(BLADE.span, 0.019, 0.024, BLADE.centre, BLADE.lead, -0.002, 0x171926, LOOK.rubber, 0)
        })
        arm.castShadow = false
        arm.position.set(x, -pane.h / 2 + BLADE.base, 0.024)
        arm.rotation.z = BLADE.rest
        mount.add(arm)
        this.blades.push({ glass, arm, rear })
      }
    }
    this.parts.visible = false
    axles.chassis.add(this.parts)
  }

  reset(): void { this.phase = 0; this.parked = 1 }

  draw(axles: Axles, distanceSq: number, rate: number, dt: number): void {
    const show = distanceSq < (this.parts.visible ? 26 : 23) ** 2
    let changed = this.parts.visible !== show
    this.parts.visible = show
    if (show) {
      const turn = steering(axles.steer)
      if (this.spokes.rotation.z !== turn) {
        this.spokes.rotation.z = turn
        changed = true
      }
      // When the engine stops, complete the current stroke before parking.
      if (!rate && this.phase === Math.ceil(this.phase)) {
        this.parked = Math.min(1, this.parked + dt)
        if (this.parked === 1) this.phase = 0
      } else {
        const previous = this.phase
        this.phase = rate ? this.phase + rate * dt : Math.min(Math.ceil(this.phase), this.phase + dt)
        // After restarting the old stroke is still that much older
        // than the current one. Retire its pause after a whole sweep.
        if (!previous || Math.floor(previous) !== Math.floor(this.phase)) this.parked = 0
        if (this.phase >= 4) this.phase -= 2
      }
      const sweep = 0.5 - 0.5 * Math.cos(2 * Math.PI * this.phase)
      for (const { glass, arm, rear } of this.blades) {
        const visible = glass.broken < 1
        const z = BLADE.rest + (rear ? (this.phase % 2 < 1 ? BLADE.rear : 0) : BLADE.front) * sweep
        if (arm.visible === visible && arm.rotation.z === z) continue
        arm.visible = visible
        arm.rotation.z = z
        changed = true
      }
    }
    if (changed) axles.root.userData.stir++
  }
}
