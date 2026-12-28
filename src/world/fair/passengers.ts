import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { perform } from '../../life/acts.ts'
import { somebody } from '../../life/looks.ts'
import type { Site } from '../context.ts'
import type { Gondola } from './gondola.ts'

const up = new THREE.Vector3(0, 1, 0)

/** Look out over the town and wave to the loading platform. The root
 * follows the swinging carriage, even when the player's wrecked it. */
export function passengers(s: Site, cars: Gondola[]): (dt: number) => void {
  const rng = makeRng(756)
  const riders = [1, 1, 2, 4, 5, 5, 7, 9, 9, 11].map((i, k) => {
    const { look, gait } = somebody(rng, { prop: 'none' })
    const fig = s.crowd.add(look), side = k % 2 ? -1 : 1
    fig.seated = true
    const turn = new THREE.Quaternion().setFromAxisAngle(up, -side * 1.84)
    const seat = new THREE.Vector3(side * 1.112, .989, rng.range(-.216, .327))
    return { fig, gait, seat, turn, side, car: cars[i]!.body, phase: rng.range(0, 21) }
  })
  return (dt) => {
    for (const { fig, seat, gait, car, turn, phase, side } of riders) {
      const obj = car.spec.object!
      const was = fig.shown
      fig.shown = car.state !== 'gone' && obj.position.distanceToSquared(s.eye) < 88 ** 2
      if (!fig.shown) continue
      fig.p.copy(seat).applyQuaternion(obj.quaternion).add(obj.position)
      fig.q.copy(obj.quaternion).multiply(turn)
      const t = s.time + phase, wave = t % 8.1 < 2.08 && fig.p.y < 12
      const act = car.state !== 'home' ? 'duck' : wave ? 'wave' : phase < 11 ? 'chat' : 'sit'
      const gaze = { turn: -side * (.54 + .52 * Math.sin(t * .77)), nod: .083 * Math.sin(t * 1.47) }
      perform(fig.limbs, act, t, gait, 'none', 10, was ? dt : 1, gaze, true)
      fig.face.react(act, t, dt)
      fig.blink = Math.max(0, 1 - Math.abs(t % 4.33 - 2) * 11)
    }
  }
}
