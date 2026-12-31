import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { Reach } from '../actor/reach.ts'
import { clamp, wrap } from '../core/math.ts'
import type { Wear } from '../rules/wear.ts'
import type { Machine, Part } from '../world/city/machine.ts'
import type { FlingWorld } from './fling.ts'
import { reachable } from './sitting.ts'
import type { Wish } from './stride.ts'

const v = new Vector3(), p = new Vector3(), up = new Vector3(0, 1, 0)
const q = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ')
const still = { x: 0, z: 0, jump: false, run: 0, pose: null }
const ease = MathUtils.smoothstep

interface Mouthful {
  item: Part
  drink: boolean
  finish: (consumed: boolean) => void
  consumed: boolean
}

/** Walk the last step to a counter. Only the instant of actual hand
 * contact operates it. Appliances keep working after the player leaves. */
export class Operate {
  private readonly w: FlingWorld
  private readonly machine: Machine
  private readonly wear: () => Wear
  readonly hand = new Reach()
  private time = 0
  private approach = 0
  private pressed = false
  private food?: Mouthful
  done = false
  private yaw = 0

  constructor(w: FlingWorld, machine: Machine, wear: () => Wear) {
    this.w = w
    this.machine = machine
    this.wear = wear
    this.hand.side = 'L'
    this.hand.brace = true
    this.hand.frame.copy(machine.turn)
    this.hand.at.copy(machine.button.at)
  }

  stop() {
    if (this.done) return
    if (this.pressed) this.machine.release()
    if (this.food) {
      this.food.item.place()
      this.food.finish(this.food.consumed)
      this.food = undefined
    }
    this.done = true
  }

  private taste(time: number, food: Mouthful) {
    const { w, hand, yaw } = this
    const { item, drink } = food
    const lift = ease(time, .04, .54) * (1 - ease(time, .89, 1.31))
    const tilt = ease(time, .44, .69) * (1 - ease(time, .82, 1.11))
    const height = drink ? .458 : .476
    p.set(.064, height, .295).applyAxisAngle(up, yaw).add(w.walker.pos)
    item.position(v).lerp(p, lift)
    v.z += Math.cos(yaw) * .13 * Math.sin(lift * Math.PI)
    v.x += Math.sin(yaw) * .13 * Math.sin(lift * Math.PI)
    q.setFromEuler(euler.set(drink ? -.81 * tilt : 0, yaw, -.157 * tilt))
    item.lift(v, q)
    hand.at.set(.078, drink ? .059 : -.054, -.024).applyQuaternion(q).add(v)
    hand.frame.copy(q)
    hand.weight = 1 - ease(time, drink ? 1.29 : .87, drink ? 1.56 : 1.17)
    hand.lean = .15 * (1 - lift)
    hand.curl = hand.align = 1
    if (time >= .68 && !food.consumed) {
      food.consumed = true
      if (!drink) item.show(false)
      this.machine.play(drink ? 'trickle' : 'bite')
    }
    if (hand.weight <= 0) this.stop()
  }

  step(h: number): Wish {
    const { w, machine, hand } = this
    const me = w.walker, button = machine.button, { at, thing } = button
    const d = v.subVectors(at, me.pos).setY(0).length()
    p.copy(me.pos).y += .25
    if (!me.grounded || thing.displaced || d > 2 || !this.pressed && (!machine.verb || !reachable(w, p, at, button))) {
      this.stop()
      return still
    }
    if (!this.time) {
      this.approach += h
      if (this.approach > 1.6) {
        this.stop()
        w.say('Out of reach')
        return still
      }
      this.yaw = Math.atan2(at.x - me.pos.x, at.z - me.pos.z)
      if (d > .615 || Math.abs(wrap(this.yaw - me.yaw)) > .18) {
        v.subVectors(at, me.pos).setY(0).normalize().multiplyScalar(clamp((d - .48) * 2.24, 0, .74))
        return { ...still, x: v.x, z: v.z, facing: this.yaw }
      }
    }
    const time = this.time += h
    hand.weight = ease(time, 0, .247) * (1 - ease(time, .344, .585))
    hand.lean = .125 + .34 * clamp(me.pos.y + .33 - at.y)
    hand.align = hand.curl = ease(time, .13, .245)
    if (!this.pressed && time >= .253) {
      if (d > .76) this.stop()
      else {
        this.pressed = true
        machine.use({
          wear: this.wear(), say: text => w.say(text),
          taste: (item, drink, finish) => { this.food = { item, drink, finish, consumed: false } },
        })
      }
    }
    if (this.food) this.taste(time - .253, this.food)
    else if (this.pressed && machine.tool) {
      machine.tool.position(hand.at)
      hand.lean = .3
      hand.weight = 1
    } else if (time >= .59) this.stop()
    return { ...still, facing: this.yaw }
  }
}
