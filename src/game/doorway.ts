import * as THREE from 'three'
import { Handover, Reach } from '../actor/reach.ts'
import { clamp, damp, wrap } from '../core/math.ts'
import type { Thing } from '../physics/thing.ts'
import { handle } from '../world/handles.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'
import type { Wish } from './walker.ts'

const here = new THREE.Vector3(), delta = new THREE.Vector3(), turn = new THREE.Quaternion()
const ease = THREE.MathUtils.smoothstep
/** First part of the handoff, before the right wrist can leave the case. */
const HANDOFF = .137
/** Releasing movement and pressing the handle can be a few frames apart. */
const LAST_STEP = .17
/** The feet are free to cross before the pushing arm is back at rest. */
const PUSH = .23
const dropArm = (t: number) => 1 - ease(t, .076, .3)
interface Touch {
  door: Thing
  face: number
  half: number
  manual: boolean
  pulling: boolean
  ran: boolean
  draw: boolean
  entering?: boolean
  closeBy?: number
  phase: 'reach' | 'press' | 'push' | 'through' | 'catch' | 'release'
  time: number
  held: number
  look?: number
  pivot?: number
  /** Where to resume the walk across the threshold after the half step over to the lock. */
  line: number
}

function local(door: Thing, p: THREE.Vector3): THREE.Vector3 {
  return here.copy(p).sub(door.home.p).applyQuaternion(turn.copy(door.home.q).invert())
}

function toward(door: Thing, move: Wish, face: number): number {
  return -face * delta.set(move.x, 0, move.z).applyQuaternion(turn.copy(door.home.q).invert()).z
}

/** Compare the actual handles in a two-sided hall or beside a parked
 * car. Looking straight at one can outweigh a shorter reach behind us. */
export function handleCost(from: THREE.Vector3, bar: THREE.Vector3, heading: number, distance = from.distanceTo(bar)): number {
  const along = (bar.x - from.x) * Math.sin(heading) - (bar.z - from.z) * Math.cos(heading)
  return distance + .8 * (1 - along / Math.max(.1, distance))
}

/** The player still drives the capsule. Only the last short step to the
 * brass and the push are guided. A jump or change of mind breaks contact. */
export class Doorway {
  private readonly world: FlingWorld
  private touch?: Touch
  private readonly grip = new Reach()
  private nearby?: Thing
  private pending?: { door: Thing; left: number; x: number; z: number }
  private cooldown = 0
  private linger = 0
  private lead = 0
  tuck = 0
  readonly pass = new Handover()

  /** Keep the broad side along the belt during the handoff. */
  get caseTurn(): number | undefined {
    return this.tuck > .01 || this.pass.moving ? this.pass.turn : undefined
  }

  constructor(w: FlingWorld) {
    this.world = w
  }

  get drawingShut(): boolean { return !!this.touch?.draw }
  get atLatch(): boolean { return this.touch?.phase === 'reach' || this.touch?.phase === 'press' }

  get busy(): boolean {
    return !!this.touch && (this.touch.phase !== 'through' || !this.nearby && this.touch.time < .6)
  }

  get action(): 'Open' | 'Close' | null {
    if (!this.nearby || this.touch && this.touch.phase !== 'through') return null
    return this.nearby.stirred ? 'Close' : 'Open'
  }

  /** Watch the original contact point, without chasing the rotating leaf. */
  get focus(): THREE.Vector3 | undefined {
    const s = this.touch
    if (s?.draw) return this.grip.at
    if (s?.manual && (s.phase === 'catch' || s.phase === 'release' && this.grip.weight > 0)) return this.lock
    return this.atLatch || s?.phase === 'push' ? this.lock : undefined
  }

  get workingHand(): 'L' | 'R' | undefined {
    return this.touch?.manual && this.touch.phase !== 'through' ? this.grip.side : undefined
  }
  /** Turn towards an explicit action. Walking straight through and
   * catching the handle in passing never turns the view. */
  get heading(): number | undefined {
    const s = this.touch
    if (!s?.manual || s.phase === 'through') return
    const swing = this.world.town.doors.swing(s.door)
    if (s.draw || !swing?.closing || s.look === undefined) return s.look
    // Follow the returning panel to the jamb, not the bare stretch of
    // wall behind the open handle.
    const from = this.world.walker.pos, to = s.door.home.p
    const aim = Math.atan2(to.x - from.x, from.z - to.z)
    return s.look + wrap(aim - s.look) * ease(1 - swing.progress, .066, .67)
  }
  private readonly lock = new THREE.Vector3()

  get reach(): Reach | undefined {
    return this.grip.weight > 0 ? this.grip : undefined
  }

  /** Keep the current grip until the hand is free to take another. */
  offer(heading: number): number {
    const { walker, town, physics } = this.world
    this.nearby = undefined
    if (this.touch && this.touch.phase !== 'through') return 0
    if (!walker.grounded || this.cooldown > 0) return Infinity
    // A facing room can come into range during the last step. Finish
    // the Close request on the original handle while it remains clear.
    const closing = this.touch?.closeBy !== undefined ? this.touch.door : undefined
    let best = Infinity
    for (const { thing: t } of town.doors.handles.doors) {
      if (closing && t !== closing) continue
      if (t.state !== 'home' || t.home.p.distanceToSquared(walker.pos) > (t.stirred ? 11 : 3.65)) continue
      const swing = town.doors.swing(t)
      const same = swing && this.touch?.door === t
      const crossing = swing && Math.abs(local(t, walker.pos).z) < 1.22 && Math.abs(here.x) <= swing.width + .07
      const atJamb = same && crossing && Math.abs(here.z) < .9
      // A folded door spends its last fraction of a second settling
      // against the wall. Let the player ask for Close on the last step.
      const settling = atJamb && swing.fold && !swing.stalled && swing.progress >= .71
      if (swing && (swing.closing || swing.progress < 1 && !settling)) continue
      const face = here.copy(walker.pos).sub(t.body.translation() as THREE.Vector3)
        .applyQuaternion(turn.copy(t.body.rotation() as THREE.Quaternion).invert()).z >= 0 ? 1 : -1
      const bar = handle(t, face, 0, delta)
      const d = bar.distanceTo(walker.pos)
      // Allow the short step from the hinge side of a wide shop door.
      const panel = t.spec.shapes[0]
      const wide = !swing && panel?.kind === 'box' && panel.half[0] > .85
      if (d > (crossing && !swing.fold ? 3.1 : same ? 2.4 : wide ? 1.62 : 1.46)) continue
      let cost = handleCost(walker.pos, bar, heading, d)
      if (same) {
        // In the first half of a hall the door we just used is still
        // the closest, even facing the next room.
        const jamb = atJamb ? walker.pos.distanceTo(t.home.p) : handleCost(walker.pos, t.home.p, heading)
        cost = Math.min(cost, jamb) - .12
      }
      if (cost < best && clear(physics, walker.pos, bar) === 1) {
        this.nearby = t
        best = cost
      }
    }
    return this.busy || closing ? 0 : best
  }

  /** A stationary visitor may also open a door without going through it,
   * or turn round to take the handle of one that's already open. */
  use(pressed: boolean, move: Wish): void {
    const t = this.nearby, s = this.touch
    // Keep walking along the hall until the player actually lets go.
    // Do not turn the camera or transfer the press to the next room.
    if (pressed || this.pending) {
      const queued = this.pending
      this.pending = undefined
      if (t && !t.stirred && !move.jump && move.run <= .38) {
        const stride = Math.hypot(move.x, move.z)
        const same = queued?.door === t
        if (stride <= .22) pressed ||= same
        else if (Math.abs(toward(t, move, 1)) <= .35 * stride) {
          if (pressed) this.pending = { door: t, left: LAST_STEP, x: move.x, z: move.z }
          else if (same && move.x * queued.x + move.z * queued.z > 0) this.pending = queued
          return
        }
      }
    }
    if (!pressed && s?.closeBy === undefined) return
    // Close and releasing Forward need not land in the same frame.
    // Keep the request on this crossing only, while the final step ends.
    if (s?.phase === 'through' && t === s.door && t.stirred && !move.jump) {
      const still = Math.hypot(move.x, move.z) <= .22
      if (still || move.run <= .38 && toward(t, move, s.face) > .2) {
        if (pressed) s.closeBy = s.time + LAST_STEP
        pressed = s.closeBy !== undefined && s.time <= s.closeBy
        if (pressed && (!still || this.world.town.doors.swing(t)?.progress !== 1)) return
      }
    }
    if (s) s.closeBy = undefined
    if (!pressed || !t || t.stirred && !this.world.town.doors.canPull(t)) return
    this.stop()
    this.begin(t, true)
  }

  /** The capsule can coast into reach after a stop or sideways turn.
   * Ignore that contact so the next deliberate step can use the latch. */
  approach(door: Thing, move: Wish): boolean {
    const z = local(door, this.world.walker.pos).z
    if (toward(door, move, Math.sign(z)) <= Math.max(.06, .35 * Math.hypot(move.x, move.z))) return false
    this.begin(door, false, move.run > .38)
    return true
  }

  private begin(door: Thing, manual: boolean, ran = false): void {
    const { walker, town } = this.world, shape = door.spec.shapes[0]
    if (this.touch && this.touch.phase !== 'through' || this.cooldown > 0 || shape?.kind !== 'box' ||
      door.state !== 'home' || !walker.grounded || door.stirred && !manual) return
    const half = shape.half[0], at = local(door, walker.pos)
    const swing = town.doors.swing(door)
    const draw = !!swing && !swing.fold && at.z * swing.side > .015
    const face = swing ? delta.copy(walker.pos).sub(door.body.translation() as THREE.Vector3)
      .applyQuaternion(turn.copy(door.body.rotation() as THREE.Quaternion).invert()).z >= 0 ? 1 : -1 : at.z >= 0 ? 1 : -1
    // A short return wall limits the swing. Keep the leading shoulder
    // and case clear even when arriving diagonally beside the hinge.
    const line = clamp(at.x, -half + (door.spec.doorstop ? .55 : face < 0 ? .535 : .43), half - .43)
    const pulling = swing?.pull ?? town.doors.pullToOpen(door, face, manual)
    const time = !manual && face > 0 && door === this.nearby ? this.lead : 0
    this.touch = { door, face, half, manual, pulling, ran, draw, phase: swing ? 'catch' : 'reach', time, held: 0, line }
    if (manual && !swing) {
      const aim = delta.set(0, 0, -face).applyQuaternion(door.home.q)
      const yaw = Math.atan2(aim.x, -aim.z)
      if (Math.abs(wrap(yaw - this.world.rig.yaw)) > .57) this.touch.look = yaw
    }
    handle(door, face, 0, this.lock)
    this.grip.lever = face
    this.grip.side = (face > 0) !== !!(swing && !swing.fold && !draw) ? 'R' : 'L'
  }

  stop(): void {
    if (this.touch?.draw) this.world.town.doors.letGo(this.touch.door)
    this.pending = undefined
    const hardware = this.world.town.doors.handles
    hardware.active = this.touch = this.nearby = undefined
    this.lead = 0
    hardware.press = this.grip.weight = this.grip.curl = 0
  }

  step(h: number, move: Wish): Wish {
    this.cooldown -= h
    if (this.pending && (this.pending.left -= h) <= 0) this.pending = undefined
    const { town, walker, sound } = this.world, s = this.touch
    const near = !s && this.nearby && !this.nearby.stirred ? this.nearby : undefined
    const jamb = near ? local(near, walker.pos).z : Infinity
    this.tuck = damp(this.tuck, s ? 1 : .86 * (1 - ease(Math.abs(jamb), .53, .94)), s ? 16 : 9, h)
    // Free the right hand on the last stride. Project the player's input
    // across the opening so jogging past a shop leaves both arms alone.
    const panel = near?.spec.shapes[0]
    const approach = panel?.kind === 'box' && jamb > 0 && walker.grounded && !walker.recovering &&
      this.world.doll.carrying && !move.jump && move.run <= .3 &&
      delta.set(move.x, 0, move.z).applyQuaternion(turn).z < -.6 &&
      Math.abs(here.x - delta.x * jamb / delta.z) < panel.half[0] - .1
    this.lead = approach ? Math.min(HANDOFF, this.lead + h) : 0
    // If a walk will finish with the opposite hand on the handle, start
    // passing the case as soon as the opening hand is free.
    const sameSide = s?.phase === 'through' && (s.line > .07 && !s.door.spec.doorstop && town.doors.swing(s.door)?.fold ||
      s.manual && !s.entering && s.pulling && !s.door.spec.inward)
    const right = s?.phase === 'through'
      ? sameSide ? s.face > 0 : s.face < 0
      : this.grip.side === 'R' && (s?.phase !== 'release' || this.grip.weight > .42)
    const passing = !!s && this.world.doll.carrying && (s.phase !== 'reach' || s.time > 0)
    // A pause just through the doorway is often followed by Close.
    // Avoid passing the case straight back twice during that half step.
    this.linger = passing && right ? .28 : this.linger - h
    const keep = approach || !s && this.linger > 0 && this.pass.left
    if (!walker.recovering) this.pass.step(h, passing || keep, (passing && !!right) || keep)
    if (!s) return move
    const doors = town.doors, hardware = doors.handles, grip = this.grip
    const { door, face, half, phase, pulling } = s
    const at = local(door, walker.pos)
    const z = face * at.z, x = at.x, to = toward(door, move, face)
    const swing = doors.swing(door)
    // A stationary Open still completes. A sidestep before the latch
    // clears gives control straight back, including on a walk-up.
    const stride = Math.hypot(move.x, move.z)
    const away = to < -.15 || stride > .22 && to <= .35 * stride
    if (door.state !== 'home' || move.jump || !walker.grounded ||
      ((phase === 'reach' || phase === 'press') && (away || !s.ran && move.run > .38 || swing))) {
      this.stop()
      return move
    }
    grip.follow = phase === 'push' || phase === 'release'
    grip.trail = !s.manual && (phase === 'catch' || phase === 'release') ? .74 : 0
    // In a narrow corner the case has to come round again to reach a
    // folded leaf. Keep walking, but wait for the hand to be free.
    if (phase === 'catch' && s.manual && this.world.doll.carrying &&
      (grip.side === 'L') === this.pass.left) s.time = 0
    const time = s.time += h
    const phaseTo = (phase: Touch['phase']) => { s.phase = phase; s.time = 0 }
    const faceDoor = (dx: number, dz: number) => {
      delta.set(dx, 0, dz).applyQuaternion(door.home.q)
      return Math.atan2(delta.x, delta.z)
    }
    const walk = (dx: number, dz: number, facing: number): Wish => {
      delta.set(dx, 0, dz).applyQuaternion(door.home.q).multiplyScalar(4.6).clampLength(0, .74)
      return { x: delta.x, z: delta.z, run: 0, pose: null, jump: false, facing }
    }
    const track = (side: number, weight: number, curl: number) => {
      handle(door, side, hardware.press, grip.at, grip.frame)
      grip.weight = weight
      grip.curl = curl
    }

    if (phase === 'reach' || phase === 'press') {
      const aim = pulling ? half - .128 : half - .56
      const faceIn = faceDoor(pulling ? -.37 : .2, -face)
      // If the handle is behind us, leave space for the case to come
      // round before lifting the arm. Don't start the latch timer yet.
      if (phase === 'reach' && Math.abs(wrap(faceIn - walker.yaw)) > .84) {
        s.time = 0
        return walk(clamp(aim - x, -.13, .13), face * (.78 - z), faceIn)
      }
      const gap = Math.hypot(x - aim, z - .532)
      const delay = face > 0 && this.world.doll.carrying ? HANDOFF : 0
      const ready = delay ? .43 : .235
      // Start lifting during the side step. The slower of the hand and
      // the feet sets the pace when coming in from the hinge end.
      const arm = phase === 'reach' ? Math.min(ease(time, delay, ready), 1 - ease(gap, .08, .79)) : 1
      hardware.active = door
      hardware.press = phase === 'press' ? ease(time, .015, .119) : 0
      track(face, arm, phase === 'press' ? 1 : ease(arm, .73, 1))
      if (phase === 'reach') {
        if (time >= ready && gap < .095) phaseTo('press')
        else if (time > .77) {
          if (gap < .26) phaseTo('press')
          else this.stop()
        }
      } else if (time >= .12) {
        sound.play('latch', { at: grip.at })
        if (doors.open(door, walker.pos, s.manual, pulling)) phaseTo('push')
        else this.stop()
      }
      // An inward opening leaf needs a backward step even before it
      // leaves the latch. Keep the face clear of the corner as it swings.
      const back = pulling && phase === 'press' ? ease(time, .065, .12) * .21 : 0
      return walk(aim - x, face * (.532 + back - z), faceIn)
    }
    // With the open leaf behind the threshold, step up to the handle
    // and walk backwards with it. Keep the hand on it until it seats.
    if (s.draw) {
      if (Math.hypot(move.x, move.z) > .22 || time > 2 || (swing && swing.closing !== (phase === 'release'))) {
        this.stop()
        return move
      }
      if (!swing) {
        if (phase !== 'release' || s.held >= .205) { this.stop(); return move }
        s.held += h
        track(face, 1 - ease(s.held, .025, .205), 1 - ease(s.held, 0, .08))
        return move
      }
      const q = door.body.rotation() as THREE.Quaternion
      const near = here.copy(walker.pos).sub(door.body.translation() as THREE.Vector3)
        .applyQuaternion(turn.copy(q).invert())
      const dx = half - .48 - near.x, dz = .61 * face - near.z
      const aim = Math.hypot(dx, dz)
      const facing = delta.set(.18, 0, -face).applyQuaternion(q)
      const yaw = Math.atan2(facing.x, facing.z)
      track(face, 1, 1)
      const look = delta.copy(grip.at).sub(walker.pos)
      s.look = Math.atan2(look.x, -look.z)
      if (phase === 'catch') {
        doors.hold(door)
        grip.weight = ease(time, .065, .385) * (1 - ease(aim, .055, .71))
        grip.curl = ease(grip.weight, .72, 1)
        s.held = grip.weight === 1 ? s.held + h : 0
        if (s.held > .078 && doors.close(door, true)) { s.held = 0; phaseTo('release') }
      }
      // Follow the tangent of the arc. Merely chasing the current
      // position leaves the feet a stride behind the hand at mid-swing.
      const speed = doors.speed(door) / 3.7
      delta.set(dx * 4.6 - .61 * speed, 0, dz * 4.6 + face * (2 * half - .48) * speed)
        .applyQuaternion(q).clampLength(0, .72)
      return { x: delta.x, z: delta.z, run: 0, pose: null, jump: false, facing: yaw }
    }
    if (!swing) { this.stop(); return move }
    if (phase === 'push') {
      const arm = pulling ? 1 - ease(time, .154, .338) : dropArm(time)
      hardware.press = 1 - ease(time, .073, .163)
      track(face, arm, pulling ? 1 - ease(time, .154, .209) : ease(arm, .53, 1))
      if (time > (pulling ? .39 : PUSH)) {
        hardware.active = undefined
        phaseTo('through')
      }
      if (pulling) {
        // Turn the working shoulder towards the hinge on the back step.
        const turn = .68 + .48 * ease(time, 0, .1) * (1 - ease(time, .13, .24))
        return walk(half + .2 - x, face * (half + .42 - z), faceDoor(-turn, -face))
      }
      return walk(0, -face * .145 * ease(time, .055, PUSH) * (s.manual ? 0 : 1), faceDoor(.085, -face))
    }
    if (phase === 'through') {
      // Lower the arm from where we last touched the panel. Do not
      // chase the swinging handle once it is out of reach.
      grip.weight = pulling ? 0 : dropArm(PUSH + time)
      grip.curl = 0
      if (to > .2) s.entering = true
      if (swing.closing || time > 4 || Math.abs(x) > half + .8 || z > 1.55) { this.stop(); return move }
      // As the other shoulder passes the latch, bring the free hand out
      // behind the body. Leave room for an immediate change of direction.
      if (!swing.fold && !pulling && swing.progress === 1 && to > .18 && -z > 2 * half - .8 && Math.abs(x) < .44) {
        grip.side = face > 0 ? 'L' : 'R'
        phaseTo('catch')
        s.manual = false
      }
      if (to > .2 && z > -.34 && Math.hypot(move.x, move.z) < to * 1.22) {
        // A passer-by can slow the outward swing. Finish the side step
        // before crossing behind the leaf, even if the hand is free.
        if (pulling && swing.progress < .68) {
          return walk(half + .2 - x, face * (half + .42 - z), faceDoor(-.68, -face))
        }
        const steer = clamp((s.line - x) * 6, -1, 1)
        delta.set(steer, 0, -face * Math.max(.04, 1 - Math.abs(x - s.line) * (pulling ? 1.9 : .55)))
          .applyQuaternion(door.home.q).multiplyScalar(to)
        return { ...move, x: delta.x, z: delta.z }
      }
      return move
    }
    if (phase === 'catch') {
      if (swing.closing || time > 1.32 || (!s.manual && to <= 0)) { this.stop(); return move }
      const at = handle(door, face, 0, grip.at, grip.frame)
      const d = delta.copy(at).sub(walker.pos).setY(0).length()
      if (s.manual) {
        if (move.run > .38 || move.x * delta.x + move.z * delta.z < -.18 * d) { this.stop(); return move }
        doors.hold(door)
        const near = delta.copy(walker.pos).sub(door.body.translation() as THREE.Vector3)
          .applyQuaternion(turn.copy(door.body.rotation() as THREE.Quaternion).invert())
        // On a folded leaf the latch end can be flush with the end wall.
        // Take it from the hinge side, then step back across the hallway.
        const dx = half + (swing.fold ? door.spec.doorstop ? -.462 : -.34 : .2) - near.x, dz = face * (swing.fold ? .595 : .442) - near.z
        const aim = Math.hypot(dx, dz)
        const toBar = here.set(swing.fold ? .08 : -.48, 0, -face * .34).applyQuaternion(door.body.rotation() as THREE.Quaternion)
        s.look = Math.atan2(toBar.x, -toBar.z)
        const facing = Math.atan2(toBar.x, toBar.z)
        // On a turn back through the doorway, lead with the shoulders.
        // Let the hand come into view before the fingers close on the bar.
        const pivot = s.pivot ??= .25 * ease(Math.abs(wrap(facing - walker.yaw)), .8, 2.4)
        grip.side = (face > 0) !== swing.fold ? 'L' : 'R'
        grip.weight = ease(time, .7 * pivot, .27 + pivot) * (1 - ease(aim, .055, .68))
        grip.curl = ease(grip.weight, .74, 1)
        // Give the fingers time to settle on the bar, even at 30 fps.
        s.held = grip.weight === 1 ? s.held + h : 0
        if (s.held >= .072 && doors.close(door)) phaseTo('release')
        delta.set(dx, 0, dz).applyQuaternion(door.body.rotation() as THREE.Quaternion).multiplyScalar(4.8).clampLength(0, .7)
        return { x: delta.x, z: delta.z, facing, jump: false, run: 0, pose: null }
      }
      grip.weight = ease(time, 0, .166) * (1 - ease(d, .77, 1))
      grip.curl = ease(grip.weight, .78, 1)
      if (grip.weight > .97 && doors.close(door)) phaseTo('release')
      if (d > 1.12 || -z > half * 2 + .52) this.stop()
    } else {
      const corner = swing.fold && door.spec.doorstop
      // A wider leaf comes off its stop more slowly. Keep the palm on
      // the lever until the panel has started to swing.
      const pull = !s.manual ? .09 : swing.fold ? .19 : .145 + .045 * ease(half, .60, .91)
      track(face, 1 - ease(time, pull, pull + .174), 1 - ease(time, pull, pull + .06))
      const still = Math.hypot(move.x, move.z) < .2
      if (time >= (s.manual && swing.fold ? .47 : pull + .174)) {
        if (s.manual && still && swing.closing) return move
        this.stop()
        this.cooldown = .12
        return move
      }
      // Finish the step past the latch so the returning edge clears the hip.
      if (s.manual && still) {
        if (corner) return walk(.176, -.063, faceDoor(-.45, .42))
        if (swing.fold) return walk(-.16 * ease(time, 0, .175), -.177, faceDoor(.06, .64))
        const shift = 1 - ease(time, .1, .26)
        return walk(.127 * shift, -.084 * swing.side * shift, faceDoor(-.42, swing.side * .34))
      }
    }
    return move
  }
}
