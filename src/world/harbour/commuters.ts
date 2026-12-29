import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { perform } from '../../life/acts.ts'
import type { Figure } from '../../life/crowd.ts'
import { somebody, type Gait } from '../../life/looks.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Crossing } from './crossing.ts'

interface Rider {
  seat: THREE.Vector3
  turn: THREE.Quaternion
  gait: Gait
  fig: Figure
  side: number
  duck: number
}

/** Take the two diagonal benches. Leave the other pair free to stand
 * on. Both the visible passengers and the space taken up by their
 * knees travel in the boat's frame, even if it breaks its moorings. */
export class Commuters {
  private readonly s: Site
  private readonly riders: Rider[]
  constructor(s: Site) {
    this.s = s
    const rng = makeRng(8217)
    this.riders = [-1, 1].map(side => {
      const { look, gait } = somebody(rng, side < 0 ?
        { hat: 'cap', coat: 0xe39e2a, garment: 'dungarees', pattern: 0, build: 0 } :
        { hat: 'glasses', coat: 0xda4d58, garment: 'scarf', build: 5 })
      const fig = s.crowd.add(look)
      fig.seated = true
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -side * Math.PI / 2)
      const seat = new THREE.Vector3(side * 1.196, .963, side * 1.44)
      return { side, fig, seat, gait, turn, duck: -1 }
    })
  }

  mount(shapes: Shape[]): void {
    for (const { seat: { x, z }, side } of this.riders) {
      shapes.push({ kind: 'box', at: [x, .981, z], half: [.208, .518, .245] },
        { kind: 'box', at: [side * .772, .31, z], half: [.173, .31, .219] })
    }
  }

  reset(): void {
    for (const r of this.riders) { r.duck = -1; r.fig.shown = false }
  }

  startle(boat: Thing, at: THREE.Vector3): void {
    if (boat.state !== 'home') return
    const p = boat.body.translation()
    for (const r of this.riders) {
      if (Math.abs(at.z - p.z - r.seat.z) > .25 || Math.abs(at.x - p.x - r.seat.x) > .214 ||
        at.y - p.y < .48 || at.y - p.y > 1.51) continue
      this.s.sound.play('yelp', { at })
      r.duck = this.s.time + 1.52
    }
  }

  draw(boat: Thing, route: Crossing, horn: number, dt: number): void {
    const { s } = this, o = boat.spec.object!
    for (const { fig, turn, seat, side, duck, gait } of this.riders) {
      const was = fig.shown
      fig.shown = boat.state !== 'gone' && s.eye.distanceToSquared(o.position) < 76 ** 2
      if (!fig.shown) continue
      fig.p.copy(seat).applyQuaternion(o.quaternion).add(o.position)
      fig.q.copy(o.quaternion).multiply(turn)
      const t = s.time + 3.27 * (side + 1), shore = route.moving ? route.to : route.bank
      const flinch = duck > s.time || boat.state !== 'home' || route.stopped || s.time - horn < .56
      const look = s.time - horn < 2.1
      const wave = !look && side === shore && Math.abs(route.speed) < 3.2 && t % 6.6 < 2.48
      const act = flinch ? 'duck' : wave ? 'wave' : t % 7.1 < 3.45 ? 'chat' : 'sit'
      const gaze = { turn: look ? -.86 : wave ? .96 : -.41 + .52 * Math.sin(t * 1.08), nod: .084 * Math.sin(t * 1.45) }
      perform(fig.limbs, act, t, gait, 'none', flinch ? 15 : 8, was ? dt : 1, gaze, true)
      fig.face.react(act, t, dt)
      fig.blink = Math.max(0, 1 - Math.abs(t % 4.28 - 2) * 12)
    }
  }
}
