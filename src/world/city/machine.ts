import { Euler, Quaternion, Vector3 } from 'three'
import type { Effect } from '../../audio/sound.ts'
import type { Batch } from '../../gfx/batch.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Wear } from '../../rules/wear.ts'
import type { Site } from '../context.ts'
import type { Fixture } from '../fixtures.ts'
import { ranges } from './fittings.ts'

const v = new Vector3(), q = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ')
type Build = (b: Batch) => void
type Point = [number, number, number]
export interface Customer {
  wear: Wear
  say(text: string): void
  taste(item: Part, drink: boolean, finish: (consumed: boolean) => void): void
}

/** A small moving piece shares the parent’s motion. All positions in
 * the model use the shop floor as zero, including the push button. */
export class Part {
  private readonly owner: Machine
  private readonly id: number
  private readonly local = new Vector3()
  private readonly angle = new Quaternion()
  private on = false

  constructor(owner: Machine, key: string, build: Build, [x, y, z]: Point) {
    this.owner = owner
    const { s, thing } = owner
    this.local.set(x, y - owner.height, z)
    this.id = s.goods.of('control-' + key, build, this.position(new Vector3()).toArray(), thing.spec.ry ?? 0, true, ranges.get(thing))
    s.goods.show(this.id, false)
  }

  position(out: Vector3) {
    return out.copy(this.local).applyQuaternion(this.owner.turn).add(this.owner.at)
  }

  lift(p: Vector3, rotation: Quaternion) {
    this.owner.s.goods.place(this.id, p, rotation)
  }

  place() {
    if (!this.on) return
    this.lift(this.position(v), q.copy(this.owner.turn).multiply(this.angle))
  }

  pose(x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0) {
    this.local.set(x, y - this.owner.height, z)
    this.angle.setFromEuler(euler.set(pitch, yaw, roll))
    this.place()
    return this
  }

  show(on = true) {
    if (this.on !== on) {
      this.on = on
      this.owner.s.goods.show(this.id, on)
      this.place()
    }
    return this
  }
}

/** Fitting a control to a bolted object does not create a second
 * collider. Only a machine with a running animation takes a tick. */
export class Machine {
  readonly s: Site
  readonly thing: Thing
  readonly at: Vector3
  readonly turn: Quaternion
  readonly height: number
  readonly button: Fixture
  readonly parts: Part[] = []
  tip: string
  tool?: Part
  eyeLevel: number
  /** A result away from the button, such as the patch of water where the ducks gather. */
  watch?: Vector3
  /** A remote control requires its target as well as the switch itself. */
  available?: () => boolean
  private action: string | undefined
  get verb() { return !this.available || this.available() ? this.action : undefined }
  private readonly original: string
  private motion?: (seconds: number, h: number) => void
  private elapsed = 0
  private readonly powered: Part[] = []
  private readonly rest: (() => void)[] = []
  onPowerLoss?: () => void
  use: (customer: Customer) => void = () => {}

  constructor(s: Site, thing: Thing, tip: string, verb: string, [x, y, z]: Point) {
    this.thing = thing
    this.s = s
    this.tip = tip
    this.eyeLevel = y
    this.action = this.original = verb
    this.at = thing.home.p.clone()
    this.turn = thing.home.q.clone()
    this.height = this.at.y - .018
    const button = this.button = s.fixtures.add(thing, 'switch', x, y - this.height, z)
    button.machine = this
    const { skin, onReset } = thing.spec
    if (skin) thing.spec.skin = {
      show: on => {
        skin.show(on)
        if (!on) for (const part of this.parts) part.show(false)
      },
      place: (p, rotation) => {
        skin.place(p, rotation)
        this.at.copy(p)
        this.turn.copy(rotation)
        for (const part of this.parts) part.place()
      },
    }
    thing.spec.onReset = t => {
      onReset?.(t)
      this.stop(this.original)
      for (const part of this.parts) part.show(false)
      for (const restore of this.rest) restore()
    }
  }

  part(key: string, build: Build, x = 0, y = 0, z = 0) {
    const piece = new Part(this, key, build, [x, y, z])
    this.parts.push(piece)
    return piece
  }

  resetWith(restore: () => void) {
    this.rest.push(restore)
    restore()
  }

  /** Light, liquid and other effects that cannot hang in the air if
   * this fitting gets pulled away from its bolts. */
  power(...parts: Part[]) {
    this.powered.push(...parts)
  }

  play(effect: Effect, k = .66) {
    this.s.sound.play(effect, { at: this.at, k })
  }

  run(motion: (seconds: number, h: number) => void, interrupt?: string) {
    this.elapsed = 0
    this.action = interrupt
    this.motion = motion
    this.s.fixtures.running.add(this)
    motion(0, 0)
  }

  step(h: number) {
    if (this.thing.displaced) {
      for (const part of this.powered) part.show(false)
      this.onPowerLoss?.()
      this.stop()
      return
    }
    this.elapsed += h
    this.motion?.(this.elapsed, h)
  }

  /** A hand tool stops with the person using it. Fixed appliances
   * such as a coffee machine or a copier finish without supervision. */
  release() {
    if (this.tool) this.stop(this.original)
  }

  stop(next?: string) {
    this.s.fixtures.running.delete(this)
    this.motion = undefined
    this.tool?.show(false)
    this.tool = undefined
    this.action = next
  }
}
