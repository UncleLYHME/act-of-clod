import * as THREE from 'three'
import { Batch, solid } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Bumper } from '../cars/parts.ts'

const SLOT = 2.139, steel = 0xa5b0b5, dark = 0x242d35

/** The front and back tables take the same stroke, but each replacement
 * has the right size, hinge offset, paint and registration for its car. */
export class BumperTable {
  private readonly jack: THREE.Mesh
  private readonly tray: THREE.Mesh
  private readonly rail: THREE.Mesh
  private part?: THREE.Mesh
  private height = 0
  private reach = 0

  constructor(frame: THREE.Group, end: number) {
    const plate = new Batch()
    plate.box(2.113, .019, .456, 0, .025, end * SLOT, 0x4f5561, LOOK.metal, .006)
    plate.box(2.014, .023, .385, 0, .028, end * SLOT, dark, LOOK.rubber, .004)
    const poles = new Batch(), cradle = new Batch()
    for (const side of [-1, 1]) {
      for (let i = -3; i <= 3; i++) plate.cyl(.013, .013, .017, i * .295, .032, end * SLOT + side * .211, steel, LOOK.metal, 6)
      poles.cyl(.057, .057, 1.24, side * .502, -.74, 0, steel, LOOK.metal, 12)
      poles.box(.133, .136, .209, side * .502, -.14, 0, dark, LOOK.rubber, .014)
      cradle.box(.27, .052, .15, side * .519, -.026, 0, dark, LOOK.rubber, .009)
    }
    this.jack = poles.box(1.16, .088, .197, 0, -.153, 0, dark, LOOK.metal, .01).mesh()
    this.rail = new Batch().box(.348, .048, 1, 0, -.109, 0, steel, LOOK.metal, .004).mesh()
    this.tray = cradle.box(1.326, .057, .164, 0, -.077, 0, 0xf8ad32, LOOK.gloss, .008).mesh()
    this.jack.position.z = end * SLOT
    this.jack.visible = false
    this.jack.add(this.rail, this.tray)
    frame.add(plate.mesh(), this.jack)
  }

  load(bar: Bumper, dir: number, lifted: number): void {
    if (!this.part) {
      this.part = solid(bar.mesh.geometry)
      this.tray.add(this.part)
    }
    this.part.geometry = bar.mesh.geometry
    this.part.rotation.y = dir < 0 ? Math.PI : 0
    this.part.position.y = bar.half[1]
    this.height = lifted + bar.mount.y - bar.half[1]
    this.reach = bar.mount.z * dir - this.jack.position.z
    this.jack.visible = true
    this.draw(0, 0, false)
  }

  clear(): void { this.jack.visible = false }

  draw(up: number, across: number, fitted: boolean): void {
    if (!this.jack.visible || !this.part) return
    this.jack.position.y = -.36 + (this.height + .36) * up
    this.tray.position.z = this.reach * across
    this.rail.position.z = this.tray.position.z / 2
    this.rail.scale.z = Math.abs(this.tray.position.z) + .09
    this.part.visible = !fitted
  }
}
