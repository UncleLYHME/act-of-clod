import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { notice, sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import { where } from '../bangs.ts'
import type { Tank } from '../cars/tank.ts'
import type { Site } from '../context.ts'
import { nozzle } from './hose.ts'
import { Rupture } from './rupture.ts'
import type { FuelTrail } from './trail.ts'

const RED = 0xcb3629, IVORY = 0xffefcb, INK = 0x262936, BRASS = 0xf9bb35
const side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0)
const tilt = new THREE.Quaternion().setFromAxisAngle(side, .53)

/** One physical dispenser, one sale and one spring-loaded reel. */
export class Pump {
  readonly thing: Thing
  readonly number: number
  readonly side: number
  readonly rack: THREE.Vector3
  readonly frame: THREE.Quaternion
  readonly outlet: THREE.Vector3
  readonly nozzle = nozzle()
  readonly leak: Rupture
  readonly trail: FuelTrail
  private readonly meter = notice(['0.0 L'], .734, .304, { bg: '#213836', ink: '#eeffce', font: 'form', res: 174, backlit: true })
  private readonly from = new THREE.Vector3()
  private readonly turn = new THREE.Quaternion()
  private reel = 0
  private duration = 0
  reading = '0.0 L'
  private last = 0
  held = false
  sold = 0
  dirty = true

  constructor(s: Site, n: number, x: number, z: number, inward: number, trail: FuelTrail) {
    this.trail = trail
    const { floor } = trail.centre
    this.side = inward
    this.number = n
    this.rack = new THREE.Vector3(x + inward * .625, floor + 1.12, z - .115)
    this.frame = new THREE.Quaternion().setFromAxisAngle(up, inward * Math.PI / 2).multiply(tilt)
    this.outlet = new THREE.Vector3(x + inward * .52, floor + 1.51, z + .235)
    const body = prototype('petrol ' + inward, b => {
      b.box(1.12, .162, .924, 0, -.87, 0, 0x98919a, LOOK.metal, .045)
        .box(.94, .133, .79, 0, -.744, 0, INK, LOOK.rubber, .044)
        .box(.86, 1.68, .68, 0, .077, 0, RED, LOOK.enamel, .119)
        .box(.918, .787, .742, 0, .384, 0, IVORY, LOOK.gloss, .094)
        .box(.924, .055, .746, 0, .072, 0, BRASS, LOOK.paint, .023)
        .box(.825, .101, .647, 0, .819, 0, RED, LOOK.enamel, .046)
        .cyl(.152, .166, .14, 0, .914, 0, INK, LOOK.metal, 14)
        .cyl(.294, .294, .18, 0, 1.18, 0, BRASS, LOOK.gloss, 22, { rx: Math.PI / 2 })
        .cyl(.247, .247, .193, 0, 1.18, 0, IVORY, LOOK.glow, 22, { rx: Math.PI / 2 })
      for (const face of [-1, 1]) {
        b.box(.817, .388, .045, 0, .49, face * .372, INK, LOOK.metal, .021)
        for (let i = -1; i <= 1; i++) b.box(.269, .024, .032, 0, -.525 + .062 * i, face * .34, 0x8e2a24, LOOK.matte, .01)
        for (const x of [-.284, .284]) b.cyl(.048, .048, .04, x, .214, face * .368, x > 0 ? 0x4fb885 : RED, LOOK.lamp, 10, { rx: Math.PI / 2 })
      }
      b.box(.123, .62, .193, inward * .437, .255, -.115, INK, LOOK.rubber, .034)
        .box(.172, .053, .189, inward * .508, -.013, -.115, 0x93939a, LOOK.metal, .019)
        .cyl(.062, .062, .105, inward * .474, .55, .235, INK, LOOK.metal, 10, { rz: Math.PI / 2 })
    })
    for (const face of [-1, 1]) {
      const digit = sign([String(n)], .31, .348, { bg: '#ffefcb', ink: '#a02e24', res: 196, backlit: true })
      const grade = sign(['UNLEADED'], .427, .113, { bg: '#ffefcb', ink: '#263348', res: 245 })
      const readout = this.meter.face()
      digit.position.set(0, 1.18, face * .098)
      grade.position.set(0, .215, face * .375)
      readout.position.set(0, .49, face * .396)
      if (face < 0) readout.rotation.y = digit.rotation.y = grade.rotation.y = Math.PI
      body.add(digit, readout, grade)
    }
    this.thing = s.add({
      name: 'Petrol pump', cover: 'hazard', value: 850, nature: 'bolted', at: [x, floor + .96, z], mass: 50,
      grip: 60, touchy: 7, shapes: [{ kind: 'box', half: [.45, .9, .35] }], object: body,
      debris: { bit: 'puff', color: [0xe8792a, 0x4a4450], n: 14 },
      onReset: () => this.reset(),
      onKnock: t => {
        this.hide()
        s.sound.play('fizz', { at: where(t) })
        s.later(.45 + s.rng() * .4, () => { s.events.explode(where(t), .85); t.remove() })
      },
    })
    this.leak = new Rupture(s, this.outlet, inward, this.nozzle)
    s.scene.add(this.nozzle)
    this.reset()
  }

  get intact(): boolean { return this.thing.state === 'home' && !this.thing.knocked }
  get ready(): boolean { return this.intact && !this.leak.active && !this.held && !this.reel }

  private hide(): void {
    this.leak.stop()
    this.nozzle.visible = this.held = false
    this.reel = 0
    this.dirty = true
  }

  private reset(): void {
    this.leak.stop()
    this.sold = 0
    this.hang()
  }

  /** Latch the handle without clearing the last sale. */
  hang(): void {
    this.held = false
    this.reel = 0
    this.nozzle.visible = this.dirty = true
    this.nozzle.position.copy(this.rack)
    this.nozzle.quaternion.copy(this.frame)
  }

  take(): void {
    this.sold = 0
    this.held = true
  }

  deliver(tank: Tank, h: number): void {
    if (this.held && this.intact) this.sold += tank.fill(9 * h)
  }

  dispense(h: number): void {
    if (this.held && this.intact) this.sold += 1.8 * h
  }

  tear(): void {
    if (!this.held || !this.intact) return
    this.held = false
    this.leak.snap()
  }

  /** Emergency reel for losing one's footing or ending a walk. */
  release(): void {
    if (!this.held) return
    this.held = false
    this.from.copy(this.nozzle.position)
    this.turn.copy(this.nozzle.quaternion)
    this.reel = this.duration = .2 + this.from.distanceTo(this.rack) * .125
  }

  step(h: number): void {
    if (!this.intact) {
      if (this.nozzle.visible) this.hide()
      return
    }
    if (this.leak.active) {
      this.dirty = true
      this.sold += h * 3.6
      this.leak.step(h, this.trail)
      return
    }
    if (!this.reel) return
    this.reel = Math.max(0, this.reel - h)
    const t = THREE.MathUtils.smoothstep(1 - this.reel / this.duration, 0, 1)
    this.nozzle.position.lerpVectors(this.from, this.rack, t).y += .21 * Math.sin(Math.PI * t)
    this.nozzle.quaternion.slerpQuaternions(this.turn, this.frame, t)
    this.dirty = true
  }

  draw(dt: number): void {
    if (this.leak.active) this.leak.draw()
    this.last -= dt
    const measure = Math.round(this.sold * 10)
    if ((this.held || this.leak.active) && this.last > 0 && measure) return
    const reading = (measure / 10).toFixed(1) + ' L'
    if (this.reading === reading) return
    this.meter.write([reading])
    this.reading = reading
    this.last = .1
  }
}
