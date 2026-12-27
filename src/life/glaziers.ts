import * as THREE from 'three'
import { clamp, damp, type Rng } from '../core/math.ts'
import { prototype } from '../gfx/batch.ts'
import { glass, LOOK, pane } from '../gfx/surface.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { STREET_START } from '../world/ground.ts'
import type { Act } from './acts.ts'
import { FEET } from './actor.ts'
import type { Fleet } from './fleet.ts'
import { groundAt, type Pavement } from './pavement.ts'
import { Post } from './post.ts'
import type { Streets } from './streets.ts'

type P = readonly [number, number]
/** Between the two of them, and how much of that is glass. */
const APART = 3.7, HALF = 1.35
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
const CRASH = ['That was the last one.', 'I said LEFT!', 'It is supposed to do that. No it is not.', 'Do you know what that COST?', 'Safety glass, they said!', 'You drove through it!'] as const
const CARRY = ['Mind the glass!', 'To me. To YOU.', 'Do not sneeze.', 'Coming through! Very carefully!', 'Who is walking backwards?'] as const
type Job = { kind: 'carry' } | { kind: 'row'; left: number } | { kind: 'fetch'; left: number }

/** Two people, one sheet of glass, no plan. They do not look when they cross the road, and drivers do not see what they are carrying. */
export class Glaziers {
  readonly sheet: Thing
  private readonly site: Site
  private readonly streets: Streets
  private readonly fleet: Fleet
  private readonly crew: readonly [Post, Post]
  private readonly box = new RAPIER.Cuboid(HALF + 0.45, 0.8, 0.22)
  /** Where they are going, corner by corner, and how far the one in front has got. */
  private trail: { x: number; z: number; s: number }[] = []
  private s = 0
  private job: Job = { kind: 'carry' }
  private talk = 5
  private held = 0
  private tries = 0
  private readonly at = new THREE.Vector3()

  constructor(site: Site, streets: Streets, fleet: Fleet) {
    this.site = site
    this.streets = streets
    this.fleet = fleet
    this.crew = [new Post(site), new Post(site)]
    this.sheet = site.add({
      name: 'Very large pane', cover: 'glass', value: 2600, nature: 'moved', offstage: true, unseen: true, shatters: true, at: [0, 1.75, 21], mass: 30, mark: 'pane',
      shapes: [{ kind: 'box', half: [HALF, 1.1, 0.2] }], debris: { bit: 'shard', color: [0xbfe3ea, 0x8fc6d8, 0xf5fbfa], n: 70 }, object: glassSheet(),
    })
  }
  private get map(): Pavement {
    return this.streets.map
  }

  cast(r: Rng, wild: boolean): void {
    this.trail = []
    this.job = { kind: 'carry' }
    this.held = this.tries = this.turns = 0
    this.swapped = false
    this.talk = r.range(2, 8)
    if (wild) {
      // The pane reaches almost four metres ahead, then travels another nine
      // during the opening grace period. Keep the hatch and its doors clear.
      const { map } = this, first = map.any(r)
      let a = map.corner(first)
      for (let i = 1; i < map.corners.length && Math.hypot(a.x - STREET_START.x, a.z - STREET_START.z) < 17; i++) {
        a = map.corner((first + i) % map.corners.length)
      }
      const b = map.corner(a.next[0] ?? 0), d = Math.hypot(b.x - a.x, b.z - a.z) || 1
      this.push(a.x, a.z)
      // long enough for both of them to stand on
      this.push(a.x + ((b.x - a.x) / d) * Math.max(d, APART + 0.2), a.z + ((b.z - a.z) / d) * Math.max(d, APART + 0.2))
    } else {
      this.push(-8.6, 21)
      this.push(7.6, 21)
    }
    this.s = wild ? APART + 0.1 : 5.2
    const [front, back] = this.ends(this.s)
    this.crew[0].at(front[0], front[1], 0).cast('Glazier, front', { hat: 'hard', garment: 'dungarees', prop: 'none' })
    this.crew[1].at(back[0], back[1], 0).cast('Glazier, back', { hat: 'hard', garment: 'dungarees', prop: 'none' })
    this.pose(front, back, 0)
    this.sheet.appear(this.at)
  }

  private push(x: number, z: number): void {
    const last = this.trail.at(-1)
    this.trail.push({ x, z, s: last ? last.s + Math.hypot(x - last.x, z - last.z) : 0 })
  }
  private on(trail: Glaziers['trail'], s: number): P {
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i]
      if (!a || !b || (s > b.s && i < trail.length - 1)) continue
      const k = clamp((s - a.s) / Math.max(0.001, b.s - a.s))
      return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k]
    }
    return [trail[0]?.x ?? 0, trail[0]?.z ?? 0]
  }
  /** Both ends of the pane when the front is at `s`: the back is as far behind as the glass is long, corners or not. */
  private ends(s: number, trail = this.trail): [P, P] {
    const front = this.on(trail, s)
    let k = s - APART, back = this.on(trail, k)
    while (k > 0 && Math.hypot(front[0] - back[0], front[1] - back[1]) < APART - 0.05) back = this.on(trail, k -= 0.08)
    return [front, back]
  }
  private get end(): number {
    return this.trail.at(-1)?.s ?? 0
  }

  /** Another leg of the journey. Prefers wide roads and narrow gaps. */
  private plan(): void {
    const { map } = this, r = this.site.rng, last = this.trail.at(-1), prev = this.trail.at(-2)
    if (!last || !prev) return
    this.tries++
    const from = map.nearest(last.x, last.z), way: P[] = []
    if (Math.abs(last.x) < 7.2 && last.z > -1 && last.z < 43 && r.chance(0.7)) way.push([-Math.sign(last.x) * 6, last.z + r.range(-1, 1)])
    else {
      const kerbs = r.chance(0.55) ? map.corners.filter((c) => Math.abs(c.x) < 6.2 && c.z > 1 && c.z < 41) : [], to = kerbs.length ? map.nearest(...pair(r.pick(kerbs as [typeof kerbs[0] & object, ...typeof kerbs]))) : map.near(r, from, 60)
      for (const i of map.route(from, to)) way.push([map.corner(i).x, map.corner(i).z])
    }
    const first = way[0]
    if (!first) return
    // nobody can turn this round on the spot
    const ax = last.x - prev.x, az = last.z - prev.z, bx = first[0] - last.x, bz = first[1] - last.z
    if (Math.hypot(bx, bz) < 0.4 || (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz)) < -0.35) return void (this.tries > 24 && this.about())
    const was = this.trail, mark = this.end
    this.trail = [...was]
    for (const [x, z] of way) this.push(x, z)
    // walled in at both ends: breathe in
    if (this.turns < 3) for (let s = mark; s < this.end; s += 0.6) if (this.tight(...this.ends(s))) {
      this.trail = was
      return void (this.tries > 24 && this.about())
    }
    this.tries = this.turns = 0
  }
  /** The back is now the front. */
  private about(): void {
    const [front, back] = this.ends(this.s), all = [...this.trail].reverse()
    this.trail = []
    this.push(...front)
    this.push(...back)
    for (const p of all) if (p.s < this.s - APART - 0.4) this.push(p.x, p.z)
    this.s = APART
    this.crew.forEach((p) => p.actor.do('stand'))
    this.swapped = !this.swapped
    this.held = 0
    this.tries = 0
    this.turns++
    this.say(['Other way!', 'No, the OTHER other way!', 'Back up. Back UP.'])
  }
  private swapped = false
  /** Times they have turned round without getting anywhere. */
  private turns = 0
  private tight(a: P, b: P): boolean {
    Q.setFromAxisAngle(UP, Math.atan2(-(a[1] - b[1]), a[0] - b[0]))
    return this.site.physics.world.intersectionWithShape({ x: (a[0] + b[0]) / 2, y: 1.35, z: (a[1] + b[1]) / 2 }, Q, this.box, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS) !== null
  }

  private say(lines: readonly [string, ...string[]]): void {
    const who = this.crew.find((p) => p.actor.up)
    if (who) this.site.events.shout(this.site.rng.pick(lines), who.actor.at.clone().setY(2.6))
    this.talk = this.site.rng.range(7, 15)
  }

  private pose(front: P, back: P, h: number, act: Act = 'carry', d = 0): void {
    const dx = front[0] - back[0], dz = front[1] - back[1], l = Math.hypot(dx, dz) || 1, ahead = Math.atan2(dx, dz)
    // both of them face the glass, so one of them is always walking backwards
    const [a, b] = this.swapped ? [back, front] : [front, back]
    this.crew.forEach(({ actor }, i) => {
      const [x, z] = i ? b : a, lead = (i === 0) !== this.swapped
      if (!actor.up) return
      actor.at.x = x
      actor.at.z = z
      const y = groundAt(x, z) + FEET + 0.01
      actor.at.y = h ? damp(actor.at.y, y, 14, h) : y
      actor.turn(lead ? ahead + Math.PI : ahead, h ? 10 : 1e6, h || 1)
      actor.do(act)
      actor.paces(lead ? -d : d)
      actor.thing.before.set((dx / l) * d / (h || 1), 0, (dz / l) * d / (h || 1))
      actor.place(h)
    })
    this.at.set((front[0] + back[0]) / 2, (this.crew[0].actor.at.y + this.crew[1].actor.at.y) / 2 + 0.88, (front[1] + back[1]) / 2)
    Q.setFromAxisAngle(UP, Math.atan2(-dz, dx))
    const { body } = this.sheet
    this.sheet.before.set((dx / l) * d / (h || 1), 0, (dz / l) * d / (h || 1))
    if (!h) {
      body.setTranslation(this.at, true)
      body.setRotation(Q, true)
      return
    }
    body.setNextKinematicTranslation(this.at)
    body.setNextKinematicRotation(Q)
  }

  step(h: number): void {
    const { site, job, sheet, crew } = this, { rng } = site
    if (!crew.some((p) => p.actor.shown)) return
    if (job.kind === 'carry') {
      if (sheet.state !== 'home') return this.lost(null)
      if (crew.some((p) => !p.actor.up)) return this.smash({ x: 0, y: 1, z: 0 })
      return this.carry(h)
    }
    job.left -= h
    if (job.kind === 'row') {
      const [a, b] = crew
      a.at(a.actor.at.x, a.actor.at.z, Math.atan2(b.actor.at.x - a.actor.at.x, b.actor.at.z - a.actor.at.z))
      b.at(b.actor.at.x, b.actor.at.z, a.yaw + Math.PI)
      crew.forEach((p, i) => { if (p.ready(h)) p.wait(i && job.left > 3 ? 'sulk' : 'argue', h) })
      if ((this.talk -= h) < 0) this.say(CRASH)
      if (job.left < 0 && crew.every((p) => p.actor.up)) this.fetch()
      return
    }
    const there = crew.map((p) => p.ready(h))
    crew.forEach((p, i) => { if (there[i]) p.wait('scratch', h) })
    if (job.left > 0 || !there.every(Boolean)) return
    // there is always another one round the corner
    this.job = { kind: 'carry' }
    const [front, back] = this.ends(this.s)
    this.pose(front, back, 0)
    sheet.appear(this.at)
    this.say(['Right. Last one. Careful.', 'This one is thicker.', 'Nobody touch ANYTHING.'])
    this.talk = rng.range(6, 12)
  }

  private carry(h: number): void {
    const { rng } = this.site
    if (this.s > this.end - 2.5) this.plan()
    const v = this.s >= this.end ? 0 : 1.15 + Math.sin(this.site.time * 0.6) * 0.15, next = Math.min(this.end, this.s + v * h), [front, back] = this.ends(next)
    // people are to be waited for, and so are cars that have stopped. Moving ones are somebody else's problem
    const dx = front[0] - back[0], dz = front[1] - back[1], l = Math.hypot(dx, dz) || 1, nx = front[0] + (dx / l) * 0.7, nz = front[1] + (dz / l) * 0.7
    const crowd = this.streets.people.some((c) => c.actor.up && Math.hypot(c.actor.at.x - nx, c.actor.at.z - nz) < 0.65), parked = this.fleet.touching({ x: nx, z: nz, yaw: 0, wide: 0.3, long: 0.3 }), wait = !!parked || (crowd && this.held < 2.5)
    this.held = wait ? this.held + h : crowd ? this.held : 0
    if (wait && this.held > 1 && this.held - h <= 1) this.say(['Some of us are carrying!', 'Excuse me! Glass!', 'Any time you like!'])
    if (parked && this.held > 9) this.about()
    const d = wait ? 0 : next - this.s
    if (!wait) this.s = next
    this.pose(...(wait ? this.ends(this.s) : [front, back] as const), h, 'carry', d)
    // straight through it
    const hit = this.fleet.touching({ x: this.at.x, z: this.at.z, yaw: Math.atan2(dx, dz), wide: 0.12, long: HALF })
    if (hit && Math.hypot(hit.thing.before.x, hit.thing.before.z) > 0.8) {
      this.site.sound.play('horn', { at: this.at })
      return this.smash(hit.thing.before, true)
    }
    if ((this.talk -= h) < 0) this.say(CARRY)
    if (rng() < h * 0.006) this.smash({ x: 0, y: 2, z: 0 })
  }

  private smash(v: { x: number; y: number; z: number }, car = false): void {
    const { site, sheet } = this, at = this.at.clone()
    if (sheet.state !== 'gone') sheet.remove()
    site.particles.burst('shard', at, { n: 80, speed: 7, size: 0.2, life: 2.6, color: [0xbfe3ea, 0x8fc6d8, 0xf5fbfa], spread: 1.3, push: { x: v.x * 0.7, y: 2, z: v.z * 0.7 } })
    site.sound.play('glass', { at })
    this.lost(car ? 'car' : null)
  }
  private lost(by: 'car' | null): void {
    const { site } = this
    this.job = { kind: 'row', left: site.rng.range(6, 10) }
    this.talk = 1.2
    if (by) site.events.news(site.rng.pick(['Car goes through window. Window was in the road', 'Glass 0, car 1', 'Driver "did not see" very large pane']))
    this.streets.gather(() => this.at, 14, 5, ['gawp', 'film', 'point'])
  }
  /** Off to get another, somewhere else. */
  private fetch(): void {
    const { map, site } = this, a = this.crew[0].actor.at, i = map.near(site.rng, map.nearest(a.x, a.z), 26), c = map.corner(i), d = map.corner(c.next[0] ?? i), l = Math.hypot(d.x - c.x, d.z - c.z) || 1
    this.trail = []
    this.push(c.x, c.z)
    this.push(c.x + ((d.x - c.x) / l) * (APART + 0.2), c.z + ((d.z - c.z) / l) * (APART + 0.2))
    this.s = APART
    this.swapped = false
    const [front, back] = this.ends(this.s), way = Math.atan2(front[0] - back[0], front[1] - back[1])
    this.crew[0].at(front[0], front[1], way + Math.PI)
    this.crew[1].at(back[0], back[1], way)
    this.job = { kind: 'fetch', left: 9 }
  }
}
const pair = (c: { x: number; z: number }): [number, number] => [c.x, c.z]

function glassSheet(): THREE.Object3D {
  const g = new THREE.Group()
  const sheet = new THREE.Mesh(pane(new THREE.BoxGeometry(2.7, 2.2, 0.05)), glass(0.42))
  sheet.material.color.set(0xa8dbe6)
  const edge = prototype('paneEdge', (b) => {
    for (const e of [-1, 1]) {
      b.box(2.76, 0.05, 0.08, 0, e * 1.1, 0, 0x5fa5b5, LOOK.gloss, 0.01)
      b.box(0.05, 2.2, 0.08, e * 1.36, 0, 0, 0x5fa5b5, LOOK.gloss, 0.01)
    }
    b.box(0.6, 0.07, 0.07, -0.5, 0.35, 0, 0xf0ead8, LOOK.matte, 0.01, { rz: 0.8 })
    b.box(0.6, 0.07, 0.07, -0.5, 0.35, 0, 0xf0ead8, LOOK.matte, 0.01, { rz: -0.8 })
  })
  g.add(sheet, edge)
  return g
}
