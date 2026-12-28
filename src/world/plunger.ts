import type * as THREE from 'three'
import type { Thing } from '../physics/thing.ts'
import { Batch, fine } from '../gfx/batch.ts'
import { sign } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'

const face = { rx: Math.PI / 2 }

/** Lens, rounded shoulder and retaining ring. The legend travels with
 * the plunger so it stays legible from directly above the console. */
export function plunger(title: string): THREE.Mesh {
  const cap = fine(() => new Batch()
    .spin([[.118, -.051], [.134, -.049], [.14, -.038], [.144, .017], [.142, .027],
      [.137, .037], [.126, .046], [.113, .05], [.103, .05], [.098, .046], [.088, .046], [0, .046]],
    0, 0, 0, 0xf83222, [.17, .043, .18, 0], 44, face)
    .ring(.111, .0032, 0, 0, .049, 0xffb575, LOOK.gloss, {}, 44)
    .ring(.138, .0054, 0, 0, -.034, 0x81182a, LOOK.rubber, {}, 40).mesh())
  const name = sign([title], .177, .071, { ink: '#fff6d6', bg: '#a01419', border: '#ffd88b', backlit: true, res: 1370 })
  name.position.z = .0477
  cap.add(name)
  return cap
}

/** The plunger is mounted directly on the vehicle. Use the current
 * physics transform even when the renderer hasn't drawn the turn yet. */
export function followCap(t: Thing, cap: THREE.Mesh) {
  return (out: THREE.Vector3) => {
    out.set(0, 0, .048).applyQuaternion(cap.quaternion).add(cap.position)
      .applyQuaternion(t.body.rotation()).add(t.body.translation())
  }
}
