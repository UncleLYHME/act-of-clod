import * as THREE from 'three'
import { clamp, lerp, TAU } from '../../core/math.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Balance, COURT, launch, through } from './balance.ts'
import { basket } from './basket.ts'
import { green } from './green.ts'
import { Roundabout } from './roundabout.ts'
import { court } from './court.ts'
import { duck, MILK, SEA, SUN, teeter } from './teeter.ts'

const { x, z, axle, seat, goal, rim, ball } = COURT
const { abs, hypot, sin, cos } = Math
const about = new THREE.Vector3(1, 0, 0)
const ease = THREE.MathUtils.smoothstep
const centre = new THREE.Vector3(x, rim, z - goal)
const LOAD = ball + .17

/** The spring, the shot, the drop through the net and the return chute.
 * Only the shot uses a free rigid body. A duck knocked off its perch
 * before launch can be chased, but isn't a valid attempt. */
export class Park {
  private readonly s: Site
  private readonly hoop: ReturnType<typeof basket>
  readonly gates: ReturnType<typeof green>
  readonly whirl: Roundabout
  readonly beam: Thing
  readonly toy: Thing
  readonly swing = new Balance()
  private readonly turn = new THREE.Quaternion()
  private readonly socket = new THREE.Vector3()
  private readonly launch = new THREE.Vector3()
  private readonly spin = new THREE.Quaternion()
  private readonly point = new THREE.Vector3()
  private elapsed = 0
  private sent = false
  private scored = false
  private count = 0
  private lastY = 0
  private lastR = 0
  private returnTime = -1
  private ripple = 0
  private celebrate = 0

  constructor(s: Site) {
    this.s = s
    this.whirl = new Roundabout(s)
    court(s)
    this.hoop = basket(s)
    this.beam = teeter(s, this.swing)
    this.gates = green(s)
    this.toy = s.add({ name: 'Rubber duck', cover: 'contents', value: 45, nature: 'moved',
      object: duck(), shapes: [{ kind: 'ball', r: ball }], bounce: .38, mass: .687,
      at: [x, axle + LOAD, z - seat], grip: 4.86, damping: .097,
      onSmack: (_, hit) => s.sound.play('quack', { at: hit.at }),
      // The duck hears the collision even on an unbilled shot in free roam.
      onStrike: (_, hit) => {
        s.sound.play(hit.by === this.hoop.frame ? 'clatter' : 'squeak', { at: hit.at, k: .72 })
        return 0
      } })
  }

  reset(): void {
    for (const gate of this.gates) gate.rock(1)
    this.whirl.reset()
    this.swing.reset()
    this.elapsed = this.count = this.ripple = this.celebrate = 0
    this.sent = this.scored = false
    this.returnTime = -1
    this.hoop.score.write(['00'])
    this.net(0)
    this.toy.before.setScalar(0)
  }

  private net(beat: number): void {
    this.hoop.net.scale.y = 1 + .365 * beat
    this.hoop.net.rotation.x = .361 * beat
    this.hoop.group.userData.stir++
  }

  hint(p: THREE.Vector3): string | undefined {
    const whirl = this.whirl.hint(p)
    if (whirl) return whirl
    if (this.beam.state !== 'home') return
    if (abs(p.x - x) > 4.357 || p.z < z - goal - 2.1 || p.z > z + 8.68 || p.y > 5.3) return
    if (this.celebrate > 0) return 'Slam duck! · ' + this.count + (this.count === 1 ? ' basket' : ' baskets')
    if (this.returnTime >= 0 || !this.sent && this.toy.state !== 'home') return 'Duck on the way'
    if (this.sent) return this.elapsed > 1.37 ? 'Try the middle of the red seat' : 'Slam Duck'
    return 'Slam Duck · Jump on the red seat'
  }

  /** Keep the board and the landing visible beyond the jumper. */
  view(p: THREE.Vector3, yaw: number): number {
    if (this.beam.state !== 'home' || abs(p.x - x) > 5 || p.z < z - .6 || p.z > z + 10) return 0
    return .448 * (1 - ease(abs(p.x - x), 1.6, 5)) * ease(p.z - z, -.6, 1.08) *
      (1 - ease(p.z - z, 6, 10)) * ease(cos(yaw), .05, .716)
  }

  private toss(load: number): void {
    const { s, toy, socket } = this
    this.sent = true
    this.elapsed = 0
    this.lastY = socket.y
    this.lastR = abs(socket.z - centre.z)
    toy.loosen()
    toy.body.setTranslation(socket, true)
    toy.body.setLinvel(launch(load), true)
    toy.body.setAngvel({ x: -6.35, y: 1.71, z: .37 }, true)
    s.sound.play('twang', { at: socket })
    s.sound.play('quack', { at: socket, k: .87 })
  }

  private made(): void {
    const { s } = this
    this.scored = true
    this.ripple = .7
    this.celebrate = 1.75
    this.hoop.score.write([String(++this.count).padStart(2, '0')])
    s.sound.play('roar', { at: centre, k: .72 })
    s.particles.burst('paper', centre, { n: 35, size: .079, speed: 3.71, life: 1.76,
      color: [SUN, MILK, SEA], push: { x: 0, y: 2.88, z: 1.43 } })
    if (s.events.marked('duckshot')) return
    s.events.mark('duckshot')
    s.events.reward('Slam duck', 2000)
  }

  /** The hopper catches made shots at the bottom of the net. A missed
   * toy pops in a shower of feathers. Leave anything held in peace. */
  private shot(h: number): void {
    const { s, toy } = this
    this.elapsed += h
    const p = toy.body.translation(), r = hypot(p.x - x, p.z - centre.z)
    const held = s.physics.held() === toy
    if (held || toy.state !== 'loose') this.sent = false
    if (this.sent && !this.scored && this.elapsed < 2 &&
      through(p.y, r, this.lastY, this.lastR)) this.made()
    this.lastY = p.y
    this.lastR = r
    const caught = this.scored && p.y < rim - .602 && p.y > 2 && r < .54
    if (held || !caught && this.elapsed < 2.48) return
    this.launch.set(p.x, p.y, p.z)
    this.spin.copy(toy.body.rotation() as THREE.Quaternion)
    if (!caught) {
      s.sound.play('squeak', { at: p })
      s.particles.burst('puff', this.launch, { n: 13, size: .106, speed: 2, life: .52, color: [SUN, MILK] })
      this.launch.copy(centre).setY(1.706)
      this.spin.identity()
    }
    this.returnTime = 0
    toy.ride()
  }

  private blocked(): boolean {
    const { physics } = this.s
    return !!physics.world.intersectionWithShape(this.socket, this.turn, this.toy.colliders[0]!.shape,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.toy.body,
      c => c.parent()?.handle !== this.beam.body.handle)
  }

  private reload(h: number): void {
    const { s, toy, socket, turn, point, spin } = this
    const t = this.returnTime += h
    const fall = 1 - (1 - clamp(t / .174)) ** 2
    const run = clamp((t - .174) / .719), hop = clamp((t - .893) / .326)
    const roll = .26 * run + .74 * run * run
    point.copy(this.launch).lerp(centre, fall)
    point.z += roll * 2.621
    point.y = lerp(this.launch.y, 1.899, fall) - roll * .251
    if (t >= .174 && t - h < .174) s.sound.play('roller', { at: point, k: .44 })
    if (hop > 0) {
      // If anybody stood on the cup while the toy was away, hold
      // at the end of the slide until there is room to reload.
      if (this.blocked()) this.returnTime = .893
      else {
        point.lerp(socket, hop)
        point.y += 4 * hop * (1 - hop) * .18
      }
    }
    if (this.returnTime < 1.219) {
      const q = turn.setFromAxisAngle(about, roll * TAU * 2 + hop * this.swing.angle)
      toy.carried(point, q.slerp(spin, 1 - fall))
      return
    }
    const paid = toy.knocked
    toy.body.setEnabled(true)
    toy.reset()
    toy.knocked = paid
    toy.before.setScalar(0)
    toy.body.setTranslation(socket, false)
    toy.body.setRotation(turn, false)
    toy.sync()
    this.elapsed = 0
    this.returnTime = -1
    this.sent = this.scored = false
    s.sound.play('squeak', { at: socket, k: .54 })
  }

  step(h: number): void {
    for (const gate of this.gates) gate.rock(h)
    this.whirl.step(h)
    const { s, swing, beam, toy, socket, turn } = this
    if (beam.state !== 'home') {
      // A blast can reach the beam without touching its load.
      // Release even a toy halfway down the chute at its visible pose.
      if (toy.state === 'home') toy.loosen()
      else if (this.returnTime >= 0) {
        const o = toy.spec.object!
        toy.alight(o.position, o.quaternion, { x: 0, y: 0, z: 2 })
      }
      this.returnTime = -1
      this.sent = false
      this.swing.reset()
      if (this.ripple) {
        this.ripple = 0
        this.net(0)
      }
      return
    }
    const p = s.events.pedestrian()
    const load = p?.underfoot === beam ? p.pos.z - z : 0
    if (!load && !swing.rate && !swing.angle && toy.state === 'home' && !this.celebrate) return
    this.celebrate = Math.max(0, this.celebrate - h)
    if (this.ripple > 0) {
      this.ripple = Math.max(0, this.ripple - h)
      this.net(this.ripple * sin((.7 - this.ripple) * 25))
    }
    const toss = swing.step(h, load)
    turn.setFromAxisAngle(about, swing.angle)
    beam.body.setNextKinematicRotation(turn)
    socket.set(0, LOAD, -seat).applyQuaternion(turn).add(beam.home.p)
    if (abs(swing.hit) > .43) {
      s.sound.play('thud', { at: { x, y: .18, z: z + Math.sign(swing.hit) * seat }, k: .58 })
    }
    if (this.returnTime >= 0) this.reload(h)
    else if (toy.state !== 'home') this.shot(h)
    else if (toss) this.toss(toss)
    else {
      toy.body.setNextKinematicTranslation(socket)
      toy.body.setNextKinematicRotation(turn)
    }
  }
}
