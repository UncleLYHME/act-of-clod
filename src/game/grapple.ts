import { Vector3, type PerspectiveCamera } from 'three'
import { Reach } from '../actor/reach.ts'
import type { Controls } from '../core/input.ts'
import type { Thing } from '../physics/thing.ts'
import { clamp } from '../core/math.ts'
import type { Fling } from './fling.ts'
import { clearSpan, ledge, Pin, REACH, sight } from './hook-point.ts'
import type { Wish } from './stride.ts'
import { LINES, mismatch, Tether } from './tether.ts'
import { Winch } from './winch.ts'

interface Shot {
  end: Pin
  link: boolean
  time: number
  travel: number
}

export interface HookCue {
  mode: 'aim' | 'cast' | 'link' | 'pull' | 'swing' | 'vault'
  count: number
  label: string
  ready: boolean
}

const dir = new Vector3(), up = new Vector3(0, 1, 0), forward = new Vector3(0, 0, 1)

/** The personal line goes away with the tool. Completed pairs belong
 * to the town until cut, broken, or the end of this walk. */
export class Grapple {
  private readonly fling: Fling
  readonly lines: Tether[] = []
  readonly hand = new Reach()
  readonly aim = new Vector3()
  active = false
  target?: Pin
  first?: Pin
  shot?: Shot
  winch?: Winch
  private takeoff?: Vector3
  private label = ''
  private linkError?: string
  private feedback = ''
  private left = 0

  constructor(fling: Fling) {
    this.fling = fling
  }

  get cue(): HookCue | undefined {
    if (!this.active) return
    const line = this.winch
    const mode = line ? (line.bend ? 'vault' : line.swinging ? 'swing' : 'pull') :
      this.shot ? 'cast' : this.first ? 'link' : 'aim'
    const ready = !this.shot && !this.winch && !!this.target && !this.linkError
    return { mode, count: this.lines.length, ready, label: this.left > 0 ? this.feedback : this.label }
  }

  private note(text: string, time = .75): void {
    this.feedback = text
    this.left = time
  }

  /** Only offer what was in the sights on the last displayed frame.
   * The second shot needs a clear path from both the hand and pin one. */
  sight(camera: PerspectiveCamera): void {
    if (!this.active) return
    const { walker: me, physics } = this.fling.w
    const pin = this.winch?.pin ?? this.shot?.end
    this.linkError = undefined
    this.target = undefined
    if (pin) {
      pin.follow()
      this.aim.copy(pin.at)
      this.label = ''
      return
    }
    camera.getWorldDirection(this.aim).multiplyScalar(REACH).add(camera.position)
    const hit = sight(physics, camera)
    if (!hit || hit.at.distanceTo(me.pos) > REACH) {
      this.label = 'Out of reach'
      return
    }
    this.aim.copy(hit.at)
    if (!clearSpan(physics, me.pos, hit, 'aim')) {
      this.label = 'Line blocked'
      return
    }
    this.target = hit
    if (this.first) this.linkError = mismatch(physics, this.first, hit)
    const distance = Math.round(hit.at.distanceTo(this.first?.at ?? me.pos)) + ' m'
    const what = hit.thing.brittle ? 'Glass' : this.first ? 'Link' : ledge(physics, hit) ? 'Ledge' : ''
    this.label = this.linkError ?? (what ? what + ' · ' + distance : distance)
  }

  private drop(): void {
    this.winch = this.first = this.shot = undefined
    this.left = 0
  }

  stow(): void {
    this.drop()
    this.takeoff = undefined
    this.active = false
    this.target = undefined
    this.hand.weight = 0
  }

  finish(): void {
    this.stow()
    this.lines.length = 0
  }

  /** The flatbed carries just one car back to the workshop. */
  unhook(car: Thing): void {
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const line = this.lines[i]!
      if (line.a.thing === car || line.b.thing === car) this.lines.splice(i, 1)
    }
  }

  /** Return true if jump was spent getting off the line. */
  control(c: Controls): boolean {
    const { sound, walker: me, rig } = this.fling.w
    if (c.hook) {
      if (this.active) this.stow()
      else {
        this.active = true
        this.aim.set(Math.sin(rig.yaw), 0, -Math.cos(rig.yaw)).multiplyScalar(REACH).add(me.pos)
      }
      sound.play('latch', { k: .44 })
      return false
    }
    if (c.kick && this.lines.length) {
      this.lines.pop()
      sound.play('snap', { k: .5 })
      this.note('Line cut')
      return false
    }
    if (this.winch && c.flop) {
      // Keep both feet on the deck until the walking step has recorded
      // the boat or roundabout that will supply the launch momentum.
      this.takeoff = this.winch.pin.out
      this.drop()
      sound.play('hop', { at: me.pos })
      return true
    }
    if (c.smack && (this.shot || this.winch || this.first)) {
      this.drop()
      sound.play('snap', { k: .42 })
    } else if (c.use && this.winch) {
      if (this.winch.bend) return false
      this.winch.toggle(me.pos)
      sound.play('tick', { k: .55 })
    } else if (!this.shot && (c.smack || c.use)) {
      const end = this.target
      if (!end || this.linkError) {
        sound.play('denied', { k: .55 })
        return false
      }
      this.left = 0
      this.shot = { end, link: !!c.use, time: 0, travel: clamp(end.at.distanceTo(me.pos) / 94, .073, .42) }
      sound.play('swish', { at: me.pos, k: .88 })
    }
    return false
  }

  private readonly yank = (pin: Pin, speed: number): void => {
    const f = this.fling, t = pin.thing
    f.blame.on(t, true)
    if (t.knocked || speed < 2.5) return
    f.first(t, speed)
    if (t.knocked) f.write(f.claim.knockOn(t, speed, t.name), pin.at.clone(), speed)
  }

  private catch(shot: Shot): void {
    const { end, link } = shot, { thing: t, at } = end, f = this.fling
    const { walker, physics, particles, sound, rig } = f.w
    this.shot = undefined
    if (t.brittle) {
      f.blame.on(t, true)
      f.shatter(t, dir.copy(at).sub(walker.pos).setLength(7))
      f.write(f.claim.knockOn(t, 7, t.name), at.clone(), 7)
      this.note('Glass gave way')
      return
    }
    if (link && this.first) {
      const error = mismatch(physics, this.first, end)
      if (error) {
        this.note(error)
        sound.play('denied')
        return
      }
      if (this.lines.length === LINES) this.lines.shift()
      this.lines.push(new Tether(this.first, end))
      this.first = undefined
      this.note('Linked · ' + this.lines.length + '/' + LINES)
      sound.play('twang', { at, k: .53 })
    } else if (link) {
      this.first = end
      this.note('Pick a second point', 1.2)
    } else this.winch = new Winch(physics, end)
    sound.play('clink', { at, k: .85 })
    rig.kick(.19)
    particles.burst('star', at, { n: 6, speed: 2.8, size: .07, life: .32, color: [0xf2c23a, 0xfff5c0] })
  }

  private snap(): void {
    this.drop()
    this.note('Line snapped')
    this.fling.w.sound.play('snap')
  }

  /** Before the walking controller, also while driving or knocked down. */
  step(h: number): void {
    const { physics, walker, sound } = this.fling.w
    this.left -= h
    for (let i = this.lines.length - 1; i >= 0; --i) {
      const line = this.lines[i]!
      if (!line.step(h, physics, this.yank)) {
        this.lines.splice(i, 1)
        sound.play('snap', { at: line.a.at, k: .66 })
        if (this.active) this.note('Line snapped')
      }
    }
    if (!this.active) return
    const { first, shot } = this
    if (first && (!first.follow() || first.at.distanceTo(walker.pos) > REACH + 2 || !clearSpan(physics, walker.pos, first))) return this.snap()
    if (shot) {
      if (!shot.end.follow() || !clearSpan(physics, walker.pos, shot.end) || shot.end.at.distanceTo(walker.pos) > REACH + 2) return this.snap()
      if ((shot.time += h) >= shot.travel) this.catch(shot)
    }
  }

  haul(h: number, wish: Wish): boolean {
    const { physics, walker, sound } = this.fling.w
    if (this.takeoff) {
      // Kick away from a wall at rest, keep the run-up in mid-swing.
      if (walker.vel.lengthSq() < 12) walker.vel.addScaledVector(this.takeoff, 4)
      walker.vel.y = Math.max(walker.vel.y, 5.7)
      this.takeoff = undefined
      return true
    }
    if (!this.winch) return false
    const result = this.winch.step(h, physics, walker, wish, this.yank)
    if (result === 'pull') return true
    if (result === 'snap') this.snap()
    else {
      this.drop()
      sound.play('latch', { k: .6 })
    }
    return false
  }

  /** The free wrist tracks the tip, even when looking away on a swing. */
  pose(h: number): void {
    const { walker: { yaw, pos }, doll } = this.fling.w, hand = this.hand
    hand.side = doll.carryingLeft ? 'R' : 'L'
    hand.weight = Math.min(1, hand.weight + h * 8)
    hand.curl = hand.align = hand.weight
    const side = hand.side === 'L' ? 1 : -1
    hand.at.set(.264 * side, .37, .05).applyAxisAngle(up, yaw).add(pos)
    dir.copy(this.winch?.pin.at ?? this.shot?.end.at ?? this.aim).sub(hand.at).normalize()
    hand.at.addScaledVector(dir, this.winch ? .66 : .53)
    hand.frame.setFromUnitVectors(forward, dir)
  }
}
