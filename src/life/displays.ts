import * as THREE from 'three'
import type { Effect } from '../audio/sound.ts'
import type { Site } from '../world/context.ts'
import type { Display } from '../world/rooms/item.ts'
import { ITEMS } from '../world/rooms/items.ts'
import type { Furniture, Suite } from '../world/shell.ts'

interface Exhibit {
  item: Furniture
  move: (view: Display) => void
  time: number
  hit: number
  shown: boolean
  parked?: THREE.Matrix4
}

const mount = new THREE.Matrix4(), centre = new THREE.Vector3(), parent = new THREE.Quaternion()
const pos = new THREE.Vector3(), rot = new THREE.Quaternion(), angles = new THREE.Euler()

/** Moving parts in the existing furniture batch. Take the parent's
 * actual pose after physics, including a fall, a reset or a hidden room. */
export class Displays implements Display {
  readonly eye = new THREE.Vector3()
  time = 0
  hit = -1
  calm = false
  private previous = -1
  private parts: readonly number[] = []
  private readonly site: Site
  private readonly exhibits: Exhibit[] = []

  constructor(site: Site, suites: readonly Suite[]) {
    this.site = site
    for (const suite of suites) for (const item of suite.goods) {
      const move = ITEMS[item.put.key].move
      if (move && item.parts) this.exhibits.push({ item, move, time: item.piece % 29, hit: -1, shown: true })
    }
  }

  reset(): void {
    for (const e of this.exhibits) {
      e.hit = -1
      e.parked = undefined
    }
  }

  draw(dt: number, viewer: THREE.Vector3, calm: boolean): void {
    const { goods } = this.site
    this.calm = calm
    for (const e of this.exhibits) {
      const { thing, piece, parts } = e.item
      if (!parts) continue
      this.previous = e.hit
      e.hit = !thing.knocked ? -1 : e.hit < 0 ? 0 : e.hit + dt
      const shown = goods.attachment(piece, viewer, Infinity, mount)
      if (shown !== e.shown) {
        for (const id of parts) goods.show(id, shown)
        e.shown = shown
        e.parked = undefined
      }
      if (!shown) continue
      centre.setFromMatrixPosition(mount)
      // Hold the last pose outside the room. Even a displaced display can
      // rest, but follow a moving parent and finish any delayed reactions.
      if (centre.distanceToSquared(viewer) > 15 ** 2 && (e.hit < 0 || e.hit > 2)) {
        if (e.parked?.equals(mount)) continue
        e.parked = (e.parked ?? new THREE.Matrix4()).copy(mount)
      } else e.parked = undefined
      parent.setFromRotationMatrix(mount)
      this.eye.copy(viewer).sub(centre).applyQuaternion(rot.copy(parent).invert())
      if (!calm) e.time += dt
      this.time = e.time
      this.hit = e.hit
      this.parts = parts
      e.move(this)
    }
  }

  /** Rotate in the frame of the object, keeping the hinge fixed, then
   * apply any slide in the same local coordinates. */
  turn(part: number, pivot: readonly [number, number, number], rx: number, ry = 0, rz = 0, dx = 0, dy = 0, dz = 0): void {
    const id = this.parts[part]
    if (id === undefined) return
    rot.setFromEuler(angles.set(rx, ry, rz, 'YXZ'))
    pos.fromArray(pivot).negate().applyQuaternion(rot)
    pos.x += pivot[0] + dx
    pos.y += pivot[1] + dy
    pos.z += pivot[2] + dz
    pos.applyQuaternion(parent).add(centre)
    this.site.goods.place(id, pos, rot.premultiply(parent))
  }

  cue(after: number, sound: Effect, k: number): void {
    if (this.previous < after && this.hit >= after && this.eye.lengthSq() < 15 ** 2) {
      this.site.sound.play(sound, { at: centre, k })
    }
  }
}
