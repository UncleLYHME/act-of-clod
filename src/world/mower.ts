import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { keepWithParent } from '../gfx/pool.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { where } from './bangs.ts'
import type { Site } from './context.ts'
import type { Meadow } from './meadow.ts'

const body = 0x23704c, dark = 0x2b2933, silver = 0xa39e99
const q = new THREE.Quaternion(), p = new THREE.Vector3(), v = new THREE.Vector3()
const OPEN = .125

/** A sputtering pull starter, a short burst of exhaust and a flywheel
 * that coasts to rest. The tyres turn with the distance actually rolled. */
export class Mower {
  private readonly wheels: THREE.Mesh[] = []
  private readonly starter: THREE.Mesh
  readonly mower: Thing
  private readonly site: Site
  private readonly root = new THREE.Group()
  private rev = 0
  private next = 0
  readonly forwardDrive: boolean
  private readonly bail: THREE.Mesh
  private burst = false
  private readonly last = new THREE.Vector3(Infinity, 0, 0)
  private readonly stand = new THREE.Vector3()
  private spray = 0

  constructor(s: Site, at: [number, number, number], ry: number, forwardDrive = false) {
    this.site = s
    this.forwardDrive = forwardDrive
    const o = this.root
    o.userData.stir = 0
    o.add(prototype('grassMotor', b => {
      b.box(.62, .21, .865, 0, -.101, 0, body, LOOK.gloss, .069)
      b.box(.577, .062, .859, 0, -.203, 0, 0x1f4737, LOOK.metal, .023)
      b.box(.399, .185, .468, 0, .058, -.046, dark, LOOK.metal, .049)
      for (let i = 0; i < 4; i++) b.box(.419, .017, .218, 0, .013 + i * .031, -.131, silver, LOOK.metal, .004)
      b.cyl(.183, .198, .105, 0, .157, -.067, 0xc63e2d, LOOK.gloss, 15)
      b.cyl(.073, .073, .196, .148, .089, .211, dark, LOOK.rubber, 10)
      b.cyl(.065, .065, .035, .148, .203, .211, 0xf6cb46, LOOK.gloss, 10)
      b.cyl(.042, .045, .135, -.22, .087, .106, silver, LOOK.metal, 9, { rz: Math.PI / 2 })
      b.cyl(.029, .029, .021, -.286, .087, .106, dark, LOOK.rubber, 8, { rz: Math.PI / 2 })
      for (const e of [-1, 1]) {
        b.pipe([[e * .269, -.07, .212], [e * .246, .312, .594], [e * .24, .816, 1.007]], .022, silver, LOOK.metal, 7)
        b.cyl(.043, .043, .05, e * .267, .277, .548, 0xfbd347, LOOK.paint, 7, { rz: Math.PI / 2 })
      }
      b.cyl(.0235, .0235, .556, 0, .816, 1.007, dark, LOOK.rubber, 12, { rz: Math.PI / 2 })
      b.pipe([[-.16, .18, .048], [-.256, .3, .549], [-.25, .76, .958]], .011, dark, LOOK.rubber, 5)
    }))
    this.bail = prototype('deadMan', b => {
      const red = 0xd54832
      b.cyl(.008, .008, .48, 0, .139, 0, red, LOOK.gloss, 8, { rz: Math.PI / 2 })
      for (const x of [-.24, .24]) {
        b.cyl(.008, .008, .139, x, .0695, 0, red, LOOK.gloss, 8)
        b.ball(.008, x, .139, 0, red, LOOK.gloss)
        b.cyl(.028, .028, .062, x, 0, 0, dark, LOOK.rubber, 8, { rz: Math.PI / 2 })
      }
    })
    this.bail.position.set(0, .703, .92)
    this.bail.rotation.x = OPEN
    o.add(this.bail)
    this.starter = prototype('flywheel', b => {
      b.cyl(.13, .135, .042, 0, 0, 0, dark, LOOK.metal, 14)
      for (let i = 0; i < 9; i++) b.at(0, 0, 0, i * .698, () => b.box(.019, .008, .064, 0, .022, .081, silver, LOOK.metal, 0))
      b.box(.084, .051, .043, 0, .052, 0, 0xe34b2c, LOOK.paint, .011)
    })
    this.starter.position.set(0, .216, -.067)
    o.add(this.starter)
    for (const e of [-1, 1]) for (const z of [-.29, .29]) {
      const wheel = keepWithParent(prototype('mowerWheel', b => {
        b.cyl(.129, .129, .081, 0, 0, 0, dark, LOOK.rubber, 13, { rz: Math.PI / 2 })
        b.cyl(.077, .077, .091, 0, 0, 0, 0xfbe389, LOOK.gloss, 11, { rz: Math.PI / 2 })
        b.cyl(.025, .025, .103, 0, 0, 0, silver, LOOK.metal, 7, { rz: Math.PI / 2 })
        b.box(.095, .015, .047, 0, 0, .048, 0xd59836, LOOK.metal, 0)
      }))
      wheel.position.set(e * .324, -.196, z)
      this.wheels.push(wheel)
      o.add(wheel)
    }
    this.mower = s.add({
      name: 'Lawnmower, petrol', cover: 'hazard', value: 380, nature: 'loose', at, ry, mass: 18, friction: .61, bounce: .08, damping: 2.8,
      footprint: { patches: [
        { at: [0, 0, 0], rest: .325, diameter: 1.63 },
        ...this.wheels.map(w => ({ at: w.position.toArray(), rest: .129, diameter: .49 })),
      ] },
      shapes: [{ kind: 'box', half: [.356, .272, .429], at: [0, -.053, 0] },
        { kind: 'box', half: [.26, .574, .029], at: [0, .396, .623], rx: .735, massless: true },
        { kind: 'box', half: [.278, .059, .054], at: [0, .837, 1.012], massless: true }],
      touchy: 9.1, handImpulse: .186, debris: { bit: 'puff', color: [0x4a4450], n: 8 }, object: o,
      onSmack: t => {
        if (this.rev > 0) return
        this.burst = true
        this.rev = 1.21
        this.next = 0
        s.sound.play('putter', { at: t.body.translation() })
      },
      onKnock: t => { this.rev = 0; s.events.explode(where(t), .42); t.remove() },
      onReset: () => {
        this.rev = this.spray = 0
        this.burst = false
        this.bail.rotation.x = OPEN
        this.last.x = Infinity
        for (const part of [...this.wheels, this.starter]) part.rotation.set(0, 0, 0)
        o.userData.stir++
      },
    })
  }

  /** The map follows the handle, even if a previous operator has
   * parked it at the other end of the lawn. */
  get approach(): THREE.Vector3 | undefined {
    const { position: at, quaternion: tilt } = this.root
    if (!this.forwardDrive || this.mower.state === 'gone' || at.y > .47 || at.y < .2 || tilt.x ** 2 + tilt.z ** 2 > .004) return
    return this.stand.set(0, 0, 1.68).applyQuaternion(tilt).add(at).setY(at.y + .55)
  }

  /** Release the safety bar and the blade coasts to a stop. The
   * self-propelled burst is only for a smack on the starter. */
  squeeze(k: number): void {
    this.bail.rotation.x = OPEN + .325 * k
    this.root.userData.stir++
    if (k < 1) return
    this.burst = false
    if (!this.rev) {
      this.next = 0
      this.site.sound.play('putter', { at: this.mower.body.translation() })
    }
    this.rev = .35
  }

  step(h: number, grass: Meadow): void {
    const t = this.mower
    if (t.state === 'gone' || (!this.rev && !t.moving)) return
    q.copy(t.body.rotation() as THREE.Quaternion)
    const forward = v.set(0, 0, 1).applyQuaternion(q)
    const speed = forward.dot(t.body.linvel() as THREE.Vector3)
    const spin = t.body.angvel().y
    for (const tyre of this.wheels) tyre.rotation.x += (speed - spin * tyre.position.x) * h / .129
    if (this.rev > 0) {
      this.rev = Math.max(0, this.rev - h)
      this.starter.rotation.y += h * 67 * Math.min(1, this.rev * 3)
      this.spray -= h
      const at = t.body.translation()
      if (this.rev < 1.09 && at.y < .37 && q.x * q.x + q.z * q.z < .01) {
        const yaw = Math.atan2(forward.x, forward.z)
        if (this.forwardDrive && this.burst && this.rev > .15 && Math.abs(speed) < 1.87) {
          const vel = t.body.linvel(), go = Math.min(1.87, -speed + h * 18)
          t.body.setLinvel({ x: -forward.x * go, y: vel.y, z: -forward.z * go }, true)
        }
        if (this.last.distanceToSquared(at as THREE.Vector3) >= .028 ** 2) {
          this.last.copy(at as THREE.Vector3)
          const count = grass.mow(at.x, at.z, yaw)
          if (count && this.spray <= 0) {
            this.spray = .069
            p.set(.315, -.177, .02).applyQuaternion(q).add(this.last)
            this.site.particles.burst('leaf', p, { n: Math.min(13, 3 + count), speed: 1.13, size: .047,
              life: .46, spread: .07, color: [0x8eaf45, 0xd3d868, 0x659039], push: v.set(1.05, .96, .21).applyQuaternion(q) })
          }
        }
      } else this.last.x = Infinity
      if ((this.next -= h) < 0) {
        this.next = .133
        p.set(-.286, .087, .106).applyQuaternion(q).add(t.body.translation() as THREE.Vector3)
        this.site.particles.burst('puff', p, { n: 3, speed: .41, size: .064, spread: .02, life: .48,
          color: 0xded7ca, push: v.set(-1.25, .45, .12).applyQuaternion(q) })
      }
    }
    this.root.userData.stir++
  }
}
