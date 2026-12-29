import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { MILK, pint } from './cases.ts'

/** Only the outer pints in the unstrapped tray can escape. Take
 * their momentum from the float, even on a sideways impact. */
export function spill(s: Site): (truck: Thing) => void {
  const load: Thing[] = Array.from({ length: 6 }, (_, i) => {
    const glass = s.add({ name: 'Loose pint', value: 6, cover: 'food', nature: 'loose', mass: .79,
      at: [0, -29 - i, 0], offstage: true, damping: .68, friction: .62, bounce: .11,
      object: prototype('loose-pint', b => pint(b, 0, -.16, 0)),
      shapes: [{ kind: 'post', r: .072, h: .313 }],
      onStrike: (t, hit) => {
        if (hit.speed < 4.37 || hit.by && load.includes(hit.by)) return 0
        const p = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)
        t.remove()
        s.sound.play('glass', { at: p, k: .39 })
        s.particles.burst('drop', p, { color: [MILK, 0xffffff], n: 17, speed: 2.81, life: .437, size: .053, push: { x: 0, y: 1.75, z: 0 } })
        s.particles.burst('shard', p, { color: [0xd1f3ec, 0xc5ddee], n: 6, speed: 2.1, life: .63, size: .032 })
        return 0
      } })
    glass.remove()
    return glass
  })
  return truck => {
    const p = new THREE.Vector3().copy(truck.body.translation() as THREE.Vector3)
    const q = new THREE.Quaternion().copy(truck.body.rotation() as THREE.Quaternion)
    // The short ends of the crate take the fore-and-aft shock. The
    // outer row goes over the open side instead of through the cab.
    const v = new THREE.Vector3().copy(truck.body.linvel() as THREE.Vector3)
    const drift = truck.before.clone().sub(v).clampLength(0, .87)
    s.sound.play('clink', { at: p, k: 1.16 })
    load.forEach((t, i) => {
      const e = i < 3 ? -1 : 1, row = i % 3 - 1
      const at = new THREE.Vector3(e * .744, .794, -.717 + row * .205).applyQuaternion(q).add(p)
      const push = new THREE.Vector3(e * (3.59 + row * .54), 1.95 + e * row * .34, row * 1.552)
        .applyQuaternion(q).add(v).add(drift)
      t.appear(at)
      t.body.setRotation(q, true)
      t.body.setLinvel(push, true)
      t.body.setAngvel({ x: 6 * row, y: 2, z: 7.56 * e }, true)
    })
  }
}
