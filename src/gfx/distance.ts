import * as THREE from 'three'
import { LAYER } from './layers.ts'

interface Seen { object: THREE.Object3D; r: number; out: boolean }
const BOX = new THREE.Box3(), BALL = new THREE.Sphere()
/** Frames it takes to get round everybody. */
const LAP = 8

/** Leaves out whatever is too far away to be more than a few dots. Does not touch `visible`, which belongs to whoever owns the thing. */
export class Distance {
  /** Something one metre across is drawn up to this far away. */
  sharp = 260
  private readonly all: Seen[] = []
  private turn = 0

  add(object: THREE.Object3D): void {
    object.updateMatrixWorld(true)
    BOX.setFromObject(object).getBoundingSphere(BALL)
    this.all.push({ object, r: Math.max(0.2, BALL.radius), out: false })
  }

  update(eye: THREE.Vector3): void {
    this.turn = (this.turn + 1) % LAP
    for (let i = this.turn; i < this.all.length; i += LAP) {
      const s = this.all[i]
      if (!s) continue
      // a little later out than in, so that nothing blinks
      const out = s.object.position.distanceTo(eye) > s.r * 2 * this.sharp * (s.out ? 0.95 : 1)
      if (out === s.out) continue
      s.out = out
      s.object.traverse((o) => {
        o.layers.toggle(LAYER.away)
        if (!o.layers.isEnabled(LAYER.pooled)) o.layers.toggle(LAYER.shown)
      })
    }
  }
  get left(): number {
    return this.all.filter((s) => s.out).length
  }
}
