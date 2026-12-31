import * as THREE from 'three'
import { clamp, makeRng } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { RAPIER } from '../physics/physics.ts'
import { floodlights } from './floodlights.ts'
import { Actor } from '../life/actor.ts'
import { somebody } from '../life/looks.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { crossed, FIELD, football, goal } from './football.ts'
import { BENCH, CLUBS, scoreboard, terraces, turf } from './terrace.ts'

const { length, width, radius } = FIELD
const RED = 0, BLUE = 1
const CENTRE = new THREE.Vector3(0, radius + .006, FIELD.z)

/** The scoreboard is public. Only a shot the claimant caused is worth money. */
export class Pitch {
  readonly ball: Thing
  readonly goals: readonly [ReturnType<typeof goal>, ReturnType<typeof goal>]
  readonly score = [0, 0] as [number, number]
  private readonly write: ReturnType<typeof scoreboard>
  private readonly site: Site
  private readonly fans: Actor[] = []
  private readonly centre = CENTRE.clone()
  private readonly prev = CENTRE.clone()
  private readonly p = new THREE.Vector3()
  private restart = 0
  private end = 0
  private readonly spot = CENTRE.clone()
  private outs = 0
  private roll = 0
  private lastY = 0
  private readonly guide: THREE.Mesh
  readonly lights: () => void

  constructor(s: Site, school?: { x: number; z: number }) {
    this.site = s
    if (school) this.centre.set(school.x, CENTRE.y, school.z)
    this.prev.copy(this.centre)
    turf(s, this.centre)
    this.lights = school ? () => {} : floodlights(s)
    if (!school) terraces(s)
    this.write = scoreboard(s, school)
    this.goals = [goal(s, -1, this.centre), goal(s, 1, this.centre)]
    this.ball = football(s, this.centre)
    const guide = new Batch()
    for (let i = 0; i < 5; i++) {
      const k = .07 - .007 * i
      guide.cyl(k, k, .01, 0, .025, .44 + .36 * i, 0xfff6d4, LOOK.glow, 10)
    }
    for (const e of [-1, 1]) guide.box(.079, .015, .35, .093 * e, .028, 2.22, 0xffbc18, LOOK.glow, 0, { ry: -e * .63 })
    this.guide = guide.mesh(false)
    this.guide.visible = false
    s.scene.add(this.guide)
  }

  /** Fill the benches after the streets have been cast. */
  supporters(): void {
    for (let i = 0; i < 12; i++) {
      const fan = new Actor(this.site, this.site.crowd, { indoors: false })
      this.site.extras.push(fan)
      this.fans.push(fan)
    }
  }

  reset(): void {
    if (this.score[RED] || this.score[BLUE]) this.write(0, 0)
    this.score[RED] = this.score[BLUE] = this.end = this.restart = this.outs = this.lastY = this.roll = 0
    this.prev.copy(this.centre)
    for (const { net } of this.goals) net.clear()
    const r = makeRng(899)
    this.fans.forEach((fan, i) => {
      const e = i % 2 ? 1 : -1, u = [-5, -3, -2, 1, 2, 5][i >> 1]!
      const x = (9.5 + u * .814) * e
      const who = somebody(r, { coat: CLUBS[e < 0 ? RED : BLUE], prop: 'none' })
      fan.cast(who, new THREE.Vector3(x, 1.077, BENCH + .06), 0, 'Season ticket holder')
      fan.fig.seated = true
      fan.do('sit', i * 1.34)
    })
  }

  get inPlay(): boolean { return !this.restart && this.ball.state !== 'gone' }

  /** Soft, short touch while walking. Never count the same contact as
   * an injury. A boot swing supplies the stronger, aimed shot. */
  nudge(v: THREE.Vector3): void {
    if (this.restart || this.ball.state === 'gone') return
    const body = this.ball.body, now = body.linvel()
    const speed = clamp(v.length() * 1.12, 1.9, 9)
    this.p.set(v.x, 0, v.z).normalize()
    if (now.x * this.p.x + now.z * this.p.z >= speed - .3) return
    body.setLinvel(this.p.multiplyScalar(speed).setY(Math.max(.48, now.y)), true)
    this.site.sound.play('kick', { at: body.translation(), k: .31 })
  }

  private result(side: number): void {
    const { site: s, score } = this
    const where = this.p.clone(), club = side > 0 ? RED : BLUE
    this.end = side
    this.restart = 2.32
    score[club]++
    this.write(...score)
    s.sound.play('whistle', { at: where, k: .64 })
    s.sound.play('roar', { at: where })
    for (let i = 0; i < this.fans.length; i++) {
      const f = this.fans[i]!
      if (f.up) f.do(i % 2 === club ? 'cheer' : 'slump', .04 * i)
    }
    for (const e of [-1, 1]) {
      s.particles.burst('paper', new THREE.Vector3(this.centre.x + side * length, 2.37, this.centre.z + e * 2.5), {
        n: 38, speed: 5, size: .095, life: 2.4, color: [CLUBS[club], 0xffd756, 0xfff8eb],
        spread: 1, push: { x: -side * 2, y: 3.2, z: -e },
      })
    }
    s.events.shout('GOAL!', where.setY(2.7))
    if (!s.events.attribute(this.ball) && !s.events.marked('goal')) {
      s.events.mark('goal')
      s.events.reward('Back of the net', 2500)
    }
  }

  private serve(): void {
    const { ball, site: s, spot } = this, claimant = s.events.claimant()
    // A car can park on the centre spot. Test each possible drop,
    // including the player's legs, before putting the ball back down.
    const space = new RAPIER.Ball(radius + .02), flat = new THREE.Quaternion()
    let free = false
    for (let i = 0; i <= 24; i++) {
      const gap = Math.ceil(i / 8) * .84, a = i * Math.PI / 4
      spot.set(this.centre.x + gap * Math.cos(a), radius + .033, this.centre.z + gap * Math.sin(a))
      if (claimant && Math.hypot(claimant.x - spot.x, claimant.z - spot.z) < .66) continue
      if (s.physics.world.intersectionWithShape(spot, flat, space, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, ball.body)) continue
      free = true
      break
    }
    if (!free) { this.restart = .42; return }
    spot.y = radius
    ball.appear(spot)
    ball.rest()
    this.prev.copy(spot)
    this.lastY = this.outs = this.end = this.restart = 0
    s.sound.play('kick', { at: spot, k: .34 })
    s.particles.burst('puff', spot, { n: 4, speed: 1.2, size: .09, life: .39, color: 0xfff4d7 })
    for (const fan of this.fans) if (fan.up) fan.do('sit')
  }

  step(h: number): void {
    const { ball: t, goals, p, prev, site, centre } = this
    if (this.restart > 0) {
      this.restart -= h
      if (this.end) {
        const pocket = goals[this.end < 0 ? 0 : 1]
        const elapsed = Math.max(0, 2.25 - this.restart)
        // Local coordinates in the net, with the posts anchored.
        pocket.net.ripple(this.end * (p.z - centre.z), p.y - FIELD.bar / 2, elapsed)
        if (t.state !== 'gone') {
          const at = t.body.translation(), v = t.body.linvel()
          if (this.end * (at.x - centre.x) > length + 1.26 && v.x * this.end > 2.5) {
            t.body.setLinvel({ x: v.x * .14, y: v.y * .35, z: v.z * .25 }, true)
            t.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
            site.sound.play('swish', { at })
          }
        }
      }
      if (this.restart <= 0) {
        for (const { net } of goals) net.clear()
        this.serve()
      }
      return
    }
    if (t.state === 'gone') { this.restart = 1.4; return }
    if (t.body.isSleeping() && !this.outs) return
    p.copy(t.body.translation())
    // A fresh appearance behind a goal never travelled through its mouth.
    const continuous = p.distanceToSquared(prev) <= (.32 + t.before.length() * h * 1.9) ** 2
    const side = continuous ? crossed(prev, p, centre) : 0
    if (side && goals[side < 0 ? 0 : 1].frame.state === 'home') this.result(side)
    const y = t.body.linvel().y
    if (this.lastY < -2 && y > .7) site.sound.play('kick', { at: p, k: Math.min(.55, .058 * -this.lastY) })
    this.lastY = y
    prev.copy(p)
    if ((this.roll -= h) <= 0) {
      this.roll = .12
      for (const f of this.fans) if (f.up && f.act === 'sit') {
        f.eyes.turn = clamp(Math.atan2(p.x - f.at.x, p.z - f.at.z), -1.1, 1.1)
        f.eyes.nod = clamp((f.at.y + .5 - p.y) / Math.max(1, p.distanceTo(f.at)), -.4, .47)
      }
    }
    if (this.restart) return
    const outside = Math.abs(p.x - centre.x) > length + radius || Math.abs(p.z - centre.z) > width + radius
    this.outs = outside ? this.outs + h : 0
    if (this.outs > 1.42 || p.distanceToSquared(centre) > 26 ** 2) {
      this.restart = 1.05
      site.sound.play('whistle', { at: p, k: .48 })
    }
  }

  /** Standing out on the grass. Ease back to street height in the run-off. */
  view(at: THREE.Vector3): number {
    return 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(at.x - this.centre.x) - length, Math.abs(at.z - this.centre.z) - width, at.y - 3), -.7, 2.8)
  }

  aim(yaw: number | undefined): void {
    this.guide.visible = yaw !== undefined && this.inPlay
    if (yaw === undefined || !this.guide.visible) return
    this.guide.position.copy(this.ball.body.translation()).y = .013
    this.guide.rotation.y = yaw
  }

  hint(at: THREE.Vector3): string {
    if (at.y > 4 || Math.abs(at.z - this.centre.z) > width + 3.2 || Math.abs(at.x - this.centre.x) > length + 3.6) return ''
    if (this.restart) return this.end ? 'Goal!   ' + this.score.join(' – ') : 'Out · Back to centre'
    const b = this.ball.body.translation()
    if (this.guide.visible) return 'Aim at goal · Smack to kick'
    return Math.hypot(at.x - b.x, at.z - b.z) < 2.8 ? 'Face the ball · Move close to kick' : 'Five-a-side   ' + this.score.join(' – ')
  }
}
