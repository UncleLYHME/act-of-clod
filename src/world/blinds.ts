import * as THREE from 'three'
import type { Kit } from '../gfx/kit.ts'
import type { Suite } from './shell.ts'

const V = new THREE.Vector3()
const LAP = 8
/** Closer than this you could be looking in from anywhere, through anything. */
const NEXT_DOOR = 26

/** Draws the furniture of the rooms you could be looking into, and leaves out the rest of the town's. */
export class Blinds {
  /** Metres. Further away than this nobody can tell a bed from a bath. */
  nosy = 130
  private readonly rooms: { suite: Suite; shut: boolean }[]
  private readonly goods: Kit
  private turn = 0

  constructor(goods: Kit, suites: readonly Suite[]) {
    this.goods = goods
    this.rooms = suites.map((suite) => ({ suite, shut: false }))
  }

  /** From here, is there a window of this room that faces you? */
  private open(s: Suite, eye: THREE.Vector3): boolean {
    const d = V.copy(eye).sub(s.at), far = d.length()
    if (far > this.nosy) return false
    if (far < NEXT_DOOR) return true
    const sin = Math.sin(s.yaw), cos = Math.cos(s.yaw), out = d.x * sin + d.z * cos, along = d.x * cos - d.z * sin
    return (s.front ? out : -out) > s.deep / 2 - 1 || s.ends.some((e) => along * e > s.w / 2 - 1)
  }

  update(eye: THREE.Vector3, cut = false): void {
    this.turn = (this.turn + 1) % LAP
    for (let i = cut ? 0 : this.turn; i < this.rooms.length; i += cut ? 1 : LAP) {
      const r = this.rooms[i]
      if (!r) continue
      const shut = !this.open(r.suite, eye)
      if (!shut && !r.shut) continue
      r.shut = shut
      // what has been thrown out of a window is everybody's business
      for (const { piece, thing } of r.suite.goods) this.goods.hide(piece, shut && !thing.knocked && !thing.moving)
    }
  }
}
