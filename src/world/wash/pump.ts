import * as THREE from 'three'
import { clamp, wrap } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { WASH } from '../layout.ts'
import type { Cycle } from './cycle.ts'

const TEAL = 0x158690, CREAM = 0xfff3d1, RED = 0xe02425, DARK = 0x183c5b, GOLD = 0xffbc44
const face = { rx: Math.PI / 2 }
const X = WASH.x + 3.942, Z = WASH.z + WASH.gate + 1.538

/** A diaphragm gauge shows the line pressure as the pump spins up.
 * The detent releases on every hit, even during a running cycle. */
export function pump(s: Site, w: Cycle) {
  const o = new THREE.Group(), b = new Batch()
  b.box(1.18, .116, 1.112, 0, .058, 0, DARK, LOOK.rubber)
  b.box(.923, 1.922, .722, 0, 1.044, 0, TEAL, LOOK.gloss, .089)
  b.box(.94, .093, .739, 0, .237, 0, CREAM, LOOK.paint, .031)
  b.box(.952, .277, .736, 0, .44, 0, GOLD, LOOK.gloss, .044)
  for (let j = -1; j < 2; j++) {
    b.box(.624, .059, .029, 0, .717 + j * .079, .367, DARK, LOOK.rubber, .01)
  }
  b.box(.867, 1.043, .101, 0, 1.391, .368, DARK, LOOK.gloss, .047)
  b.cyl(.214, .219, .048, 0, 1.118, .433, CREAM, LOOK.lamp, 18, face)
  b.cyl(.177, .185, .048, 0, 1.118, .455, DARK, LOOK.rubber, 18, face)
  b.cyl(.218, .222, .067, 0, 1.604, .454, GOLD, LOOK.metal, 22, face)
  b.cyl(.184, .187, .024, 0, 1.604, .483, CREAM, LOOK.glow, 22, face)
  for (let j = -5; j <= 5; j++) {
    const a = j * .423
    b.box(.016, .041, .012, Math.sin(a) * .147, 1.604 + Math.cos(a) * .147, .499, j < 3 ? DARK : RED, LOOK.matte, 0, { rz: -a })
  }
  b.cyl(.032, .031, .041, 0, 1.604, .519, GOLD, LOOK.metal, 10, face)
  b.box(1.36, .425, .352, 0, 2.162, 0, GOLD, LOOK.gloss, .041)
  const label = sign(['EXTRA FOAM'], 1.29, .342, { bg: '#133758', ink: '#fff5cd', res: 169, backlit: true })
  label.position.set(0, 2.161, .187)
  for (const u of [-.349, .349]) {
    b.cyl(.074, .074, .253, u, 1.923, -.103, DARK, LOOK.rubber, 9)
    for (let i = 0; i < 3; i++) b.cyl(.031, .031, .032, u, 1.505 + i * .092, .432, CREAM, LOOK.metal, 9, face)
  }
  // A hose hangs from the hook then feeds the low side of the front arch.
  b.cyl(.104, .155, .207, -.5, 1.621, .041, DARK, LOOK.metal, 12, { rz: Math.PI / 2 })
  b.pipe([[-.441, 1.601, .041], [-.696, 1.564, .012], [-.753, .718, .023],
    [-.741, .319, -.101], [-.788, .21, -.59], [-.918, .411, -1.449]], .054, 0x363345, LOOK.rubber, 18)
  const key = new Batch().spin([[.159, 0], [.159, .118], [.128, .144], [0, .151]], 0, 1.118, .418, RED, LOOK.gloss, 18, face).mesh()
  const needle = new Batch().box(.022, .16, .012, 0, .06, 0, RED, LOOK.gloss, .004).mesh()
  needle.position.set(0, 1.604, .514)
  o.add(b.mesh(), key, needle, label)
  o.userData.stir = 0
  const at = new THREE.Vector3(X, 1.118, Z + .55)
  let hit = -1
  const press = () => {
    hit = s.time
    s.sound.play('tick', { at })
    if (w.boost()) {
      s.sound.play('splash', { at })
      s.events.shout('Extra foam!', at.clone().setY(2.55))
    } else s.sound.play('squeak', { at, k: .66 })
  }
  s.add({ name: 'Foam pump', nature: 'fixed', cover: 'street', value: 0, at: [X, 0, Z], object: o,
    shapes: [{ kind: 'box', half: [.466, 1.007, .388], at: [0, 1.007, 0] },
      { kind: 'box', half: [.677, .212, .171], at: [0, 2.16, 0] },
      { kind: 'post', axis: 'z', r: .172, h: .178, at: [0, 1.118, .484] }],
    onSmack: press, onReset: () => { hit = -1 },
  })
  function near(p: THREE.Vector3): boolean {
    return p.z > Z + .43 && at.distanceToSquared(p) < 4
  }
  return {
    key, needle, at, near,
    side(p: THREE.Vector3, yaw: number): number | undefined {
      if (!near(p)) return
      const angle = Math.abs(wrap(yaw))
      return -.779 * (1 - THREE.MathUtils.smoothstep(angle, .31, .96)) * (1 - THREE.MathUtils.smoothstep(at.distanceTo(p), .974, 2))
    },
    draw(): void {
      const t = s.time - hit
      const push = -.084 * clamp(Math.min(t / .041, 1 - (t - .068) / .192))
      const dial = 2.08 - 3.89 * w.air - .59 * w.spray + .051 * w.air * Math.sin(35 * s.time)
      if (push === key.position.z && needle.rotation.z === dial) return
      key.position.z = push
      needle.rotation.z = dial
      o.userData.stir++
    },
  }
}
