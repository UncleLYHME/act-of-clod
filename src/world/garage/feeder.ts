import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Axles } from '../axles.ts'
import { BumperTable } from './bumpers.ts'
import { roadWheel } from '../axles.ts'

const smooth = THREE.MathUtils.smoothstep
const SLOT = 1.212
// The tray starts below the diameter of even the larger van tyre.
const BOTTOM = -.82, RISE = .71
const OUT = .56, ACROSS = .36
const IN = OUT + ACROSS

/** A recessed wheel table at each jacking point. Keep the bare hub and
 * its smaller contact patch on the car until the socket lines up. */
export class Feeder {
  private readonly frame: THREE.Group
  private readonly bars: BumperTable[]
  private readonly tables: ReturnType<typeof table>[] = []
  private travel = 0
  private fitted = false

  constructor(frame: THREE.Group) {
    this.frame = frame
    this.bars = [-1, 1].map(end => new BumperTable(frame, end))
    const pit = new Batch()
    for (const e of [-1, 1]) for (const end of [-1, 1]) {
      const x = SLOT * e, z = end * 1.161
      pit.box(.426, .014, 1.069, x, .026, z, 0x515563, LOOK.metal, .004)
      pit.box(.326, .016, .996, x, .031, z, 0x222635, LOOK.rubber, .003)
      for (const side of [-1, 1]) for (const edge of [-1, 1]) {
        pit.cyl(.011, .012, .016, x + side * .181, .037, z + edge * .441, 0xc5bbaf, LOOK.metal, 6)
      }
      this.tables.push(table(frame))
    }
    frame.add(pit.mesh())
  }

  get progress(): number { return this.fitted ? 0 : smooth(this.travel, 0, IN) }

  load(a: Axles, direction: number, lifted: number): void {
    this.clear()
    for (const bar of a.bumpers) {
      if (bar.mesh.visible) continue
      this.bars[bar.mount.z * direction > 0 ? 1 : 0]!.load(bar, direction, lifted)
      this.frame.userData.stir++
    }
    for (const [i, { ram, fork, wheel }] of this.tables.entries()) {
      const original = a.tyres[i]!
      if (original.visible) continue
      const { x, z } = original.position
      const side = direction * Math.sign(x)
      ram.position.set(side * SLOT, BOTTOM, z * direction)
      ram.visible = wheel.visible = true
      fork.position.x = 0
      wheel.scale.set(1, a.radius / .34, a.radius / .34)
      wheel.rotation.set(original.rotation.x, direction > 0 ? 0 : Math.PI, 0, 'YXZ')
      wheel.position.y = a.radius
      this.frame.userData.stir++
    }
  }

  clear(): void {
    for (const bar of this.bars) bar.clear()
    if (this.travel > 0) this.frame.userData.stir++
    for (const { ram } of this.tables) {
      if (ram.visible) this.frame.userData.stir++
      ram.visible = false
    }
    this.travel = 0
    this.fitted = false
  }

  /** If the driver asks to come down early, pull the spare back into
   * the floor from its current position. Never leave two wheels fitted. */
  step(a: Axles, h: number, remaining: number, cancelled: boolean): void {
    if (!this.fitted && !cancelled && remaining > IN) return
    if (remaining <= 0 && !cancelled) this.fitted = true
    if (!this.fitted && !cancelled) this.travel = IN - remaining
    else if (!this.travel) {
      if (cancelled) this.clear()
      return
    } else this.travel = Math.max(0, this.travel - h * 1.58)
    const up = smooth(this.travel, 0, OUT), across = smooth(this.travel, OUT, IN)
    for (const bar of this.bars) {
      if (this.travel) bar.draw(up, across, this.fitted)
      else bar.clear()
    }
    this.frame.userData.stir++
    for (const [i, { ram, fork, wheel, slide }] of this.tables.entries()) {
      if (!ram.visible) continue
      ram.position.y = BOTTOM + (RISE - BOTTOM) * up
      fork.position.x = Math.sign(ram.position.x) * (Math.abs(a.tyres[i]!.position.x) - SLOT) * across
      slide.position.x = fork.position.x / 2
      slide.scale.x = Math.abs(fork.position.x) + .07
      wheel.visible = !this.fitted
      if (!this.travel) ram.visible = false
    }
  }
}

function table(frame: THREE.Group) {
  const shaft = new Batch(), shelf = new Batch()
  shaft.cyl(.076, .076, .765, 0, -.441, 0, 0xb4c0c2, LOOK.metal, 14)
  shaft.box(.25, .136, .284, 0, -.126, 0, 0x344652, LOOK.metal, .016)
  shelf.box(.264, .074, .512, 0, -.039, 0, 0xf6a432, LOOK.metal, .012)
  for (const e of [-1, 1]) shelf.cyl(.038, .038, .246, 0, .01, e * .187, 0x40404b, LOOK.rubber, 10, { rz: Math.PI / 2 })
  const slide = new Batch().box(1, .059, .154, 0, -.098, 0, 0x657687, LOOK.metal, .008).mesh()
  const ram = shaft.mesh(), fork = shelf.mesh(), wheel = roadWheel(.34)
  ram.add(fork, slide)
  fork.add(wheel)
  ram.visible = false
  frame.add(ram)
  return { ram, fork, wheel, slide }
}
