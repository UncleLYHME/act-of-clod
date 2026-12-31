import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { collections } from '../city/calls.ts'
import { progress } from '../shifts.ts'
import { Pillar } from './pillar.ts'
import { GOLD, MAIL_SLOT, NAVY, PAPER, POST } from './van.ts'

/** The first collection is just beyond the nose, leaving room to
 * frame the driver from the handle to the rear wing. The first
 * shift ends at East Park. The other two take in the East Bank. */
const stops = [
  ['Post yard', 92.59, -94.76, -Math.PI / 2, 2.63],
  ['Quayside', 46.72, -153.39, 0, 3.25],
  ['Stunt strip', -86.39, -27.15, Math.PI / 2, 3.25],
  ['Fairground', -48.71, 113.39, Math.PI, 3.25],
  // Leave the full turn into the ice cream lay-by clear of the iron pillar.
  ['East park', 86.39, 21.68, -Math.PI / 2, 3.25],
  ...collections,
] as const

function packet() {
  return prototype('air-mail', b => {
    b.box(.496, .306, .026, 0, 0, 0, PAPER, LOOK.matte, .005)
    for (const e of [-1, 1]) {
      b.box(.277, .014, .009, .117 * e, .061, .017, 0x936443, LOOK.paint, 0, { rz: e * .541 })
        .box(.462, .015, .011, 0, e * .131, -.014, e < 0 ? POST : NAVY, LOOK.paint, 0)
      for (let j = -3; j <= 3; j++) b.box(.031, .013, .006, j * .067, e * .135, .016,
        j % 2 ? POST : NAVY, LOOK.paint, 0, { rz: .185 })
    }
    b.cyl(.043, .043, .016, 0, -.018, .02, POST, LOOK.gloss, 12, { rx: Math.PI / 2 })
      .box(.083, .079, .01, -.163, .061, -.014, GOLD, LOOK.paint, 0)
    for (const e of [-1, 0, 1]) b.box(.179, .011, .01, 0, -.031 + e * .037, -.014, NAVY, LOOK.matte, 0)
  })
}

const FLIGHT = .932, DELAY = .094, SPACING = .114, REACH = 7.35

/** A spring in the box pitches three letters into the roof slot.
 * Aim once on the horn stroke. Driving off spills the post and the
 * player can retry at the same box. No collections on a timer. */
export class AirMail {
  readonly van: Thing
  readonly boxes: Pillar[]
  private readonly s: Site
  private readonly letters = [packet(), packet(), packet()]
  private readonly destination = new THREE.Vector3()
  private readonly start = new THREE.Vector3()
  private readonly hatch = new THREE.Vector3()
  private readonly door = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()
  private readonly end = new THREE.Quaternion()
  private age = -1
  private index = 0
  private notice?: { text: string; until: number; box: Pillar }

  constructor(s: Site, van: Thing) {
    this.van = van
    this.s = s
    this.boxes = stops.map(([name, x, z, yaw, pull], i) => new Pillar(s, i + 1, name, x, z, yaw, pull))
    s.scene.add(...this.letters)
    this.reset()
  }

  get current(): Pillar | undefined { return this.boxes[this.index] }
  get firing(): boolean { return this.age >= 0 }
  get progress(): string { return progress(this.index, 5) }

  /** Walking: follow the van, including after it was towed. Driving:
   * point into the traffic lane beside the postbox, never at the ironwork. */
  destinationFor(vehicle: Thing | null): THREE.Vector3 {
    if (vehicle === this.van && this.current) return this.current.aim
    const { body } = this.van, q = body.rotation()
    return this.door.set(-1.68, .05, .72).applyQuaternion(this.rotation.set(q.x, q.y, q.z, q.w)).add(body.translation())
  }

  side(p: THREE.Vector3, yaw: number): number | undefined {
    for (const { at } of this.boxes) {
      const d = at.distanceTo(p)
      if (d > 2.63 || d < .05) continue
      const forward = (at.x - p.x) * Math.sin(yaw) - (at.z - p.z) * Math.cos(yaw)
      const ease = THREE.MathUtils.smoothstep
      return 1.21 * ease(forward / d, .32, .9) * (1 - ease(d, 1.34, 2.63))
    }
  }

  private parked(): boolean {
    const v = this.van.body.linvel(), q = this.van.body.rotation()
    return this.van.state === 'home' && !this.van.spec.burning?.() &&
      Math.hypot(v.x, v.y, v.z) < .96 && q.x * q.x + q.z * q.z < .035 && this.van.body.translation().y < 1.38
  }

  get atStop(): boolean {
    return !!this.current && this.current.at.distanceToSquared(this.van.body.translation()) <= REACH ** 2 && this.parked()
  }

  private roof(): THREE.Vector3 {
    const p = this.van.body.translation(), q = this.van.body.rotation()
    this.rotation.set(q.x, q.y, q.z, q.w)
    return this.hatch.set(...MAIL_SLOT).applyQuaternion(this.rotation).add(p)
  }

  horn(car: Thing): void {
    const box = this.current
    if (car !== this.van || this.firing || !box || !this.atStop) return
    this.start.copy(box.slot)
    this.destination.copy(this.roof())
    this.end.copy(this.rotation).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2))
    this.age = 0
    this.notice = undefined
    box.open(true)
  }

  hint(p: THREE.Vector3, car: Thing | null, active: boolean, shortcut = ''): string | undefined {
    if (!car) {
      if (this.boxes.some(b => b.at.distanceToSquared(p) < 2.83 ** 2)) return 'Air Mail · Smack the brass flap'
      return
    }
    if (car !== this.van) return
    if (this.firing) return 'Collecting · Hold the brake'
    const box = this.current
    const d = box ? box.at.distanceToSquared(car.body.translation()) : Infinity
    const note = this.notice
    if (note && this.s.time < note.until && (note.box === box || d > REACH ** 2)) return note.text
    if (!box || !active) return
    if (d <= REACH ** 2) return this.parked() ? shortcut + 'Sound the horn to collect' : 'Stop beside the postbox'
    if (d < 22 ** 2) return 'Slow down · Box ' + (this.index + 1)
  }

  private finish(box: Pillar, missed: boolean): void {
    const { events, sound } = this.s
    this.age = -1
    for (const letter of this.letters) letter.visible = false
    const until = this.s.time + 1.93
    if (missed) {
      this.s.particles.burst('paper', this.destination, { n: 10, size: .157, life: 2.56,
        speed: 1.55, color: [PAPER, GOLD, 0xe0e4db] })
      sound.play('paper', { at: this.destination })
      this.notice = { box, until, text: 'Missed · Stop and honk again' }
      return
    }
    box.collected()
    this.index++
    sound.play('stamp', { at: this.destination, k: .79 })
    const done = this.index % 5 === 0
    this.notice = { box, until, text: done ? 'Air Mail · Round complete' : 'Collected · ' + this.progress }
    if (this.index === 5 && !events.marked('airmail')) {
      events.mark('airmail')
      events.reward('First class service', 2500)
    } else if (done && this.index > 5) events.reward('Extra mail round', 2500)
  }

  step(h: number): void {
    for (const box of this.boxes) box.step(h)
    const box = this.current
    if (!this.firing || !box) return
    const prev = this.age
    this.age += h
    const missed = this.van.state !== 'home' || this.van.spec.burning?.() || this.roof().distanceToSquared(this.destination) > .58 ** 2
    if (missed && this.age >= DELAY + FLIGHT) return this.finish(box, true)
    for (const [i, letter] of this.letters.entries()) {
      const launch = DELAY + i * SPACING, u = (this.age - launch) / FLIGHT
      if (prev < launch && this.age >= launch) this.s.sound.play(i ? 'paper' : 'twang', { at: this.start, k: .6 })
      letter.visible = u >= 0 && u < 1
      if (!letter.visible) continue
      // Initial kick through the flap clears the brim. A little roll
      // as each envelope flutters over, then it feeds into the slit.
      const ease = THREE.MathUtils.smoothstep
      const rise = Math.max(0, (u - .082) / .918)
      const arc = 4 * rise * (1 - rise), tuck = ease(u, .86, 1)
      // Even when the driver has pulled in behind the postbox the
      // first few inches of travel must be straight out of the slot.
      const travel = rise * ease(u, .178, .485)
      const push = .436 * ease(u, 0, .113) * (1 - ease(u, .207, .65))
      letter.position.lerpVectors(this.start, this.destination, travel).addScaledVector(box.out, push)
      if (!missed) letter.position.addScaledVector(this.hatch, tuck).addScaledVector(this.destination, -tuck)
      letter.position.y += (1.27 + .087 * i) * arc
      letter.quaternion.copy(this.end)
      letter.rotateX((1 - rise) * Math.PI + .25 * arc * Math.sin(u * 16 + i))
      letter.rotateZ(arc * (i - 1) * .605)
      letter.scale.setScalar(1 - .4 * tuck)
    }
    if (this.age >= DELAY + SPACING * (this.letters.length - 1) + FLIGHT) this.finish(box, false)
  }

  reset(): void {
    this.age = -1
    this.index = 0
    this.notice = undefined
    for (const box of this.boxes) box.reset()
    for (const letter of this.letters) letter.visible = false
  }
}
