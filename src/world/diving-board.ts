import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import { BASIN_Z } from './basin.ts'
import { DECK, TOWER_X, TOWER_Z, WIDE } from './belfry.ts'

const POST = WIDE / 2 - 0.083, HEIGHT = 0.96, HINGE = 3.103
const PIVOT = new THREE.Vector3(0, HINGE, POST), SIDE = new THREE.Vector3(1, 0, 0)
const SWING = 0.55

/** Part of the rail folds down on its hinges to reveal a springboard.
 * Move its solid face on the physics clock, even when the picture skips a frame. */
export class DivingBoard {
  private readonly plank = prototype('springboard', b => {
    const iron = 0x253458, oak = 0x995132, yellow = 0xffc634
    b.box(1.91, HEIGHT, 0.085, 0, HEIGHT / 2, 0, iron, LOOK.metal, 0.016)
    for (let i = 0; i < 5; i++) b.box(1.84, 0.165, 0.025, 0, 0.098 + i * 0.19, -0.036, oak, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      b.box(0.056, 0.91, 0.017, e * 0.82, 0.48, -0.052, yellow, LOOK.paint, 0)
      b.cyl(0.076, 0.076, 0.29, e * 0.66, 0, 0, 0xbd8435, LOOK.metal, 12, { rz: Math.PI / 2 })
      for (const y of [0.238, 0.578]) b.box(0.313, 0.106, 0.021, e * 0.108, y, -0.049, yellow, LOOK.glow, 0, { rz: -e * 0.65 })
    }
  })
  private collider = -1
  private elapsed = 0
  private moving = false
  get open(): boolean { return this.elapsed >= SWING }
  get unlocked(): boolean { return this.moving || this.open }

  install(object: THREE.Group, shapes: Shape[]): void {
    this.plank.position.copy(PIVOT)
    object.add(this.plank)
    this.collider = shapes.length
    shapes.push({ kind: 'box', half: [0.95, HEIGHT / 2, 0.047], at: [0, HINGE + HEIGHT / 2, POST], massless: true })
  }

  private rotate(deck: Thing, angle: number): void {
    const c = deck.colliders[this.collider]
    this.plank.quaternion.setFromAxisAngle(SIDE, angle)
    c?.setRotationWrtParent(this.plank.quaternion)
    c?.setTranslationWrtParent(new THREE.Vector3(0, HEIGHT / 2, 0).applyQuaternion(this.plank.quaternion).add(PIVOT))
    if (deck.spec.object) deck.spec.object.userData.stir++
  }

  reset(deck: Thing | undefined): void {
    if (this.elapsed && deck) this.rotate(deck, 0)
    this.moving = false
    this.elapsed = 0
  }
  drop(): void { if (!this.open) this.moving = true }

  /** True just once, when the hinges hit their stops. */
  step(deck: Thing | undefined, h: number): boolean {
    if (!this.moving || !deck || deck.state !== 'home') return false
    this.elapsed = Math.min(SWING, this.elapsed + h)
    const t = this.elapsed / SWING
    this.rotate(deck, Math.PI / 2 * t * t * (2.2 - 1.2 * t))
    this.moving = !this.open
    return this.open
  }

  above(at: THREE.Vector3): boolean {
    const z = at.z - TOWER_Z
    return this.unlocked && Math.abs(at.x - TOWER_X) < 1 && z > 1.43 && z < POST + HEIGHT + 0.19 && at.y > DECK + 0.8 && at.y < DECK + 2.85
  }

  /** Aim for the spray just short of the duck. The wind and steering can still carry you away. */
  throw(at: THREE.Vector3): THREE.Vector3 {
    const time = 2.16
    return new THREE.Vector3((TOWER_X - at.x) / time, 7.4, (BASIN_Z - at.z) / time)
  }
}
