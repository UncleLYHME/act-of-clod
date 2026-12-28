import * as THREE from 'three'
import { clamp, damp } from '../../core/math.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Meadow } from '../meadow.ts'
import type { Spot } from '../props.ts'
import { holstein, SHOULDER, stance, WITHERS } from './holstein.ts'

const smooth = THREE.MathUtils.smoothstep, { sin, cos } = Math
const local = new THREE.Vector3(), centre = new THREE.Vector3(), q = new THREE.Quaternion()
const neckAt = new THREE.Vector3(0, SHOULDER, WITHERS)

/** The bell trails the neck. A loose clapper actually has to strike
 * one of the two walls to make a sound. */
class Cowbell {
  angle = 0
  swing = 0
  private speed = 0
  private strike = 0

  kick(): void {
    this.speed = -6.7
    this.strike = 4.1
  }
  step(h: number, lift: number): number {
    this.speed += (-49 * this.angle - 4.3 * this.speed) * h + lift * 2.14
    this.angle += this.speed * h
    this.strike += (-77 * this.swing - 3.1 * this.strike) * h - this.speed * 8.5 * h
    this.swing += this.strike * h
    if (Math.abs(this.swing) < .386 || this.swing * this.strike <= 0) return 0
    const speed = Math.abs(this.strike)
    this.swing = Math.sign(this.swing) * .386
    this.strike *= -.38
    return speed > 1.1 ? clamp(speed * .168, .19, 1) : 0
  }
}

class Cow {
  readonly body: Thing
  readonly model: ReturnType<typeof holstein>
  private readonly phase: number
  private readonly s: Site
  private bell = new Cowbell()
  private elapsed = 0
  private attention = 0
  private yaw = 0
  private surprise = 0
  private recoil = 0
  private pitch = 0
  private mouth = 0
  private blades = 0
  private settled = 0
  private readonly nose = new THREE.Vector3()

  constructor(s: Site, [x, z, ry = 0]: Spot, index: number) {
    this.s = s
    this.phase = 4.219 * index + .51
    this.model = holstein(index % 3)
    // Four planted hooves hold the weight while she grazes. A smack,
    // sprint or vehicle impact takes her off her feet like any loose prop.
    this.body = s.add({
      name: 'Cow, uninsured', cover: 'people', value: 650, nature: 'bolted', grip: 18, object: this.model.root,
      at: [x,.98,z], ry, mass: 70, bounce: .7, friction: .7, footprint: stance,
      shapes: [
        { kind: 'box', half: [.403,.424,.815], at: [0,.079,-.039] },
        { kind: 'box', half: [.333,.316,.122], at: [0,-.664,.534] },
        { kind: 'box', half: [.333,.316,.124], at: [0,-.664,-.607] },
        // A moving head shouldn't shift the centre of mass on the hooves.
        { kind: 'box', half: [.246,.259,.239], at: [0,.195,.85], massless: true },
        { kind: 'box', half: [.206,.19,.37], at: [0,.449,1.288], massless: true },
      ],
      debris: { bit: 'star', color: [0xf5f2ea, 0x2b2c38], n: 12 },
      onSmack: t => { if (t.knocked) this.startle() },
      onKnock: () => this.startle(),
      onReset: () => this.reset(),
    })
    this.reset()
  }

  private startle(): void {
    this.mouth = 1.15
    this.surprise = 2.7
    this.bell.kick()
    this.s.sound.play('moo', { at: this.body.body.translation() })
  }

  private reset(): void {
    this.elapsed = this.yaw = this.surprise = this.recoil = this.mouth = this.attention = 0
    this.bell = new Cowbell()
    this.body.before.set(0, 0, 0)
    this.model.mouthful.visible = false
    this.blades = this.settled = 0
    this.pose(this.s.time + this.phase, 0, 0, false, true)
  }

  graze(grass: Meadow, dt: number, bent: THREE.Vector3[]): void {
    const { head, root, neck, mouthful } = this.model
    if (this.body.state === 'gone' || root.position.distanceToSquared(this.s.eye) > 32 ** 2) {
      mouthful.visible = false
      this.blades = 0
      return
    }
    const at = this.nose.set(0,-.114,.509).applyQuaternion(head.quaternion).add(head.position)
      .applyQuaternion(neck.quaternion).add(neck.position).applyQuaternion(root.quaternion).add(root.position)
    if (at.y < .216 && at.y > 0 && this.body.state === 'home') {
      bent.push(at)
      if (this.blades < .83 && grass.brushing(at.x, at.z)) this.blades = 1.23
    }
    this.blades = Math.max(0, this.blades - dt)
    mouthful.visible = this.blades > .01
    if (mouthful.visible) {
      mouthful.scale.setScalar(smooth(this.blades, 0, 1.03))
      mouthful.rotation.z = .12 * sin(9 * this.s.time)
      root.userData.stir++
    }
  }

  step(h: number, p: THREE.Vector3 | null, contact: boolean): void {
    if (this.body.state === 'gone') return
    const { root } = this.model
    this.elapsed += h
    const near = p && root.position.distanceToSquared(p) < 6.8 ** 2
    // Distant grazing follows the same cycle, in fewer updates.
    if (!contact && !near && !this.surprise && root.position.distanceToSquared(this.s.eye) > 46 ** 2) return
    const dt = this.elapsed
    this.elapsed = 0
    this.mouth = Math.max(0, this.mouth - dt)
    this.surprise = Math.max(0, this.surprise - dt)
    const tipped = root.quaternion.x ** 2 + root.quaternion.z ** 2 > .03
    if (this.body.state === 'loose') {
      // Once all four hooves are down again, keep grazing where the
      // impact left her. A sideways landing must never snap upright.
      const t = this.body, body = t.body, v = body.linvel(), w = body.angvel()
      const upright = root.quaternion.x ** 2 + root.quaternion.z ** 2 < .0003
      const planted = Math.abs(root.position.y - .98) < .025 && upright &&
        Math.hypot(v.x, v.y, v.z, w.x, w.y, w.z) < .095
      this.settled = planted ? this.settled + dt : 0
      if (this.settled > .67) {
        // A light brush can loosen her without spending the first knock.
        const knocked = t.knocked
        t.before.set(0, 0, 0)
        t.appear(root.position)
        t.knocked = knocked
        this.settled = 0
      }
    }
    let alert = 0, target = 0
    if (near && !tipped) {
      local.copy(p).sub(root.position).applyQuaternion(q.copy(root.quaternion).invert())
      const angle = Math.atan2(local.x, local.z - WITHERS)
      alert = (1 - smooth(local.length(), 3.65, 6.72)) * (1 - smooth(Math.abs(angle), 1.87, 2.712))
      // Stop turning before the muzzle brushes through a visitor's
      // shoulder. Follow them fully again when they step back.
      const room = smooth(Math.hypot(local.x, local.z - WITHERS), .975, 2.04)
      target = clamp(angle, -1.13, 1.13) * alert * (.244 + .756 * room)
    }
    this.attention = damp(this.attention, alert, alert > this.attention ? 5.31 : 2.41, dt)
    this.yaw = damp(this.yaw, target, 4.53, dt)
    this.pose(this.s.time + this.phase, dt, this.attention, tipped, contact || !!near || this.body.state === 'loose')
  }

  private track(): void {
    const { neck, head } = this.model
    const throat = this.body.colliders[3]!, skull = this.body.colliders[4]!
    throat.setRotationWrtParent(neck.quaternion)
    throat.setTranslationWrtParent(centre.set(0,0,.339).applyQuaternion(neck.quaternion).add(neckAt))
    q.multiplyQuaternions(neck.quaternion, head.quaternion)
    skull.setRotationWrtParent(q)
    skull.setTranslationWrtParent(centre.set(0,-.014,.157).applyQuaternion(head.quaternion)
      .add(head.position).applyQuaternion(neck.quaternion).add(neckAt))
  }

  private pose(t: number, dt: number, alert: number, tipped: boolean, contact: boolean): void {
    const { root, neck, head, eyes, ears, tail, collar, clapper, jaw } = this.model
    this.recoil = damp(this.recoil, smooth(this.surprise, 0, .81), 19, dt)
    const surprise = this.recoil
    const lift = Math.max(alert, surprise, smooth(sin(.589 * t), .21, .83))
    const chew = .5 + .5 * sin(t * 7.8 + sin(t * .56))
    const want = .983 - lift * 1.408 - .029 * chew - .129 * surprise
    const last = this.pitch
    // A tumble carries the neck with the body. Posing it through the
    // ground after a fall would lever the animal back up again.
    if (!tipped) {
      this.pitch = dt ? damp(last, want, 8.67, dt) : want
      const sweep = .146 * sin(t * .96) * (1 - alert) + this.yaw
      neck.rotation.set(this.pitch, sweep * .47, 0, 'YXZ')
      head.rotation.set(.966 - .691 * clamp((.983 - this.pitch) / 1.408) - this.pitch - .043 * chew - .18 * surprise,
        sweep * .53, .033 * sin(3.67 * t) + .086 * sin(t * 1.39) * alert, 'YXZ')
      if (contact) this.track()
    }

    const raised = clamp((.983 - this.pitch) / 1.408)
    const call = smooth(this.mouth, 0, .31) * (1 - smooth(this.mouth, .88, 1.15))
    jaw.rotation.x = .037 * chew + .169 * call
    jaw.position.x = .014 * cos(t * 7.8) * (1 - call)
    eyes.scale.y = 1 - .948 * smooth(cos(t * 1.713 + .36 * sin(t)), .981, 1)
    ears.forEach((ear, i) => {
      const twitch = smooth(sin(2.32 * t + 2 * i), .71, 1)
      ear.rotation.z = (i ? 1 : -1) * (-.24 + .16 * raised + .24 * surprise + .198 * sin(t * 22) * twitch)
      ear.rotation.y = (i ? 1 : -1) * (.181 * sin(t + i) - .366 * alert)
    })
    const flies = smooth(sin(1.338 * t), -.32, .92)
    tail.rotation.z = .107 * sin(t * 3.9) + flies * .68 * sin(t * 6.7)
    tail.rotation.x = .016 + .264 * flies + .389 * surprise
    let volume = 0
    if (dt) {
      const steps = Math.ceil(dt * 90)
      for (let i = 0; i < steps; i++) volume = Math.max(volume, this.bell.step(dt / steps, (last - this.pitch) / steps))
    }
    collar.rotation.x = this.bell.angle - this.pitch
    clapper.rotation.z = this.bell.swing
    if (volume && root.position.distanceToSquared(this.s.eye) < 26 ** 2) {
      this.s.sound.play('cowbell', { at: root.position, k: volume })
    }
    root.userData.stir++
  }
}

export class Herd {
  private readonly cows: Cow[] = []
  private elapsed = 0
  private readonly dipping: THREE.Vector3[] = []
  graze(grass: Meadow, dt: number): THREE.Vector3[] {
    this.dipping.length = 0
    for (const cow of this.cows) cow.graze(grass, dt, this.dipping)
    return this.dipping
  }
  add(s: Site, at: Spot): void {
    this.cows.push(new Cow(s, at, this.cows.length))
  }
  step(h: number, at: THREE.Vector3 | null): void {
    // Changing even one collider relative to its parent rebuilds the
    // world's query structures. Batch distant changes on the same steps.
    // Inside encounter range, match every single physics sample.
    this.elapsed += h
    const contact = this.elapsed >= 1 / 22
    if (contact) this.elapsed -= 1 / 22
    for (const cow of this.cows) cow.step(h, at, contact)
  }
}
