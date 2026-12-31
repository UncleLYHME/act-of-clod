import { Quaternion, Vector3 } from 'three'
import { clamp } from '../../core/math.ts'
import type { Carrier } from '../../physics/carry.ts'
import type { Shape, Skin, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Fixture } from '../fixtures.ts'
import { regulars } from './riders.ts'
import { Headway } from './headway.ts'
import { sideOf, yaw, type Line } from './lines.ts'
import { motorcab } from './motorcab.ts'
import { Platform } from './platform.ts'
import { saloon, slider } from './saloon.ts'

const UP = new Vector3(0, 1, 0), other = new Quaternion().setFromAxisAngle(UP, Math.PI)
const v = new Vector3(), q = new Quaternion()
type Leaf = { side: number; end: number; i: number; slot: number; gap: number }

/** The driver changes ends. All three cars share a single frame so
 * the parallax, the seat, its occupant and the doors stay together. */
export class Electric implements Carrier {
  readonly body: Thing
  readonly run: Headway
  readonly platforms: Platform[]
  readonly at: Vector3
  readonly draw: (dt: number) => void
  private readonly s: Site
  private readonly line: Line
  private readonly leaves: Leaf[] = []
  private readonly seats: { f: Fixture; offset: Vector3 }[] = []
  private readonly pieces: { slot: number; z: number }[] = []
  private lastDoor = -1
  private openAt = -1

  constructor(s: Site, line: Line) {
    this.s = s
    this.line = line
    const run = this.run = new Headway(line)
    this.platforms = line.stops.map((_, i) => new Platform(s, run, i))
    this.at = line.across ? new Vector3(run.position, line.floor, line.axis) : new Vector3(line.axis, line.floor, run.position)
    const ry = yaw(line), base = this.at.toArray()
    const shapes: Shape[] = []
    const box = (x: number, y: number, z: number, w: number, h: number, d: number) =>
      shapes.push({ kind: 'box', half: [w, h, d], at: [x, y, z] })
    box(0, -.145, 0, 1.267, .145, 3.4)
    box(0, 2.611, 0, 1.263, .171, 3.4)
    this.pieces.push({ slot: s.goods.of('skyrail coach', b => saloon(b), base, ry, b => saloon(b, true)), z: 0 })
    for (const e of [-1, 1]) {
      box(0, 1.21, 3.31 * e, 1.26, 1.21, .076)
      box(0, 1.24, 6.985 * e, 1.264, 1.57, 3.401)
      const slot = s.goods.of('skyrail cab', b => motorcab(b), base, ry, b => motorcab(b, true))
      this.pieces.push({ slot, z: 6.985 * e })
      for (const side of [-1, 1]) {
        box(side * 1.2, 1.22, e * 2.11, .06, 1.22, 1.15)
        box(side * .865, .245, e * 1.995, .282, .245, .798)
        box(side * 1.062, .797, e * 1.995, .082, .316, .798)
        const slot = s.goods.of('skyrail door', b => slider(b), base, ry)
        this.leaves.push({ side, end: e, i: shapes.length, slot, gap: .48 })
        box(side * 1.209, 1.11, e * .48, .036, 1.11, .48)
      }
    }
    const centre = this.at.clone()
    this.draw = regulars(s, line, centre)
    const skin: Skin = {
      show: on => {
        for (const item of this.pieces) s.goods.show(item.slot, on)
        for (const item of this.leaves) s.goods.show(item.slot, on)
      },
      place: (p, turn) => {
        centre.copy(p)
        for (const { slot, z } of this.pieces)
          s.goods.place(slot, v.set(0, 0, z).applyQuaternion(turn).add(p), z < 0 ? q.copy(turn).multiply(other) : turn)
        for (const l of this.leaves)
          s.goods.place(l.slot, v.set(1.209 * l.side, 0, l.end * l.gap).applyQuaternion(turn).add(p), turn)
      },
    }
    this.body = s.add({ name: line.name + ' train', nature: 'moved', cover: 'street', at: base, ry, skin,
      mass: 18000, grip: Infinity, blastProof: true, value: 3150, friction: .74, bounce: .04, shapes,
      onKnock: t => { t.knocked = false }, onReset: () => this.reset() })
    for (const e of [-1, 1]) for (const z of [-2.41, -1.58, 1.58, 2.41]) {
      if (z === e * 2.41) continue
      const f = s.fixtures.add(this.body, 'seat', .868 * e, .49, z)
      f.yaw = ry - e * Math.PI / 2
      this.seats.push({ f, offset: f.at.clone().sub(this.at) })
    }
    this.reset()
  }

  private reset() {
    this.run.reset()
    this.body.before.setScalar(0)
    this.at.copy(this.body.home.p)
    this.moveSeats()
    this.lastDoor = -1
    this.doors()
    this.body.sync()
  }

  private moveSeats() {
    for (const { f, offset } of this.seats)
      this.s.fixtures.slide(f, this.at.x + offset.x, this.at.z + offset.z)
  }

  private doors() {
    const { index, door, here } = this.run
    if (door === this.lastDoor && index === this.openAt) return
    this.lastDoor = door
    if (this.openAt >= 0 && this.openAt !== index) this.platforms[this.openAt]!.gate.open(0)
    this.openAt = index
    this.platforms[index]!.gate.open(door)
    const facing = sideOf(this.line, here)
    for (const l of this.leaves) {
      l.gap = .48 + (facing === l.side ? door * door * (3 - 2 * door) * 1.002 : 0)
      this.body.colliders[l.i]!.setTranslationWrtParent(v.set(l.side * 1.209, 1.11, l.end * l.gap))
    }
  }

  private along(p: Vector3) { return this.line.across ? p.x : p.z }
  private offset(p: Vector3) { return (this.line.across ? p.z : p.x) - this.line.axis }

  aboard(p: Vector3) {
    return Math.abs(this.along(p) - this.run.position) < 3.31 && Math.abs(this.offset(p)) < 1.178 &&
      p.y > this.line.floor + .31 && p.y < this.line.floor + 2.27
  }

  private waiting(p: Vector3) {
    if (Math.abs(this.offset(p)) >= 10) return -1
    for (let i = 0; i < this.platforms.length; i++) {
      const platform = this.platforms[i]!
      if (Math.abs(this.along(p) - platform.stop.at) > 7.7) continue
      if (this.offset(p) * platform.stop.side < 1.16) continue
      if (platform.lift.approach(p) || Math.abs(p.y - this.line.floor - 1) < 1.13) return i
    }
    return -1
  }

  carrier(p: Vector3): Carrier | undefined {
    if (this.run.phase === 'running' && this.aboard(p)) return this
    if (Math.abs(this.offset(p)) > 9) return
    for (const a of this.platforms) if (a.lift.carries(p)) return a.lift
  }

  enclose(p: Vector3, r: number, half: number, planted: boolean, rise: number) {
    const across = this.line.across
    const z = clamp(across ? p.x : p.z, r - 3.23, 3.23 - r)
    const gap = Math.max(0, 1.197 - Math.abs(z))
    const edge = p.y - half > .51 || gap > r ? 1.14 - r : .585 - Math.sqrt(Math.max(0, r * r - gap * gap))
    const x = clamp(across ? p.z : p.x, -edge, edge)
    p.x = across ? z : x
    p.z = across ? x : z
    if (p.y > 2.43 - half) p.y = 2.43 - half
    if (rise > 0 || !planted && p.y > half + .016) return false
    p.y = half
    return true
  }

  step(h: number, p?: Vector3) {
    const { run, line, body, at } = this
    const waiting = p ? this.waiting(p) : -1
    const aboard = !!p && this.aboard(p)
    const blocked = !!p && Math.abs(this.along(p) - run.position) < 1.31 &&
      Math.abs(this.offset(p) * run.here.side - 1.29) < .531 && Math.abs(p.y - line.floor - 1) < 1.17
    for (const a of this.platforms) a.lift.step(h, p)
    const cue = run.step(h, waiting, aboard, blocked)
    this.doors()
    // A train across town mustn't consume the sound channel (and
    // minimum repeat interval) for the service bell right beside us.
    if (cue && this.s.eye.distanceToSquared(at) < 40 ** 2) this.s.sound.play(cue === 'arrive' ? 'ding' : cue === 'bell' ? 'toll' : 'latch', { at, k: .57 })
    if (run.position === this.along(at)) {
      body.before.setScalar(0)
      return
    }
    if (line.across) at.x = run.position
    else at.z = run.position
    body.before.copy(at).sub(body.body.translation()).multiplyScalar(1 / h)
    body.body.setNextKinematicTranslation(at)
    this.moveSeats()
  }

  hint(p: Vector3) {
    const { line, run } = this
    if (this.aboard(p)) {
      if (run.phase === 'running') return line.name + ' · Next stop ' + run.next.name
      if (run.phase === 'closing') return 'Leaving for ' + run.next.name
      return run.here.name + (run.here.change ? ' · Change for ' + run.here.change : ' · Stay aboard or walk out')
    }
    const i = this.waiting(p)
    if (i === -1) return
    const { lift, stop } = this.platforms[i]!
    if (lift.approach(p) && (p.y < line.floor || Math.abs(this.offset(p)) > 5)) return line.name + ' · ' + lift.hint(p)
    if (run.phase === 'boarding' && run.index === i) return 'Walk aboard for ' + run.end.name
    return stop.name + ' · Train arriving'
  }
}
