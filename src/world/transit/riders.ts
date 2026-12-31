import { Vector3 } from 'three'
import { makeRng } from '../../core/math.ts'
import { perform } from '../../life/acts.ts'
import { somebody } from '../../life/looks.ts'
import type { Site } from '../context.ts'
import { yaw, type Line } from './lines.ts'

const UP = new Vector3(0, 1, 0)

/** Two regulars on opposite benches. Their places are reserved when
 * the coach is built, so the six free places are the only seat prompts. */
export function regulars(s: Site, line: Line, centre: Vector3) {
  const rng = makeRng(6137 + line.axis), turn = yaw(line)
  const riders = [-1, 1].map(e => {
    const { look, gait } = somebody(rng, { prop: 'none', build: e > 0 ? 2 : 6 })
    const fig = s.crowd.add(look)
    fig.seated = true
    // Same seated root as a resident, 49 cm above the cushion.
    const place = new Vector3(.868 * e, .98, 2.41 * e).applyAxisAngle(UP, turn)
    fig.q.setFromAxisAngle(UP, turn - e * Math.PI / 2)
    return { fig, gait, place, phase: rng.range(0, 6) }
  })
  return (dt: number) => {
    const nearby = s.eye.distanceToSquared(centre) < 90 ** 2
    for (const { fig, gait, place, phase } of riders) {
      const was = fig.shown
      fig.shown = nearby
      if (!nearby) continue
      fig.p.copy(centre).add(place)
      const t = s.time + phase
      const act = t % 14 < 1.98 ? 'chat' : 'sit'
      const gaze = { turn: .56 * Math.sin(t * .717), nod: .116 * Math.cos(t * .83) }
      perform(fig.limbs, act, t, gait, 'none', 9, was ? dt : 1, gaze, true)
      fig.face.react(act, t, dt)
      fig.blink = Math.max(0, 1 - Math.abs(t % 4.1 - 2) * 11)
    }
  }
}
