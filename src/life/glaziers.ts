import * as THREE from 'three'
import { clamp, damp, lerp, wrap, type Rng } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import type { Doors } from '../world/doors.ts'
import { CARRY, GRIP, HALF, HANDLE, REST, THRESHOLD, plate, supported, type Bay, type Glassworks } from '../world/glassworks.ts'
import { STREET_START } from '../world/ground.ts'
import { GLASSWORKS as SHOP } from '../world/layout.ts'
import { FEET } from './actor.ts'
import { APART, Collection, passage, type Pickup } from './collection.ts'
import { slabAt } from './exit.ts'
import type { Fleet } from './fleet.ts'
import { grip } from './grip.ts'
import { groundAt, onRoad } from './pavement.ts'
import { Post } from './post.ts'
import type { Streets } from './streets.ts'
import { plantFeet } from './stride.ts'

type P = readonly [number, number]
type Waypoint = { x: number; z: number; s: number }
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), target = new THREE.Vector3(), fist = new THREE.Vector3()
// At the start of a job allow enough room to carry a pane past its
// own length before the workers have to negotiate their first turn.
const OPENING = 2.5 * APART, space = new RAPIER.Cuboid(OPENING / 2 + .28, 1.1, .28)
const CRASH = ['I said LEFT!', 'It is supposed to do that. No it is not.', 'Do you know what that COST?', 'Safety glass, they said!', 'You drove through it!'] as const
const CHAT = ['Mind the glass!', 'To me. To YOU.', 'Do not sneeze.', 'Coming through! Very carefully!', 'Who is walking backwards?'] as const
type Load = { kind: 'load'; bay: Bay; age: number; x: number; z: number; blocked: number }
type Job = { kind: 'carry' | 'fetch' | 'rest' } | { kind: 'row'; left: number } | Load

/** Two people, one pane. Drivers see the people but miss what's between them. */
export class Glaziers {
  sheet: Thing
  private readonly original: Thing
  private readonly site: Site
  private readonly streets: Streets
  private readonly fleet: Fleet
  private readonly shop: Glassworks
  private readonly doors: Doors
  private readonly crew: readonly [Post, Post]
  private readonly collection: Collection
  private readonly box = new RAPIER.Cuboid(APART / 2 + .28, 1.1, .28)
  private trail: Waypoint[] = []
  private s = 0
  private front: P = [0, 0]
  private back: P = [0, 0]
  private swapped = false
  private reversed = false
  private job: Job = { kind: 'carry' }
  private talk = 5
  private held = 0
  private tries = 0
  private retry = 0
  private readonly at = new THREE.Vector3()

  constructor(site: Site, streets: Streets, fleet: Fleet, shop: Glassworks, doors: Doors) {
    this.site = site
    this.streets = streets
    this.fleet = fleet
    this.shop = shop
    this.doors = doors
    this.crew = [new Post(site), new Post(site)]
    for (const { actor } of this.crew) actor.floor = (x, z) => {
      if (this.job.kind !== 'carry' && this.job.kind !== 'load') return slabAt(site.physics, x, z)
    }
    this.collection = new Collection(site, streets, shop, doors, this.crew)
    this.sheet = this.original = plate(site)
  }

  cast(r: Rng, wild: boolean): void {
    this.trail = []
    if (this.sheet !== this.original && !this.sheet.spec.solidGlass) this.sheet.remove()
    this.sheet = this.original
    this.collection.reset()
    this.job = { kind: 'carry' }
    this.held = this.tries = this.retry = 0
    this.swapped = this.reversed = false
    this.talk = r.range(2, 8)
    if (wild) {
      // A pair can fit between a lamp and a shopfront without either
      // worker having room to take a step. Check the whole first leg.
      const { map } = this.streets, first = map.any(r)
      for (let i = 0; i < map.corners.length && !this.trail.length; i++) {
        const a = map.corner((first + i) % map.corners.length)
        if (onRoad(a.x, a.z) || Math.hypot(a.x - STREET_START.x, a.z - STREET_START.z) < 17) continue
        for (const j of a.next) {
          const b = map.corner(j), d = Math.hypot(b.x - a.x, b.z - a.z) || 1
          const x = (b.x - a.x) / d, z = (b.z - a.z) / d
          if (onRoad(a.x + x * (APART + .1), a.z + z * (APART + .1))) continue
          const end: P = [a.x + x * OPENING, a.z + z * OPENING]
          if (this.tight(end, [a.x, a.z], space)) continue
          if (this.fleet.touching({ x: a.x + x * OPENING / 2, z: a.z + z * OPENING / 2,
            yaw: Math.atan2(x, z), long: OPENING / 2 + .28, wide: .28 })) continue
          this.push(a.x, a.z)
          this.push(...end)
          break
        }
      }
    }
    if (!this.trail.length) {
      this.push(-8.6, 21)
      this.push(7.6, 21)
    }
    this.s = wild ? APART + .1 : 5.2
    const [front, back] = this.ends(this.s)
    this.crew[0].at(...front, 0).cast('Glazier, front', { hat: 'hard', garment: 'dungarees', prop: 'none' })
    this.crew[1].at(...back, 0).cast('Glazier, back', { hat: 'hard', garment: 'dungarees', prop: 'none' })
    this.pose(front, back, 0)
    this.sheet.appear(this.at)
  }

  private push(x: number, z: number): void {
    const last = this.trail.at(-1)
    this.trail.push({ x, z, s: last ? last.s + Math.hypot(x - last.x, z - last.z) : 0 })
  }
  private on(s: number): P {
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1]!, b = this.trail[i]!
      if (s > b.s && i < this.trail.length - 1) continue
      const k = clamp((s - a.s) / Math.max(.001, b.s - a.s))
      return [lerp(a.x, b.x, k), lerp(a.z, b.z, k)]
    }
    return this.front
  }

  /** Like the rear axle of a trailer, the second carrier cuts inside
   * a bend. Keep the glass rigid without jumping across a corner. */
  private ends(s: number, rear = this.on(s - APART)): [P, P] {
    const front = this.on(s)
    const x = front[0] - rear[0], z = front[1] - rear[1], d = Math.hypot(x, z) || 1
    return [front, [front[0] - x * APART / d, front[1] - z * APART / d]]
  }

  private get end(): number { return this.trail.at(-1)?.s ?? 0 }

  private plan(): void {
    const { map } = this.streets, r = this.site.rng, last = this.trail.at(-1)
    if (!last) return
    this.retry = .14
    if (++this.tries > 4) return this.detour()
    const from = map.nearest(last.x, last.z), way: P[] = []
    if (Math.abs(last.x) < 7.2 && last.z > -1 && last.z < 43 && r.chance(.7)) way.push([-Math.sign(last.x) * 6, last.z + r.range(-1, 1)])
    else {
      const kerbs = r.chance(.55) ? map.corners.filter(c => Math.abs(c.x) < 6.2 && c.z > 1 && c.z < 41) : []
      const kerb = kerbs.length ? kerbs[r.int(0, kerbs.length - 1)] : null
      const to = kerb ? map.nearest(kerb.x, kerb.z) : map.near(r, from, 60)
      for (const i of map.route(from, to).slice(0, 2)) way.push([map.corner(i).x, map.corner(i).z])
    }
    const first = way[0]
    if (!first) return
    const ax = this.front[0] - this.back[0], az = this.front[1] - this.back[1], bx = first[0] - last.x, bz = first[1] - last.z
    if (Math.hypot(bx, bz) < .4 || (ax * bx + az * bz) / (APART * Math.hypot(bx, bz)) < -.2) return
    for (const [x, z] of way) {
      if (!this.extend(x, z)) break
    }
  }

  /** A pavement route fits one walker. Try it with the entire pane,
   * keeping the usable part up to a parked car or a tight bend. */
  private extend(x: number, z: number, minimum = 1.6): boolean {
    const start = this.end
    this.push(x, z)
    let rear = this.back
    for (let s = this.s; s < this.end; s += .24) {
      const [front, back] = this.ends(Math.min(this.end, s + .24), rear)
      const car = this.ahead(front, back)
      if (this.tight(front, back) || car && car.thing.before.lengthSq() < .64) {
        const stop = this.on(s)
        this.trail.pop()
        if (s - start >= minimum) {
          this.push(...stop)
          this.tries = 0
        }
        return false
      }
      rear = back
    }
    this.tries = 0
    return true
  }

  private detour(): void {
    // A pair wedged between kerb and wall may need to move straight
    // ahead or at a shallow angle before either can reach a corner.
    const [x, z] = this.front, { map } = this.streets
    const bearing = Math.atan2(z - this.back[1], x - this.back[0]), start = this.end
    let best: Waypoint | undefined
    for (const i of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const a = bearing + i * Math.PI / 12, u = x + 6 * Math.cos(a), v = z + 6 * Math.sin(a)
      const goal = map.corner(map.nearest(u, v))
      if (Math.hypot(goal.x - u, goal.z - v) > 6) continue
      this.extend(u, v, .4)
      if (this.end - start >= 3.6 - .001) return
      // Keep the longest shuffle in reserve. A single step can free
      // the back end of the pane to turn around a lamp post.
      if (this.end > start) {
        const step = this.trail.pop()!
        if (!best || step.s > best.s) best = step
      }
    }
    if (best) this.trail.push(best)
    else this.about()
  }

  private about(): void {
    // Exchange roles without moving either pair of feet.
    this.trail = []
    this.push(...this.front)
    this.push(...this.back)
    const old = this.front
    this.front = this.back
    this.back = old
    this.s = APART
    this.swapped = !this.swapped
    this.reversed = !this.reversed
    this.held = this.tries = 0
    this.retry = .32
    this.say(['Other way!', 'No, the OTHER other way!', 'Back up. Back UP.'])
  }

  private tight(a: P, b: P, box = this.box): boolean {
    Q.setFromAxisAngle(UP, Math.atan2(-(a[1] - b[1]), a[0] - b[0]))
    const pos = { x: (a[0] + b[0]) / 2, y: 1.55, z: (a[1] + b[1]) / 2 }
    return this.site.physics.world.intersectionWithShape(pos, Q, box, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS) !== null
  }

  private ahead(a: P, b: P) {
    return this.fleet.touching({ x: a[0] + (a[0] - b[0]) * .7 / APART, z: a[1] + (a[1] - b[1]) * .7 / APART,
      yaw: 0, wide: .3, long: .3 })
  }

  private say(lines: readonly [string, ...string[]]): void {
    const who = this.crew.find(p => p.actor.up)
    if (who) this.site.events.shout(this.site.rng.pick(lines), who.actor.at.clone().setY(2.6))
    this.talk = this.site.rng.range(7, 15)
  }

  private pose(front: P, back: P, h: number, height = CARRY): void {
    this.front = front
    this.back = back
    const dx = front[0] - back[0], dz = front[1] - back[1], ahead = Math.atan2(dx, dz)
    // One person walks backwards. Count the steps each actually took.
    this.crew.forEach(({ actor }, i) => {
      if (!actor.up) return
      const lead = (i === 0) !== this.swapped
      const [x, z] = lead ? front : back, vx = x - actor.at.x, vz = z - actor.at.z
      const y = groundAt(x, z) + FEET + .01
      actor.at.set(x, h ? damp(actor.at.y, y, 14, h) : y, z)
      // The feet turn into a sidestep as they clear the rack. While
      // backing up, reverse the stride without turning their backs.
      const distance = Math.hypot(vx, vz)
      const angle = h && distance > .00001 ? wrap(Math.atan2(vx, vz) - ahead) : 0
      const reverse = Math.abs(angle) > Math.PI / 2 + .01
      const turn = clamp(reverse ? wrap(angle + Math.PI) : angle, -1.12, 1.12)
      actor.turn(ahead + (lead ? Math.PI : 0) + turn, h ? 14 : 1e6, h || 1)
      actor.do('carry')
      actor.paces((lead !== reverse ? -1 : 1) * distance)
      actor.thing.before.set(vx, 0, vz).multiplyScalar(h ? 1 / h : 0)
      actor.place(h)
    })
    const { sheet, at } = this
    const floor = (this.crew[0].actor.at.y + this.crew[1].actor.at.y) / 2 - FEET - .01
    sheet.before.copy(at)
    at.set((front[0] + back[0]) / 2, floor + height, (front[1] + back[1]) / 2)
    sheet.before.sub(at).multiplyScalar(h ? -1 / h : 0)
    // Swapping who leads must not spin the actual pane half a turn.
    Q.setFromAxisAngle(UP, this.reversed ? Math.atan2(dz, -dx) : Math.atan2(-dz, dx))
    if (!h) {
      sheet.body.setTranslation(at, true)
      sheet.body.setRotation(Q, true)
    } else {
      sheet.body.setNextKinematicTranslation(at)
      sheet.body.setNextKinematicRotation(Q)
    }
  }

  hands(): void {
    const { job, front, back, sheet } = this
    if (job.kind === 'fetch') return this.collection.hands()
    if (sheet.state !== 'home' || job.kind !== 'carry' && job.kind !== 'load') return
    const dx = (front[0] - back[0]) / APART, dz = (front[1] - back[1]) / APART
    this.crew.forEach(({ actor }, i) => {
      if (!actor.up) return
      const { fig } = actor, { limbs: l } = fig
      if (job.kind === 'load' && job.age < .94) {
        const dip = 1 - THREE.MathUtils.smoothstep(job.age, .38, .94)
        l.lean = .33 * dip
        l.nod = .24 * dip
        l.up = -(.13 + Math.max(0, fig.look.tall - 1) * .6) * dip
        plantFeet(fig, 'haul', actor.who.gait, 0, 0, 0)
      }
      const e = (i === 0) !== this.swapped ? 1 : -1, reach = (.272 + .045 * fig.look.belly) * fig.look.wide
      l.waist = wrap(Math.atan2(-e * dx, -e * dz) - actor.yaw) - l.spin
      for (const side of [-1, 1] as const) {
        target.set(this.at.x + e * (dx * GRIP - side * dz * reach),
          this.at.y + HANDLE, this.at.z + e * (dz * GRIP + side * dx * reach))
        grip(fig, side, target, fist, true)
      }
    })
  }

  step(h: number): void {
    const { job, sheet, crew } = this
    if (!crew.some(p => p.actor.shown)) return
    if (job.kind === 'carry' || job.kind === 'load') {
      if (sheet.state !== 'home') return this.lost(false)
      const fallen = crew.find(p => !p.actor.up)
      if (fallen) return this.smash({ x: 0, y: 1, z: 0 }, false, fallen.actor.thing)
      if (job.kind === 'load') return this.load(job, h)
      return this.carry(h)
    }
    let ready = true
    for (const [i, p] of crew.entries()) {
      if (!p.recover()) {
        this.collection.fallen(p)
        // On the stride they stand up, leave the cause of the old fall
        // with the broken sheet. A new accident has its own cause.
        if (p.actor.up) this.site.physics.freed(p.actor.thing)
        ready = false
        continue
      }
      const other = crew[1 - i]!.actor.at
      if (job.kind === 'fetch') continue
      this.collection.wait(p, job.kind === 'row' ? i ? 'sulk' : 'argue' : i ? 'scratch' : 'stand', h, other)
    }
    if (job.kind === 'rest') return
    if (job.kind === 'row') {
      if ((this.talk -= h) < 0) this.say(CRASH)
      if ((job.left -= h) < 0 && ready) {
        this.collection.reset()
        this.job = { kind: 'fetch' }
      }
      return
    }
    if (!ready) {
      for (const p of crew) if (p.actor.up) this.collection.wait(p, 'gawp', h)
      return
    }
    const order = this.collection.step(h)
    if (order === 'empty') {
      this.say(['That WAS the last one.', 'Early lunch?', 'We are out of windows.'])
      this.job = { kind: 'rest' }
    } else if (order) this.pickup(order)
  }

  private pickup({ entry, pane, front }: Pickup): void {
    this.sheet = pane
    this.swapped = front === this.crew[1]
    this.reversed = false
    this.at.copy(pane.home.p)
    this.job = { kind: 'load', age: 0, bay: entry, x: this.at.x, z: this.at.z, blocked: 0 }
    supported(pane, false)
    this.collection.reset()
    this.pose([this.at.x, this.at.z + APART / 2], [this.at.x, this.at.z - APART / 2], 0, REST)
    this.say(['Careful. Both hands.', 'On three. One... THREE!', 'This one is thicker.'])
  }

  /** People on the pavement can see the leading worker backing out,
   * even when the load has stopped to let them get clear. */
  get exiting(): THREE.Vector3 | undefined {
    if (this.job.kind === 'load' && this.job.x === this.job.bay.x && this.front[1] >= THRESHOLD - .64)
      return this.crew[this.swapped ? 1 : 0].actor.at
  }

  private crowded(x: number, z: number): boolean {
    return this.streets.people.some(c => c.actor.up && Math.hypot(c.actor.at.x - x, c.actor.at.z - z) < .65)
  }

  private load(job: Load, h: number): void {
    const { bay, x, z } = job
    if (!this.shop.standing && z - APART / 2 < THRESHOLD) return this.smash({ x: 0, y: 2, z: 0 }, false, this.shop.shell)
    job.age += h
    const lift = THREE.MathUtils.smoothstep(job.age, .38, .94)
    let u = x, v = z
    if (lift >= 1) {
      // Stand clear of the rack, then back out in a straight line. The
      // player can shut the leaf or prop it open with a piece of furniture.
      if (x !== bay.x && z > SHOP.z) v = Math.max(SHOP.z, z - h)
      else if (x !== bay.x) u += clamp(bay.x - x, -.86 * h, .86 * h)
      else {
        const near = z + APART / 2 >= THRESHOLD - .64
        const { door } = bay
        let open = true
        if (near && z - APART / 2 < THRESHOLD + .56) {
          open = passage(this.site, bay)
          if (door.state === 'home') {
            if (open && !this.doors.swing(door)) this.doors.open(door, this.at)
            this.doors.hold(door)
            const swing = this.doors.swing(door)
            open &&= !!swing && !swing.closing && swing.progress >= .97
          }
        }
        if (open && !this.crowded(u, z + APART / 2 + .32)) v += h * 1.08
      }
      const p = this.site.events.pedestrian()?.pos
      const blocked = p && p.y < 3 && Math.abs(p.x - u) < .69 && Math.abs(p.z - v) < APART / 2 + .72
      if (!blocked && !this.tight([u, v + APART / 2], [u, v - APART / 2])) {
        job.x = u
        job.z = v
      }
      job.blocked = job.x === x && job.z === z ? job.blocked + h : 0
      if (job.blocked > 2) {
        // There's room to sidestep between the two aisles only once
        // both carriers are back inside, clear of the door's sweep.
        const alternate = z + APART / 2 < THRESHOLD && this.shop.bays.find(b => b !== bay && passage(this.site, b))
        if (alternate) {
          job.bay = alternate
          job.blocked = 0
          this.say(['Other door!', 'Back it up. Other side.'])
        } else if (job.blocked - h <= 2) this.say(['Mind the door!', 'Do we fit?', 'A little help?'])
      }
    }
    this.pose([job.x, job.z + APART / 2], [job.x, job.z - APART / 2], h, lerp(REST, CARRY, lift))
    if (job.z - APART / 2 < THRESHOLD + .79) return
    this.trail = []
    this.push(...this.back)
    this.push(...this.front)
    this.s = APART
    this.held = this.tries = this.retry = 0
    this.job = { kind: 'carry' }
  }

  private carry(h: number): void {
    if (this.s >= this.end - .001 && (this.retry -= h) <= 0) {
      this.trail = []
      this.push(...this.back)
      this.push(...this.front)
      this.s = APART
      this.plan()
    }
    const v = 1.15 + Math.sin(this.site.time * .6) * .15, next = Math.min(this.end, this.s + v * h)
    const [front, back] = this.ends(next, this.back)
    const dx = front[0] - back[0], dz = front[1] - back[1], nx = front[0] + dx * .7 / APART, nz = front[1] + dz * .7 / APART
    const crowd = this.crowded(nx, nz)
    const parked = this.ahead(front, back)
    const player = this.site.events.pedestrian()?.pos
    const visitor = player && player.y < 3 && Math.hypot(player.x - nx, player.z - nz) < .69
    const stuck = !!parked || !!visitor || this.tight(front, back)
    const wait = stuck || crowd && this.held < 2.5
    this.held = wait ? this.held + h : crowd ? this.held : 0
    if (wait && this.held > 1 && this.held - h <= 1) this.say(['Some of us are carrying!', 'Excuse me! Glass!', 'Any time you like!'])
    if (stuck && this.held > 4) return this.about()
    if (wait) this.pose(this.front, this.back, h)
    else { this.s = next; this.pose(front, back, h) }
    const hit = this.fleet.touching({ x: this.at.x, z: this.at.z, yaw: Math.atan2(dx, dz), wide: .12, long: HALF })
    if (hit && Math.hypot(hit.thing.before.x, hit.thing.before.z) > .8) {
      this.site.sound.play('horn', { at: this.at })
      return this.smash(hit.thing.before, true, hit.thing)
    }
    if ((this.talk -= h) < 0) this.say(CHAT)
  }

  private smash(v: { x: number; y: number; z: number }, car = false, source?: Thing): void {
    const { site, sheet } = this, at = this.at.clone()
    if (source && !site.events.attribute(source)) {
      site.events.smashed(sheet, at)
      site.events.mark('pane')
    }
    sheet.remove()
    site.particles.burst('shard', at, { n: 80, speed: 7, size: .2, life: 2.6, color: sheet.spec.debris!.color, spread: 1.3, push: { x: v.x * .7, y: 2, z: v.z * .7 } })
    site.sound.play('glass', { at })
    this.lost(car)
  }

  private lost(car: boolean): void {
    const { site } = this
    this.job = { kind: 'row', left: site.rng.range(3, 6) }
    this.talk = 1.2
    if (car) site.events.news(site.rng.pick(['Car goes through window. Window was in the road', 'Glass 0, car 1', 'Driver "did not see" very large pane']))
    const broken = this.at.clone()
    this.streets.gather(() => broken, 14, 5, ['gawp', 'film', 'point'])
  }
}
