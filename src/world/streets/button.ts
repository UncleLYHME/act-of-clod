import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { followCap, plunger } from '../plunger.ts'

const INK = 0x263744, BRASS = 0xe6aa43, face = { rx: Math.PI / 2 }
const Y = 1.228, Z = .142, READY = .22

/** Chest-height push button. Mount the back of the box 27 cm inside
 * the machine. The little step keeps the player's elbows free. */
export class Button {
  readonly thing: Thing
  readonly cap: THREE.Mesh
  private readonly out: THREE.Vector3
  private age = 1

  constructor(s: Site, text: string, x: number, z: number, yaw: number, push: () => void) {
    this.out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const g = prototype('street-button', b => {
      b.box(.633, 1.47, .276, 0, .735, -.138, INK, LOOK.gloss, .036)
        .box(.686, .533, .326, 0, Y, -.15, 0x196263, LOOK.gloss, .044)
        .box(.686, .074, .341, 0, 1.5, -.149, BRASS, LOOK.metal, .017)
        .box(.661, .061, .333, 0, .951, -.143, BRASS, LOOK.metal, .011)
      for (const e of [-1, 1]) {
        b.box(.055, .322, .388, e * .264, .166, .087, INK, LOOK.gloss, .021)
          .cyl(.021, .021, .812, e * .263, .722, .025, BRASS, LOOK.metal, 10)
      }
      b.cyl(.044, .044, .642, 0, .318, .269, BRASS, LOOK.metal, 14, { rz: Math.PI / 2 })
        .box(.493, .035, .292, 0, .27, .113, 0x904d38, LOOK.wood, .007)
      b.cyl(.209, .228, .071, 0, Y, .038, BRASS, LOOK.metal, 36, face)
        .cyl(.17, .176, .061, 0, Y, .081, 0x632323, LOOK.rubber, 36, face)
    })
    this.cap = plunger(text)
    this.cap.position.set(0, Y, Z)
    g.add(this.cap)
    g.userData.stir = 0
    const onCap = (at: THREE.Vector3) => {
      const dx = at.x - x, dz = at.z - z, depth = dx * this.out.x + dz * this.out.z
      return depth > .071 && depth <= .201 && Math.hypot(at.y - Y, dx * this.out.z - dz * this.out.x) < .151
    }
    this.thing = s.add({
      name: text + ' button', at: [x, 0, z], ry: yaw, nature: 'fixed', cover: 'contents', value: 80, object: g,
      shapes: [{ kind: 'box', half: [.337, .767, .162], at: [0, .767, -.146] },
        { kind: 'box', half: [.302, .178, .162], at: [0, .178, .15] },
        { kind: 'post', r: .144, h: .153, axis: 'z', at: [0, Y, .113] }],
      plunger: (t, at) => onCap(at) ? followCap(t, this.cap) : undefined,
      onSmack: (_, { at }) => {
        if (!onCap(at) || this.age < READY) return
        this.age = 0
        s.sound.play('tick', { at })
        push()
      },
      onReset: () => { this.age = 1; this.cap.position.z = Z; g.userData.stir++ },
    })
  }

  distance(p: THREE.Vector3): number {
    const c = this.thing.home.p
    return Math.hypot(p.x - c.x - this.out.x * Z, p.z - c.z - this.out.z * Z)
  }

  incline(p: THREE.Vector3, yaw: number): number | null {
    const c = this.thing.home.p, x = p.x - c.x - this.out.x * Z, z = p.z - c.z - this.out.z * Z
    if (p.y > 1.38 || x * x + z * z > 1.58 || x * this.out.x + z * this.out.z <= 0) return null
    const d = Math.hypot(x, z), ahead = z * Math.cos(yaw) - x * Math.sin(yaw)
    const aim = THREE.MathUtils.smoothstep(ahead / Math.max(.01, d), .66, .98)
    return -aim * (1 - THREE.MathUtils.smoothstep(d, .72, 1.25)) * Math.min(1.15, .45 / Math.max(.18, d))
  }

  step(h: number): void {
    if (this.age >= READY) return
    this.age += h
    this.cap.position.z = Z - .064 * clamp(Math.min(this.age / .054, 1 - (this.age - .054) / .16))
    this.thing.spec.object!.userData.stir++
  }
}
